"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const schema = z.object({ email: z.email().max(200), password: z.string().min(1).max(200), role: z.enum(["admin", "manager", "salesman"]) });
const names = { admin: "Admin", manager: "Branch manager", salesman: "Staff" };

export async function signIn(_: string | null, form: FormData): Promise<string | null> {
  const parsed = schema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return "Enter your email and password.";
  const supabase = await createClient();
  const { email, password, role } = parsed.data;
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return error.status === 429 ? "Too many attempts. Wait a few minutes and try again." : "Email or password is incorrect.";
  // The choice on the login screen never gives access. It only has to match the role the admin gave this login.
  const { data: profile } = await supabase.from("profiles").select("role").eq("id", data.user.id).maybeSingle();
  if (profile && profile.role !== role) {
    await supabase.auth.signOut({ scope: "local" });
    return `This is not ${role === "admin" ? "an Admin" : `a ${names[role]}`} login. Choose "${names[profile.role as keyof typeof names]}" above and sign in again.`;
  }
  const store = await cookies();
  store.set("ae_role", role, { maxAge: 365 * 86400, httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/" });
  store.set("ae_seen", "1", { maxAge: 1800, httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/" });
  redirect("/dashboard");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "local" });
  redirect("/login");
}
