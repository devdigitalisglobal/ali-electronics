"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const strong = z.string().min(6, "Use at least 6 characters.").max(72)
  .regex(/[A-Z]/, "Add a capital letter.")
  .regex(/\d/, "Add a number.").regex(/[^A-Za-z0-9]/, "Add a symbol.");

export async function changePassword(_: string | null, form: FormData): Promise<string | null> {
  const password = strong.safeParse(form.get("password"));
  if (!password.success) return password.error.issues[0].message;
  if (password.data !== form.get("confirm")) return "The two passwords do not match.";
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { error } = await supabase.auth.updateUser({ password: password.data });
  if (error?.code === "same_password") return "This is your current password. Choose a new one.";
  // Supabase has its own password rules, which can be stricter than the ones above.
  if (error?.code === "weak_password") return `This password is too weak. ${error.message}`;
  if (error) return "Could not change the password. Choose a different one.";
  redirect("/dashboard");
}
