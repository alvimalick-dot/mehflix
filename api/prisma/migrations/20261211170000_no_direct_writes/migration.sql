-- All writes go through the API (which connects as the table owner). Signed-in users and
-- the public key must not change data directly through Supabase's REST endpoint: several
-- row-security write policies let a vendor update its own vendors row (verification,
-- commission), a customer update its own bookings, or a user update its own account status.
-- Removing the table privileges makes every such policy inert, for current and future tables.
DO $$
DECLARE t record;
BEGIN
  FOR t IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' LOOP
    EXECUTE format('REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON public.%I FROM anon, authenticated', t.tablename);
  END LOOP;
END $$;

ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON TABLES FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE USAGE, UPDATE ON SEQUENCES FROM anon, authenticated;

-- Commission is Mehflix's private business: hide it from direct reads of bookings and
-- proposal lines (customers and vendors can read their own rows there).
DO $$
DECLARE tbl text; cols text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY['bookings', 'proposal_lines'] LOOP
    SELECT string_agg(quote_ident(column_name), ', ') INTO cols
      FROM information_schema.columns
     WHERE table_schema = 'public' AND table_name = tbl AND column_name NOT IN ('commissionBps', 'commissionMinor');
    EXECUTE format('REVOKE SELECT ON public.%I FROM anon, authenticated', tbl);
    EXECUTE format('GRANT SELECT (%s) ON public.%I TO authenticated', cols, tbl);
  END LOOP;
END $$;
