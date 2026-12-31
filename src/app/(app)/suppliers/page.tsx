import { ActionForm } from "@/components/action-form";
import { Card, Field, PageHeader, Select, Table } from "@/components/ui";
import { addSupplier, addSupplierPayment } from "@/lib/actions";
import { requireProfile } from "@/lib/supabase/server";
import { pkr } from "@/lib/utils";

export default async function Suppliers() {
  const { supabase } = await requireProfile(["admin", "manager"]);
  const { data, error } = await supabase.from("suppliers").select("id, name, phone, address, purchases(total), supplier_payments(amount)").order("name");
  if (error) throw error;
  const sum = (a: Record<string, number>[], k: string) => a.reduce((t, r) => t + Number(r[k]), 0);
  return (
    <div className="space-y-5">
      <PageHeader title="Suppliers" sub="Purchases, payments and balance owed" />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card><h2 className="mb-3 font-semibold">New supplier</h2><ActionForm action={addSupplier} submit="Add supplier" className="grid gap-3 sm:grid-cols-2"><Field name="name" label="Name" required /><Field name="phone" label="Phone" /><Field name="address" label="Address" /><Field name="ntn" label="NTN" /></ActionForm></Card>
        <Card><h2 className="mb-3 font-semibold">Record a payment</h2><ActionForm action={addSupplierPayment} submit="Record payment" className="grid gap-3 sm:grid-cols-2">
          <Select name="supplier_id" label="Supplier" options={data.map((s) => [s.id, s.name])} /><Field name="amount" label="Amount" type="number" min="1" required />
          <Select name="method" label="Method" options={[["cash", "Cash"], ["bank", "Bank"], ["card", "Card"], ["wallet", "Wallet"]]} /></ActionForm></Card>
      </div>
      <Table head={["Supplier", "Phone", "Purchased", "Paid", "Balance owed"]} empty={!data.length}>
        {data.map((s) => {
          const bought = sum(s.purchases, "total"), paid = sum(s.supplier_payments, "amount");
          return <tr key={s.id}><td className="font-medium">{s.name}<span className="block text-xs text-muted">{s.address}</span></td><td>{s.phone}</td><td>{pkr(bought)}</td><td>{pkr(paid)}</td><td className="font-semibold text-gold">{pkr(bought - paid)}</td></tr>;
        })}
      </Table>
    </div>
  );
}
