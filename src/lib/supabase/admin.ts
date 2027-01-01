import "server-only";
import { createClient } from "@supabase/supabase-js";

/** Supabase Auth with the secret key, for creating staff logins and nothing else. Call it only after checking for the admin role. Null when the key is not set up. */
export function authAdmin() {
  const key = process.env.SUPABASE_SECRET_KEY;
  return key ? createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, key, { auth: { persistSession: false, autoRefreshToken: false } }).auth.admin : null;
}
