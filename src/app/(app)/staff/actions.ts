"use server";
import { randomInt } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { authAdmin } from "@/lib/supabase/admin";
import { requireProfile } from "@/lib/supabase/server";

export type StaffResult = { error?: string; ok?: string; login?: { email: string; password: string } } | null;
const noKey = { error: "Staff logins are not switched on yet. Add SUPABASE_SECRET_KEY in Vercel first." };

/** A random one-time password. The new user must replace it at the first sign in. */
function temporaryPassword() {
  const sets = ["abcdefghijkmnpqrstuvwxyz", "ABCDEFGHJKLMNPQRSTUVWXYZ", "23456789"], pick = (s: string) => s[randomInt(s.length)];
  const group = () => sets.map(pick).join("") + pick(sets.join(""));
  return [group(), group(), group(), group()].join("-");
}

const person = z.object({ name: z.string().trim().min(2, "Enter the full name.").max(100), email: z.email("Enter a correct email address.").max(200).transform((v) => v.toLowerCase()), role: z.enum(["manager", "salesman"]) });
export async function addStaff(_: StaffResult, form: FormData): Promise<StaffResult> {
  const { supabase } = await requireProfile(["admin"]);
  const p = person.safeParse(Object.fromEntries(form));
  if (!p.success) return { error: p.error.issues[0].message };
  const auth = authAdmin();
  if (!auth) return noKey;
  const password = temporaryPassword();
  const { data, error } = await auth.createUser({ email: p.data.email, password, email_confirm: true });
  if (error) return { error: error.code === "email_exists" ? "This email already has a login." : `Login not created. ${error.message}` };
  const role = await supabase.rpc("add_staff", { p_id: data.user.id, p_name: p.data.name, p_role: p.data.role });
  if (role.error) {
    // Nobody is left with a login that has no role.
    await auth.deleteUser(data.user.id);
    return { error: `Login not created. ${role.error.message}` };
  }
  revalidatePath("/staff");
  return { ok: `${p.data.name} can sign in now.`, login: { email: p.data.email, password } };
}

/** The admin's own login cannot be changed from here. */
async function staffMember(id: string) {
  const { supabase } = await requireProfile(["admin"]);
  const { data, error } = await supabase.rpc("staff_list");
  if (error) throw error;
  return { supabase, member: (data as { id: string; email: string; full_name: string; role: string }[]).find((s) => s.id === id && s.role !== "admin") };
}

export async function resetPassword(id: string): Promise<StaffResult> {
  const { supabase, member } = await staffMember(id);
  if (!member) return { error: "This login cannot be changed here." };
  const auth = authAdmin();
  if (!auth) return noKey;
  const password = temporaryPassword();
  const { error } = await auth.updateUserById(member.id, { password });
  if (error) return { error: `Password not reset. ${error.message}` };
  // Setting a password marks it as the user's own, so the "must change" mark goes on afterwards.
  const { data, error: mark } = await supabase.from("profiles").update({ must_change_password: true }).eq("id", member.id).select("id");
  if (mark || !data.length) return { error: "The password was reset but not marked as temporary. Press reset again." };
  revalidatePath("/staff");
  return { ok: `New temporary password for ${member.full_name}.`, login: { email: member.email, password } };
}

export async function setActive(id: string, active: boolean): Promise<StaffResult> {
  const { supabase, member } = await staffMember(id);
  if (!member) return { error: "This login cannot be changed here." };
  const { data, error } = await supabase.from("profiles").update({ active: active === true }).eq("id", member.id).select("id");
  if (error || !data.length) return { error: error?.message ?? "Not saved. Try again." };
  revalidatePath("/staff");
  return { ok: active ? `${member.full_name} can sign in again.` : `${member.full_name} is switched off and can no longer see anything.` };
}
