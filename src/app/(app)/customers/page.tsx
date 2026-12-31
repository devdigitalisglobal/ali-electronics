import { ActionForm } from "@/components/action-form";
import { Card, Field, PageHeader, Table } from "@/components/ui";
import { addCustomer } from "@/lib/actions";
import { requireProfile } from "@/lib/supabase/server";

export default async function Customers() {
  const { supabase } = await requireProfile();
  const { data, error } = await supabase.from("customers").select("id, name, phone, address, email").order("name").limit(500);
  if (error) throw error;
  return (
    <div className="space-y-5">
      <PageHeader title="Customers" />
      <Card><ActionForm action={addCustomer} submit="Add customer" className="grid gap-3 sm:grid-cols-3"><Field name="name" label="Name" required /><Field name="phone" label="Phone" required /><Field name="address" label="Address" /></ActionForm></Card>
      <Table head={["Name", "Phone", "Email", "Address"]} empty={!data.length}>{data.map((c) => <tr key={c.id}><td className="font-medium">{c.name}</td><td>{c.phone}</td><td>{c.email ?? "—"}</td><td className="text-muted">{c.address}</td></tr>)}</Table>
    </div>
  );
}
