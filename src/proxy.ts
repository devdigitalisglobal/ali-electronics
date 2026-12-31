import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

const IDLE_SECONDS = 30 * 60;
const SEEN = "ae_seen";

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  const supabase = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list) => {
        list.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });
  const { data: { user } } = await supabase.auth.getUser();
  const onLogin = request.nextUrl.pathname === "/login";

  const toLogin = (reason?: string) => {
    const url = new URL("/login", request.url);
    if (reason) url.searchParams.set("error", reason);
    const res = NextResponse.redirect(url);
    response.cookies.getAll().forEach((c) => res.cookies.set(c));
    res.cookies.delete(SEEN);
    return res;
  };

  if (!user) return onLogin ? response : toLogin();

  // The marker expires after the idle window; a session without it is signed out.
  if (!request.cookies.has(SEEN) && !onLogin) {
    await supabase.auth.signOut({ scope: "local" });
    return toLogin("idle");
  }
  if (!onLogin) {
    response.cookies.set(SEEN, "1", { maxAge: IDLE_SECONDS, httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/" });
  }
  return response;
}

export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"] };
