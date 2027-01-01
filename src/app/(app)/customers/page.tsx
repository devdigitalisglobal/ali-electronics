import { Mail, Phone, UserPlus, Users, Wallet } from "lucide-react";
import { ActionForm } from "@/components/action-form";
import { Field, PageHeader, Section, Stats, Table } from "@/components/ui";
import { addCustomer } from "@/lib/actions";
import { requireProfile } from "@/lib/supabase/server";
import { pkr } from "@/lib/utils";
import { CustomerName } from "./details";

export default async function Customers() {
  const { supabase } = await requireProfile();
  const { data, error } = await supabase.from("customers").select("id, name, phone, address, email, created_at, sales(total)").order("name").limit(500);
  if (error) throw error;
  const spent = (c: (typeof data)[number]) => (c.sales as unknown as { total: number }[] ?? []).reduce((t, r) => t + Number(r.total), 0);
  return (
    <div className="space-y-5">
      <PageHeader title="Customers" sub="Everyone who has bought from the shop" icon={<Users />} />
      <Stats items={[
        { label: "Customers", value: data.length, icon: <Users /> },
        { label: "With phone", value: data.filter((c) => c.phone).length, icon: <Phone />, tone: "blue" },
        { label: "With email", value: data.filter((c) => c.email).length, icon: <Mail />, tone: "violet" },
        { label: "Total purchases", value: pkr(data.reduce((t, c) => t + spent(c), 0)), icon: <Wallet />, tone: "green" },
      ]} />
      <Section title="Add a customer" sub="Buyers are also saved automatically when you complete a sale" icon={<UserPlus />}>
        <ActionForm action={addCustomer} submit="Add customer" className="grid gap-3 sm:grid-cols-3"><Field name="name" label="Name" required /><Field name="phone" label="Phone" required /><Field name="address" label="Address" /></ActionForm>
      </Section>
      <Table title="Customer list" head={["Customer", "Phone", "Email", "Address", "Bills", "Total spent"]} empty={!data.length}>
        {data.map((c) => <tr key={c.id}><td><CustomerName customer={{ id: c.id, name: c.name, phone: c.phone, email: c.email, address: c.address, created_at: c.created_at, bills: (c.sales as unknown[] | null)?.length ?? 0, spent: spent(c) }} /></td><td className="whitespace-nowrap">{c.phone}</td><td>{c.email ?? "—"}</td><td className="text-muted">{c.address ?? "—"}</td><td>{(c.sales as unknown[] | null)?.length ?? 0}</td><td className="font-bold tabular-nums text-gold">{pkr(spent(c))}</td></tr>)}
      </Table>
    </div>
  );
}
