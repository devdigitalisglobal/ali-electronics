import { Shell } from "@/components/shell";
import { requireProfile } from "@/lib/supabase/server";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { profile } = await requireProfile();
  return <Shell name={profile.full_name} role={profile.role}>{children}</Shell>;
}
