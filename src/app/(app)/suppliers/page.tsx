import { CheckCircle2, ShoppingBag, UserPlus, Wallet, Warehouse } from "lucide-react";
import { ActionForm } from "@/components/action-form";
import { Card, Empty, Field, PageHeader, Person, Section, Select, Stats } from "@/components/ui";
import { addSupplier, addSupplierPayment } from "@/lib/actions";
import { requireProfile } from "@/lib/supabase/server";
import { pkr } from "@/lib/utils";

export default async function Suppliers() {
  const { supabase } = await requireProfile(["admin", "manager"]);
  const { data, error } = await supabase.from("suppliers").select("id, name, phone, address, purchases(total), supplier_payments(amount)").order("name");
  if (error) throw error;
  const sum = (a: Record<string, number>[], k: string) => a.reduce((t, r) => t + Number(r[k]), 0);
  const list = data.map((s) => ({ ...s, bought: sum(s.purchases, "total"), paid: sum(s.supplier_payments, "amount") }));
  const bought = list.reduce((t, s) => t + s.bought, 0), paid = list.reduce((t, s) => t + s.paid, 0);
  return (
    <div className="space-y-5">
      <PageHeader title="Suppliers" sub="Purchases, payments and balance owed" icon={<Warehouse />} />
      <Stats items={[
        { label: "Suppliers", value: list.length, icon: <Warehouse /> },
        { label: "Purchased", value: pkr(bought), icon: <ShoppingBag />, tone: "blue" },
        { label: "Paid", value: pkr(paid), icon: <CheckCircle2 />, tone: "green" },
        { label: "Balance owed", value: pkr(bought - paid), icon: <Wallet />, tone: "red" },
      ]} />
      {!list.length && <Card className="p-0"><Empty text="No suppliers yet." /></Card>}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {list.map((s) => (
          <Card key={s.id} className="lift p-5">
            <Person name={s.name} sub={[s.phone, s.address].filter(Boolean).join(" · ")} />
            <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
              <p><span className="block text-xs text-muted">Purchased</span><span className="font-semibold tabular-nums">{pkr(s.bought)}</span></p>
              <p><span className="block text-xs text-muted">Paid</span><span className="font-semibold tabular-nums">{pkr(s.paid)}</span></p>
            </div>
            <div className="mt-3 h-2 rounded-full bg-line"><div className="h-full rounded-full bg-gradient-to-r from-gold to-emerald-500" style={{ width: `${s.bought ? Math.min(100, (s.paid / s.bought) * 100) : 0}%` }} /></div>
            <p className="mt-4 flex items-center justify-between border-t border-line pt-3"><span className="text-xs uppercase tracking-wider text-muted">Balance owed</span><span className="text-lg font-bold tabular-nums text-gold">{pkr(s.bought - s.paid)}</span></p>
          </Card>
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Section title="New supplier" icon={<UserPlus />}><ActionForm action={addSupplier} submit="Add supplier" className="grid gap-3 sm:grid-cols-2"><Field name="name" label="Name" required /><Field name="phone" label="Phone" /><Field name="address" label="Address" /><Field name="ntn" label="NTN" /></ActionForm></Section>
        <Section title="Record a payment" icon={<Wallet />}><ActionForm action={addSupplierPayment} submit="Record payment" className="grid gap-3 sm:grid-cols-2">
          <Select name="supplier_id" label="Supplier" options={data.map((s) => [s.id, s.name])} /><Field name="amount" label="Amount" type="number" min="1" required />
          <Select name="method" label="Method" options={[["cash", "Cash"], ["bank", "Bank"], ["card", "Card"], ["wallet", "Wallet"]]} /></ActionForm></Section>
      </div>
    </div>
  );
}
