import { Settings as Cog, Store, Trash2 } from "lucide-react";
import { ActionForm } from "@/components/action-form";
import { Card, Field, PageHeader, Section } from "@/components/ui";
import { removeDemo, saveSettings } from "@/lib/actions";
import { requireProfile } from "@/lib/supabase/server";

export default async function Settings() {
  const { supabase } = await requireProfile(["admin"]);
  const { data: s, error } = await supabase.from("shop_settings").select("*").eq("id", 1).single();
  if (error) throw error;
  return (
    <div className="space-y-5">
      <PageHeader title="Settings" sub="Your shop profile and data tools" icon={<Cog />} />
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
        <Section title="Shop profile" sub="Printed on every bill" icon={<Store />}>
          <ActionForm action={saveSettings} submit="Save profile" className="grid gap-3 sm:grid-cols-2">
            <Field name="name" label="Shop name" defaultValue={s.name} required /><Field name="phone" label="Phone" defaultValue={s.phone ?? ""} />
            <Field name="address" label="Address" defaultValue={s.address ?? ""} /><Field name="ntn" label="NTN" defaultValue={s.ntn ?? ""} />
            <Field name="strn" label="STRN" defaultValue={s.strn ?? ""} /><Field name="warranty_terms" label="Warranty terms" defaultValue={s.warranty_terms ?? ""} />
          </ActionForm>
        </Section>
        <div className="space-y-5">
          <Card className="overflow-hidden p-0">
            <div className="border-b-4 border-[#d2ae5a] bg-[#0b1d3a] p-5 text-white"><p className="text-xl font-bold">{s.name}</p><p className="text-xs text-white/70">{s.address || "Add your address"}</p><p className="text-xs text-white/70">{s.phone || "Add your phone number"}</p></div>
            <p className="p-5 text-xs text-muted">NTN {s.ntn || "—"} · STRN {s.strn || "—"}<br />This is the top of your bill. Save to update it.</p>
          </Card>
          <Section title="Remove demo data" sub="This cannot be undone" icon={<Trash2 />} className="border-danger/40">
            <p className="mb-3 text-sm text-muted">Deletes every record marked DEMO. Your real records stay.</p>
            <ActionForm action={removeDemo} submit="Remove demo data" className="grid gap-3"><Field name="confirm" label="Type REMOVE to confirm" /></ActionForm>
          </Section>
        </div>
      </div>
    </div>
  );
}
