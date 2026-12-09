-- Mehflix security migration: extensions, roles, RLS, exclusion constraint, triggers.
-- Supabase-compatible: uses auth.uid() when present, otherwise reads the JWT claim
-- from request.jwt.claim.sub (set per-connection/session by the API or tests).
-- NOTE: Prisma tables are snake_case (@@map) but columns are camelCase (no @map),
-- so camelCase columns are double-quoted below.

-- ---------------------------------------------------------------------------
-- Extensions
-- ---------------------------------------------------------------------------
CREATE EXTENSION IF NOT EXISTS btree_gist;
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE EXTENSION IF NOT EXISTS citext;

-- ---------------------------------------------------------------------------
-- Supabase-compatible helper: auth.uid()
-- ---------------------------------------------------------------------------
CREATE SCHEMA IF NOT EXISTS auth;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'auth' AND p.proname = 'uid'
  ) THEN
    CREATE FUNCTION auth.uid() RETURNS uuid
      LANGUAGE sql STABLE
      AS $fn$ SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $fn$;
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- Application roles (no-op if they already exist, e.g. on Supabase)
-- ---------------------------------------------------------------------------
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    CREATE ROLE anon NOLOGIN NOINHERIT;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    CREATE ROLE authenticated NOLOGIN NOINHERIT;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    CREATE ROLE service_role NOLOGIN NOINHERIT BYPASSRLS;
  END IF;
END $$;

GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;

GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO anon;

GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO service_role;

-- ---------------------------------------------------------------------------
-- Helper functions (SECURITY DEFINER to avoid RLS recursion)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.current_user_id() RETURNS uuid
  LANGUAGE sql STABLE
  AS $fn$ SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $fn$;

CREATE OR REPLACE FUNCTION public.is_staff() RETURNS boolean
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
  AS $fn$
    SELECT EXISTS (
      SELECT 1 FROM public.user_roles ur
      WHERE ur."userId" = public.current_user_id()
        AND ur.role IN ('reviewer', 'super_admin')
    )
  $fn$;

CREATE OR REPLACE FUNCTION public.user_vendor_ids() RETURNS SETOF uuid
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
  AS $fn$
    SELECT v.id FROM public.vendors v WHERE v."ownerUserId" = public.current_user_id()
  $fn$;

CREATE OR REPLACE FUNCTION public.vendor_is_public(v_id uuid) RETURNS boolean
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
  AS $fn$
    SELECT EXISTS (
      SELECT 1 FROM public.vendors v
      WHERE v.id = v_id
        AND v."verificationStatus" = 'approved'
        AND v."suspendedAt" IS NULL
        AND v."deletedAt" IS NULL
    )
  $fn$;

CREATE OR REPLACE FUNCTION public.booking_is_participant(b_id uuid) RETURNS boolean
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
  AS $fn$
    SELECT EXISTS (
      SELECT 1 FROM public.bookings b
      LEFT JOIN public.vendors v ON v.id = b."vendorId"
      WHERE b.id = b_id
        AND (b."customerUserId" = public.current_user_id() OR v."ownerUserId" = public.current_user_id())
    )
  $fn$;

CREATE OR REPLACE FUNCTION public.is_company_owner(c_id uuid) RETURNS boolean
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
  AS $fn$
    SELECT EXISTS (
      SELECT 1 FROM public.companies c
      WHERE c.id = c_id AND c."ownerUserId" = public.current_user_id()
    )
  $fn$;

CREATE OR REPLACE FUNCTION public.is_company_member(c_id uuid) RETURNS boolean
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
  AS $fn$
    SELECT public.is_company_owner(c_id) OR EXISTS (
      SELECT 1 FROM public.company_members cm
      WHERE cm."companyId" = c_id
        AND cm."userId" = public.current_user_id()
        AND cm.status = 'active'
    )
  $fn$;

CREATE OR REPLACE FUNCTION public.event_is_accessible(e_id uuid) RETURNS boolean
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
  AS $fn$
    SELECT public.is_staff() OR EXISTS (
      SELECT 1 FROM public.events e
      WHERE e.id = e_id
        AND (
          e."customerUserId" = public.current_user_id()
          OR (e."companyId" IS NOT NULL AND public.is_company_member(e."companyId"))
        )
    )
  $fn$;

-- ---------------------------------------------------------------------------
-- Double-booking prevention: exclusive overlap over vendor + time range
-- for booking states that reserve availability.
-- ---------------------------------------------------------------------------
ALTER TABLE public.bookings
  ADD CONSTRAINT bookings_no_overlap
  EXCLUDE USING gist (
    "vendorId" WITH =,
    tstzrange(timezone('UTC', "startAt"), timezone('UTC', "endAt"), '[)') WITH &&
  )
  WHERE (status IN ('accepted', 'paid', 'completed') AND "deletedAt" IS NULL);

-- ---------------------------------------------------------------------------
-- Booking state machine (DB backstop)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.enforce_booking_transition() RETURNS trigger
  LANGUAGE plpgsql
  AS $fn$
BEGIN
  IF NEW.status = OLD.status THEN
    RETURN NEW;
  END IF;
  IF NOT (
       (OLD.status = 'requested' AND NEW.status IN ('accepted', 'rejected', 'cancelled', 'expired'))
    OR (OLD.status = 'accepted'  AND NEW.status IN ('paid', 'cancelled', 'expired'))
    OR (OLD.status = 'paid'      AND NEW.status IN ('completed', 'cancelled'))
  ) THEN
    RAISE EXCEPTION 'invalid booking transition % -> %', OLD.status, NEW.status
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$fn$;

CREATE TRIGGER trg_booking_transition
  BEFORE UPDATE OF status ON public.bookings
  FOR EACH ROW EXECUTE FUNCTION public.enforce_booking_transition();

-- ---------------------------------------------------------------------------
-- Vendor verification state machine (DB backstop)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.enforce_verification_transition() RETURNS trigger
  LANGUAGE plpgsql
  AS $fn$
BEGIN
  IF NEW."verificationStatus" = OLD."verificationStatus" THEN
    RETURN NEW;
  END IF;
  IF NOT (
       (OLD."verificationStatus" = 'draft'           AND NEW."verificationStatus" = 'submitted')
    OR (OLD."verificationStatus" = 'submitted'       AND NEW."verificationStatus" = 'under_review')
    OR (OLD."verificationStatus" = 'under_review'    AND NEW."verificationStatus" IN ('approved', 'rejected', 'needs_more_info'))
    OR (OLD."verificationStatus" = 'needs_more_info' AND NEW."verificationStatus" = 'submitted')
    OR (OLD."verificationStatus" = 'rejected'        AND NEW."verificationStatus" = 'submitted')
  ) THEN
    RAISE EXCEPTION 'invalid verification transition % -> %', OLD."verificationStatus", NEW."verificationStatus"
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$fn$;

CREATE TRIGGER trg_verification_transition
  BEFORE UPDATE OF "verificationStatus" ON public.vendors
  FOR EACH ROW EXECUTE FUNCTION public.enforce_verification_transition();

-- ---------------------------------------------------------------------------
-- Guard privileged vendor columns against client (authenticated) writes.
-- Owners may edit their profile but not verification/trust/ranking/identity
-- fields; service_role and the table owner (API) may.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.guard_vendor_privileged() RETURNS trigger
  LANGUAGE plpgsql
  AS $fn$
BEGIN
  IF current_user = 'authenticated' AND (
       NEW."verificationStatus" IS DISTINCT FROM OLD."verificationStatus"
    OR NEW."trustTier"          IS DISTINCT FROM OLD."trustTier"
    OR NEW."suspendedAt"        IS DISTINCT FROM OLD."suspendedAt"
    OR NEW."suspendedReason"    IS DISTINCT FROM OLD."suspendedReason"
    OR NEW."ratingAvg"          IS DISTINCT FROM OLD."ratingAvg"
    OR NEW."ratingCount"        IS DISTINCT FROM OLD."ratingCount"
    OR NEW."rankingScore"       IS DISTINCT FROM OLD."rankingScore"
    OR NEW."cnicHash"           IS DISTINCT FROM OLD."cnicHash"
    OR NEW."ownerUserId"        IS DISTINCT FROM OLD."ownerUserId"
  ) THEN
    RAISE EXCEPTION 'privileged vendor fields are read-only for clients'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  RETURN NEW;
END;
$fn$;

CREATE TRIGGER trg_guard_vendor_privileged
  BEFORE UPDATE ON public.vendors
  FOR EACH ROW EXECUTE FUNCTION public.guard_vendor_privileged();

-- ---------------------------------------------------------------------------
-- Review eligibility: only a completed booking's own customer may review.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.enforce_review_eligibility() RETURNS trigger
  LANGUAGE plpgsql
  AS $fn$
DECLARE
  b public.bookings;
BEGIN
  SELECT * INTO b FROM public.bookings WHERE id = NEW."bookingId";
  IF b.id IS NULL THEN
    RAISE EXCEPTION 'booking not found' USING ERRCODE = 'foreign_key_violation';
  END IF;
  IF b."deletedAt" IS NOT NULL THEN
    RAISE EXCEPTION 'cannot review a deleted booking' USING ERRCODE = 'check_violation';
  END IF;
  IF b.status <> 'completed' THEN
    RAISE EXCEPTION 'reviews are only allowed on completed bookings' USING ERRCODE = 'check_violation';
  END IF;
  IF b."customerUserId" <> NEW."customerUserId" THEN
    RAISE EXCEPTION 'review author must be the booking customer' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$fn$;

CREATE TRIGGER trg_review_eligibility
  BEFORE INSERT ON public.reviews
  FOR EACH ROW EXECUTE FUNCTION public.enforce_review_eligibility();

-- ===========================================================================
-- Row Level Security
-- ===========================================================================

-- Identity ------------------------------------------------------------------
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
CREATE POLICY users_self_select ON public.users FOR SELECT TO authenticated
  USING (id = public.current_user_id() OR public.is_staff());
CREATE POLICY users_self_update ON public.users FOR UPDATE TO authenticated
  USING (id = public.current_user_id()) WITH CHECK (id = public.current_user_id());

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY profiles_read ON public.profiles FOR SELECT TO authenticated
  USING ("userId" = public.current_user_id() OR public.is_staff());
CREATE POLICY profiles_write ON public.profiles FOR ALL TO authenticated
  USING ("userId" = public.current_user_id()) WITH CHECK ("userId" = public.current_user_id());

ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
CREATE POLICY user_roles_read ON public.user_roles FOR SELECT TO authenticated
  USING ("userId" = public.current_user_id() OR public.is_staff());
-- no INSERT/UPDATE/DELETE policy: role assignment is server/service_role only.

-- Companies -----------------------------------------------------------------
ALTER TABLE public.companies ENABLE ROW LEVEL SECURITY;
CREATE POLICY companies_read ON public.companies FOR SELECT TO authenticated
  USING (public.is_company_owner(id) OR public.is_company_member(id) OR public.is_staff());
CREATE POLICY companies_owner_insert ON public.companies FOR INSERT TO authenticated
  WITH CHECK ("ownerUserId" = public.current_user_id() OR public.is_staff());
CREATE POLICY companies_owner_update ON public.companies FOR UPDATE TO authenticated
  USING (public.is_company_owner(id) OR public.is_staff())
  WITH CHECK (public.is_company_owner(id) OR public.is_staff());
CREATE POLICY companies_owner_delete ON public.companies FOR DELETE TO authenticated
  USING (public.is_company_owner(id) OR public.is_staff());

ALTER TABLE public.company_members ENABLE ROW LEVEL SECURITY;
CREATE POLICY company_members_read ON public.company_members FOR SELECT TO authenticated
  USING ("userId" = public.current_user_id() OR public.is_company_owner("companyId") OR public.is_staff());
CREATE POLICY company_members_manage ON public.company_members FOR ALL TO authenticated
  USING (public.is_company_owner("companyId") OR public.is_staff())
  WITH CHECK (public.is_company_owner("companyId") OR public.is_staff());

-- Marketplace configuration -------------------------------------------------
ALTER TABLE public.cities ENABLE ROW LEVEL SECURITY;
CREATE POLICY cities_public_read ON public.cities FOR SELECT TO anon, authenticated
  USING ("isActive");
CREATE POLICY cities_staff_all ON public.cities FOR ALL TO authenticated
  USING (public.is_staff()) WITH CHECK (public.is_staff());

ALTER TABLE public.vendor_categories ENABLE ROW LEVEL SECURITY;
CREATE POLICY categories_public_read ON public.vendor_categories FOR SELECT TO anon, authenticated
  USING ("isActive");
CREATE POLICY categories_staff_all ON public.vendor_categories FOR ALL TO authenticated
  USING (public.is_staff()) WITH CHECK (public.is_staff());

ALTER TABLE public.vendor_subtypes ENABLE ROW LEVEL SECURITY;
CREATE POLICY subtypes_public_read ON public.vendor_subtypes FOR SELECT TO anon, authenticated
  USING ("isActive");
CREATE POLICY subtypes_staff_all ON public.vendor_subtypes FOR ALL TO authenticated
  USING (public.is_staff()) WITH CHECK (public.is_staff());

ALTER TABLE public.category_field_definitions ENABLE ROW LEVEL SECURITY;
CREATE POLICY field_defs_read ON public.category_field_definitions FOR SELECT TO anon, authenticated
  USING (true);
CREATE POLICY field_defs_staff_all ON public.category_field_definitions FOR ALL TO authenticated
  USING (public.is_staff()) WITH CHECK (public.is_staff());

ALTER TABLE public.event_types ENABLE ROW LEVEL SECURITY;
CREATE POLICY event_types_public_read ON public.event_types FOR SELECT TO anon, authenticated
  USING ("isActive");
CREATE POLICY event_types_staff_all ON public.event_types FOR ALL TO authenticated
  USING (public.is_staff()) WITH CHECK (public.is_staff());

ALTER TABLE public.event_type_category_suggestions ENABLE ROW LEVEL SECURITY;
CREATE POLICY event_type_suggestions_read ON public.event_type_category_suggestions FOR SELECT TO anon, authenticated
  USING (true);
CREATE POLICY event_type_suggestions_staff_all ON public.event_type_category_suggestions FOR ALL TO authenticated
  USING (public.is_staff()) WITH CHECK (public.is_staff());

ALTER TABLE public.event_type_checklist_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY event_type_checklist_read ON public.event_type_checklist_items FOR SELECT TO anon, authenticated
  USING (true);
CREATE POLICY event_type_checklist_staff_all ON public.event_type_checklist_items FOR ALL TO authenticated
  USING (public.is_staff()) WITH CHECK (public.is_staff());

-- Vendors -------------------------------------------------------------------
ALTER TABLE public.vendors ENABLE ROW LEVEL SECURITY;
CREATE POLICY vendors_public_read ON public.vendors FOR SELECT TO anon, authenticated
  USING (public.vendor_is_public(id));
CREATE POLICY vendors_owner_read ON public.vendors FOR SELECT TO authenticated
  USING ("ownerUserId" = public.current_user_id());
CREATE POLICY vendors_owner_insert ON public.vendors FOR INSERT TO authenticated
  WITH CHECK ("ownerUserId" = public.current_user_id());
CREATE POLICY vendors_owner_update ON public.vendors FOR UPDATE TO authenticated
  USING ("ownerUserId" = public.current_user_id())
  WITH CHECK ("ownerUserId" = public.current_user_id());
CREATE POLICY vendors_staff_all ON public.vendors FOR ALL TO authenticated
  USING (public.is_staff()) WITH CHECK (public.is_staff());

ALTER TABLE public.vendor_documents ENABLE ROW LEVEL SECURITY;
CREATE POLICY documents_owner_read ON public.vendor_documents FOR SELECT TO authenticated
  USING ("vendorId" IN (SELECT public.user_vendor_ids()) OR public.is_staff());
CREATE POLICY documents_owner_insert ON public.vendor_documents FOR INSERT TO authenticated
  WITH CHECK ("vendorId" IN (SELECT public.user_vendor_ids()));
CREATE POLICY documents_staff_all ON public.vendor_documents FOR ALL TO authenticated
  USING (public.is_staff()) WITH CHECK (public.is_staff());

ALTER TABLE public.verification_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY verif_events_read ON public.verification_events FOR SELECT TO authenticated
  USING ("vendorId" IN (SELECT public.user_vendor_ids()) OR public.is_staff());
CREATE POLICY verif_events_staff_write ON public.verification_events FOR INSERT TO authenticated
  WITH CHECK (public.is_staff());

ALTER TABLE public.vendor_media ENABLE ROW LEVEL SECURITY;
CREATE POLICY media_public_read ON public.vendor_media FOR SELECT TO anon, authenticated
  USING ("isPublic" AND public.vendor_is_public("vendorId"));
CREATE POLICY media_owner_all ON public.vendor_media FOR ALL TO authenticated
  USING ("vendorId" IN (SELECT public.user_vendor_ids()))
  WITH CHECK ("vendorId" IN (SELECT public.user_vendor_ids()));
CREATE POLICY media_staff_all ON public.vendor_media FOR ALL TO authenticated
  USING (public.is_staff()) WITH CHECK (public.is_staff());

ALTER TABLE public.packages ENABLE ROW LEVEL SECURITY;
CREATE POLICY packages_public_read ON public.packages FOR SELECT TO anon, authenticated
  USING ("isActive" AND "deletedAt" IS NULL AND public.vendor_is_public("vendorId"));
CREATE POLICY packages_owner_all ON public.packages FOR ALL TO authenticated
  USING ("vendorId" IN (SELECT public.user_vendor_ids()))
  WITH CHECK ("vendorId" IN (SELECT public.user_vendor_ids()));
CREATE POLICY packages_staff_all ON public.packages FOR ALL TO authenticated
  USING (public.is_staff()) WITH CHECK (public.is_staff());

ALTER TABLE public.package_price_rules ENABLE ROW LEVEL SECURITY;
CREATE POLICY price_rules_read ON public.package_price_rules FOR SELECT TO anon, authenticated
  USING (public.vendor_is_public((SELECT p."vendorId" FROM public.packages p WHERE p.id = "packageId")));
CREATE POLICY price_rules_owner_all ON public.package_price_rules FOR ALL TO authenticated
  USING ((SELECT p."vendorId" FROM public.packages p WHERE p.id = "packageId") IN (SELECT public.user_vendor_ids()))
  WITH CHECK ((SELECT p."vendorId" FROM public.packages p WHERE p.id = "packageId") IN (SELECT public.user_vendor_ids()));

ALTER TABLE public.availability ENABLE ROW LEVEL SECURITY;
CREATE POLICY availability_owner_all ON public.availability FOR ALL TO authenticated
  USING ("vendorId" IN (SELECT public.user_vendor_ids()))
  WITH CHECK ("vendorId" IN (SELECT public.user_vendor_ids()));
CREATE POLICY availability_staff_all ON public.availability FOR ALL TO authenticated
  USING (public.is_staff()) WITH CHECK (public.is_staff());

ALTER TABLE public.subscription_plans ENABLE ROW LEVEL SECURITY;
CREATE POLICY plans_read ON public.subscription_plans FOR SELECT TO anon, authenticated
  USING ("isActive");
CREATE POLICY plans_staff_all ON public.subscription_plans FOR ALL TO authenticated
  USING (public.is_staff()) WITH CHECK (public.is_staff());

ALTER TABLE public.vendor_subscriptions ENABLE ROW LEVEL SECURITY;
CREATE POLICY vendor_subs_read ON public.vendor_subscriptions FOR SELECT TO authenticated
  USING ("vendorId" IN (SELECT public.user_vendor_ids()) OR public.is_staff());
CREATE POLICY vendor_subs_staff_all ON public.vendor_subscriptions FOR ALL TO authenticated
  USING (public.is_staff()) WITH CHECK (public.is_staff());

-- Events, sessions, checklists ----------------------------------------------
ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;
CREATE POLICY events_owner_all ON public.events FOR ALL TO authenticated
  USING (public.event_is_accessible(id))
  WITH CHECK ("customerUserId" = public.current_user_id() OR public.is_staff());

ALTER TABLE public.event_sessions ENABLE ROW LEVEL SECURITY;
CREATE POLICY sessions_owner_all ON public.event_sessions FOR ALL TO authenticated
  USING (public.event_is_accessible("eventId"))
  WITH CHECK (public.event_is_accessible("eventId"));

ALTER TABLE public.event_checklist_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY event_checklist_owner_all ON public.event_checklist_items FOR ALL TO authenticated
  USING (public.event_is_accessible("eventId"))
  WITH CHECK (public.event_is_accessible("eventId"));

ALTER TABLE public.event_shortlists ENABLE ROW LEVEL SECURITY;
CREATE POLICY shortlists_owner_all ON public.event_shortlists FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.event_sessions s
      WHERE s.id = "eventSessionId" AND public.event_is_accessible(s."eventId")
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.event_sessions s
      WHERE s.id = "eventSessionId" AND public.event_is_accessible(s."eventId")
    )
  );

-- Quote requests ------------------------------------------------------------
ALTER TABLE public.quote_requests ENABLE ROW LEVEL SECURITY;
CREATE POLICY quote_requests_participants ON public.quote_requests FOR SELECT TO authenticated
  USING (
    "customerUserId" = public.current_user_id()
    OR EXISTS (
      SELECT 1 FROM public.quote_request_vendors qrv
      WHERE qrv."quoteRequestId" = id AND qrv."vendorId" IN (SELECT public.user_vendor_ids())
    )
    OR public.is_staff()
  );
CREATE POLICY quote_requests_customer_insert ON public.quote_requests FOR INSERT TO authenticated
  WITH CHECK ("customerUserId" = public.current_user_id());
CREATE POLICY quote_requests_customer_update ON public.quote_requests FOR UPDATE TO authenticated
  USING ("customerUserId" = public.current_user_id() OR public.is_staff())
  WITH CHECK ("customerUserId" = public.current_user_id() OR public.is_staff());

ALTER TABLE public.quote_request_vendors ENABLE ROW LEVEL SECURITY;
CREATE POLICY qrv_read ON public.quote_request_vendors FOR SELECT TO authenticated
  USING (
    "vendorId" IN (SELECT public.user_vendor_ids())
    OR EXISTS (
      SELECT 1 FROM public.quote_requests qr
      WHERE qr.id = "quoteRequestId" AND qr."customerUserId" = public.current_user_id()
    )
    OR public.is_staff()
  );
CREATE POLICY qrv_customer_insert ON public.quote_request_vendors FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.quote_requests qr
      WHERE qr.id = "quoteRequestId" AND qr."customerUserId" = public.current_user_id()
    )
    OR public.is_staff()
  );
CREATE POLICY qrv_update ON public.quote_request_vendors FOR UPDATE TO authenticated
  USING (
    "vendorId" IN (SELECT public.user_vendor_ids())
    OR EXISTS (
      SELECT 1 FROM public.quote_requests qr
      WHERE qr.id = "quoteRequestId" AND qr."customerUserId" = public.current_user_id()
    )
    OR public.is_staff()
  )
  WITH CHECK (
    "vendorId" IN (SELECT public.user_vendor_ids())
    OR EXISTS (
      SELECT 1 FROM public.quote_requests qr
      WHERE qr.id = "quoteRequestId" AND qr."customerUserId" = public.current_user_id()
    )
    OR public.is_staff()
  );

-- Transactions --------------------------------------------------------------
ALTER TABLE public.inquiries ENABLE ROW LEVEL SECURITY;
CREATE POLICY inquiries_participants ON public.inquiries FOR SELECT TO authenticated
  USING (
    "vendorId" IN (SELECT public.user_vendor_ids())
    OR EXISTS (
      SELECT 1 FROM public.quote_requests qr
      WHERE qr.id = "quoteRequestId" AND qr."customerUserId" = public.current_user_id()
    )
    OR public.is_staff()
  );
CREATE POLICY inquiries_customer_insert ON public.inquiries FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.quote_requests qr
      WHERE qr.id = "quoteRequestId" AND qr."customerUserId" = public.current_user_id()
    )
  );
CREATE POLICY inquiries_update ON public.inquiries FOR UPDATE TO authenticated
  USING (
    "vendorId" IN (SELECT public.user_vendor_ids())
    OR EXISTS (
      SELECT 1 FROM public.quote_requests qr
      WHERE qr.id = "quoteRequestId" AND qr."customerUserId" = public.current_user_id()
    )
    OR public.is_staff()
  )
  WITH CHECK (
    "vendorId" IN (SELECT public.user_vendor_ids())
    OR EXISTS (
      SELECT 1 FROM public.quote_requests qr
      WHERE qr.id = "quoteRequestId" AND qr."customerUserId" = public.current_user_id()
    )
    OR public.is_staff()
  );

ALTER TABLE public.quotes ENABLE ROW LEVEL SECURITY;
CREATE POLICY quotes_participants_read ON public.quotes FOR SELECT TO authenticated
  USING (
    "vendorId" IN (SELECT public.user_vendor_ids())
    OR EXISTS (
      SELECT 1 FROM public.inquiries i
      JOIN public.quote_requests qr ON qr.id = i."quoteRequestId"
      WHERE i.id = "inquiryId" AND qr."customerUserId" = public.current_user_id()
    )
    OR public.is_staff()
  );
CREATE POLICY quotes_vendor_write ON public.quotes FOR ALL TO authenticated
  USING ("vendorId" IN (SELECT public.user_vendor_ids()) OR public.is_staff())
  WITH CHECK ("vendorId" IN (SELECT public.user_vendor_ids()) OR public.is_staff());

ALTER TABLE public.quote_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY quote_items_read ON public.quote_items FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.quotes q
      LEFT JOIN public.inquiries i ON i.id = q."inquiryId"
      LEFT JOIN public.quote_requests qr ON qr.id = i."quoteRequestId"
      WHERE q.id = "quoteId"
        AND (
          q."vendorId" IN (SELECT public.user_vendor_ids())
          OR qr."customerUserId" = public.current_user_id()
          OR public.is_staff()
        )
    )
  );

ALTER TABLE public.bookings ENABLE ROW LEVEL SECURITY;
CREATE POLICY bookings_participants_read ON public.bookings FOR SELECT TO authenticated
  USING (
    "customerUserId" = public.current_user_id()
    OR "vendorId" IN (SELECT public.user_vendor_ids())
    OR public.is_staff()
  );
CREATE POLICY bookings_customer_insert ON public.bookings FOR INSERT TO authenticated
  WITH CHECK ("customerUserId" = public.current_user_id());
CREATE POLICY bookings_participants_update ON public.bookings FOR UPDATE TO authenticated
  USING (
    "customerUserId" = public.current_user_id()
    OR "vendorId" IN (SELECT public.user_vendor_ids())
    OR public.is_staff()
  )
  WITH CHECK (
    "customerUserId" = public.current_user_id()
    OR "vendorId" IN (SELECT public.user_vendor_ids())
    OR public.is_staff()
  );

ALTER TABLE public.booking_state_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY booking_events_participants_read ON public.booking_state_events FOR SELECT TO authenticated
  USING (public.booking_is_participant("bookingId") OR public.is_staff());
CREATE POLICY booking_events_participants_insert ON public.booking_state_events FOR INSERT TO authenticated
  WITH CHECK (public.booking_is_participant("bookingId") OR public.is_staff());

ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
CREATE POLICY payments_participants_read ON public.payments FOR SELECT TO authenticated
  USING (public.booking_is_participant("bookingId") OR public.is_staff());

ALTER TABLE public.ledger_entries ENABLE ROW LEVEL SECURITY;
CREATE POLICY ledger_participants_read ON public.ledger_entries FOR SELECT TO authenticated
  USING (public.booking_is_participant("bookingId") OR public.is_staff());

ALTER TABLE public.refunds ENABLE ROW LEVEL SECURITY;
CREATE POLICY refunds_participants_read ON public.refunds FOR SELECT TO authenticated
  USING (public.booking_is_participant("bookingId") OR public.is_staff());

-- Reviews -------------------------------------------------------------------
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;
CREATE POLICY reviews_public_read ON public.reviews FOR SELECT TO anon, authenticated
  USING ("moderationStatus" = 'published');
CREATE POLICY reviews_author_read ON public.reviews FOR SELECT TO authenticated
  USING ("customerUserId" = public.current_user_id() OR public.is_staff());
CREATE POLICY reviews_author_insert ON public.reviews FOR INSERT TO authenticated
  WITH CHECK ("customerUserId" = public.current_user_id());
CREATE POLICY reviews_staff_all ON public.reviews FOR ALL TO authenticated
  USING (public.is_staff()) WITH CHECK (public.is_staff());

ALTER TABLE public.favourites ENABLE ROW LEVEL SECURITY;
CREATE POLICY favourites_owner_all ON public.favourites FOR ALL TO authenticated
  USING ("customerUserId" = public.current_user_id())
  WITH CHECK ("customerUserId" = public.current_user_id());

ALTER TABLE public.disputes ENABLE ROW LEVEL SECURITY;
CREATE POLICY disputes_participants_read ON public.disputes FOR SELECT TO authenticated
  USING (public.booking_is_participant("bookingId") OR public.is_staff());
CREATE POLICY disputes_assignee_update ON public.disputes FOR UPDATE TO authenticated
  USING ("assignedTo" = public.current_user_id() OR public.is_staff())
  WITH CHECK ("assignedTo" = public.current_user_id() OR public.is_staff());

-- Messaging -----------------------------------------------------------------
ALTER TABLE public.conversations ENABLE ROW LEVEL SECURITY;
CREATE POLICY conversations_participants ON public.conversations FOR ALL TO authenticated
  USING (
    "customerUserId" = public.current_user_id()
    OR "vendorId" IN (SELECT public.user_vendor_ids())
    OR public.is_staff()
  )
  WITH CHECK (
    "customerUserId" = public.current_user_id()
    OR "vendorId" IN (SELECT public.user_vendor_ids())
    OR public.is_staff()
  );

ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY messages_participants ON public.messages FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.conversations c
      LEFT JOIN public.vendors v ON v.id = c."vendorId"
      WHERE c.id = "conversationId"
        AND (c."customerUserId" = public.current_user_id() OR v."ownerUserId" = public.current_user_id())
    )
    OR public.is_staff()
  )
  WITH CHECK (
    "senderUserId" = public.current_user_id()
    AND EXISTS (
      SELECT 1 FROM public.conversations c
      LEFT JOIN public.vendors v ON v.id = c."vendorId"
      WHERE c.id = "conversationId"
        AND (c."customerUserId" = public.current_user_id() OR v."ownerUserId" = public.current_user_id())
    )
  );

ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
CREATE POLICY notifications_owner ON public.notifications FOR ALL TO authenticated
  USING ("userId" = public.current_user_id())
  WITH CHECK ("userId" = public.current_user_id());

-- Operations ----------------------------------------------------------------
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY audit_staff_read ON public.audit_logs FOR SELECT TO authenticated
  USING (public.is_staff());

ALTER TABLE public.idempotency_keys ENABLE ROW LEVEL SECURITY;
-- no policies: only service_role (bypasses RLS) manages idempotency keys.

ALTER TABLE public.rejection_reasons ENABLE ROW LEVEL SECURITY;
CREATE POLICY rejection_reasons_read ON public.rejection_reasons FOR SELECT TO authenticated
  USING ("isActive" OR public.is_staff());
CREATE POLICY rejection_reasons_staff_all ON public.rejection_reasons FOR ALL TO authenticated
  USING (public.is_staff()) WITH CHECK (public.is_staff());

ALTER TABLE public.platform_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY platform_settings_staff_all ON public.platform_settings FOR ALL TO authenticated
  USING (public.is_staff()) WITH CHECK (public.is_staff());

ALTER TABLE public.refund_rules ENABLE ROW LEVEL SECURITY;
CREATE POLICY refund_rules_read ON public.refund_rules FOR SELECT TO authenticated
  USING ("isActive" OR public.is_staff());
CREATE POLICY refund_rules_staff_all ON public.refund_rules FOR ALL TO authenticated
  USING (public.is_staff()) WITH CHECK (public.is_staff());
