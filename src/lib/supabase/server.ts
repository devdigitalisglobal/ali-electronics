import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

export async function createClient() {
  const store = await cookies();
  return createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        // Server Components cannot set cookies; proxy.ts refreshes them instead.
        try { list.forEach(({ name, value, options }) => store.set(name, value, options)); } catch {}
      },
    },
  });
}

export type Role = "admin" | "manager" | "salesman";

/** Verifies the session with Supabase Auth and enforces active + password-changed. */
export async function requireProfile(allowed?: Role[]) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data: profile } = await supabase.from("profiles")
    .select("full_name, role, active, must_change_password").eq("id", user.id).single();
  if (!profile?.active) redirect("/login?error=disabled");
  if (profile.must_change_password) redirect("/change-password");
  if (allowed && !allowed.includes(profile.role)) redirect("/dashboard");
  return { supabase, profile: profile as { full_name: string; role: Role } };
}

/** Reads every row of a query. Supabase returns at most 1,000 per request, so long lists come in pages. */
export async function fetchAll<T>(page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>): Promise<T[]> {
  const size = 1000, all: T[] = [];
  for (let from = 0; ; from += size) {
    const { data, error } = await page(from, from + size - 1);
    if (error) throw error;
    all.push(...(data ?? []));
    if ((data?.length ?? 0) < size) return all;
  }
}
