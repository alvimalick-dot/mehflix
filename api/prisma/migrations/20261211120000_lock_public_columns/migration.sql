-- The Supabase anon key is public. RLS decides which rows it sees; these grants
-- decide which columns. Vendor contact details, CNIC hash, location, private
-- fields and moderation notes stay server-side (managed marketplace: no direct
-- vendor contact). The API connects as the table owner and is unaffected.

REVOKE SELECT ON public.vendors FROM anon, authenticated;
GRANT SELECT ("id", "slug", "businessName", "categoryId", "subtypeId", "cityId", "description",
              "ratingAvg", "ratingCount", "rankingScore", "trustTier", "verificationStatus",
              "createdAt", "updatedAt", "deletedAt")
  ON public.vendors TO anon;
-- Signed-in users also need ownerUserId: the messages policy joins on it.
GRANT SELECT ("id", "slug", "businessName", "categoryId", "subtypeId", "cityId", "description",
              "ratingAvg", "ratingCount", "rankingScore", "trustTier", "verificationStatus",
              "createdAt", "updatedAt", "deletedAt", "ownerUserId")
  ON public.vendors TO authenticated;

-- Published reviews are public, their authors are not.
REVOKE SELECT ON public.reviews FROM anon;
GRANT SELECT ("id", "vendorId", "rating", "text", "moderationStatus", "createdAt") ON public.reviews TO anon;

-- Migration history is nobody's business.
ALTER TABLE public._prisma_migrations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public._prisma_migrations FROM anon, authenticated;
