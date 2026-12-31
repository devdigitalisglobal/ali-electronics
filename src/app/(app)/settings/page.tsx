import { ActionForm } from "@/components/action-form";
import { Card, Field, PageHeader } from "@/components/ui";
import { removeDemo, saveSettings } from "@/lib/actions";
import { requireProfile } from "@/lib/supabase/server";

export default async function Settings() {
  const { supabase } = await requireProfile(["admin"]);
  const { data: s, error } = await supabase.from("shop_settings").select("*").eq("id", 1).single();
  if (error) throw error;
  return (
    <div className="max-w-3xl space-y-5">
      <PageHeader title="Settings" />
      <Card><h2 className="mb-3 font-semibold">Shop profile (printed on bills)</h2>
        <ActionForm action={saveSettings} submit="Save profile" className="grid gap-3 sm:grid-cols-2">
          <Field name="name" label="Shop name" defaultValue={s.name} required /><Field name="phone" label="Phone" defaultValue={s.phone ?? ""} />
          <Field name="address" label="Address" defaultValue={s.address ?? ""} /><Field name="ntn" label="NTN" defaultValue={s.ntn ?? ""} />
          <Field name="strn" label="STRN" defaultValue={s.strn ?? ""} /><Field name="warranty_terms" label="Warranty terms" defaultValue={s.warranty_terms ?? ""} />
        </ActionForm>
      </Card>
      <Card><h2 className="mb-1 font-semibold">Remove demo data</h2><p className="mb-3 text-sm text-muted">Deletes every record marked DEMO. Your real records stay. This cannot be undone.</p>
        <ActionForm action={removeDemo} submit="Remove demo data" className="grid gap-3 sm:max-w-xs"><Field name="confirm" label="Type REMOVE to confirm" /></ActionForm>
      </Card>
    </div>
  );
}
