import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { env } from "./env";

function buildClient(key: string): SupabaseClient {
  return createClient(env.SUPABASE_URL, key, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false,
    },
  });
}

// Elevated client for admin operations (create/delete auth users, storage).
export const supabaseAdmin: SupabaseClient = buildClient(env.SUPABASE_SERVICE_ROLE_KEY);

// Public client for sign-in / OTP flows scoped to the anon key.
export const supabaseAnon: SupabaseClient = buildClient(env.SUPABASE_ANON_KEY);
