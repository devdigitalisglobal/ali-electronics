"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const schema = z.object({ email: z.email().max(200), password: z.string().min(1).max(200) });

export async function signIn(_: string | null, form: FormData): Promise<string | null> {
  const parsed = schema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return "Enter your email and password.";
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) return error.status === 429 ? "Too many attempts. Wait a few minutes and try again." : "Email or password is incorrect.";
  (await cookies()).set("ae_seen", "1", { maxAge: 1800, httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/" });
  redirect("/dashboard");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "local" });
  redirect("/login");
}
