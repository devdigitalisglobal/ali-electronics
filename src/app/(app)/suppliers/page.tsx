import { CheckCircle2, ShoppingBag, UserPlus, Wallet, Warehouse } from "lucide-react";
import { ActionForm } from "@/components/action-form";
import { Card, Empty, Field, PageHeader, Section, Stats } from "@/components/ui";
import { addSupplier } from "@/lib/actions";
import { requireProfile } from "@/lib/supabase/server";
import { pkr } from "@/lib/utils";
import { SupplierCard } from "./details";
import { PaymentForm } from "./payment";

export default async function Suppliers() {
  const { supabase } = await requireProfile(["admin"]);
  const { data, error } = await supabase.from("suppliers").select("id, name, phone, address, ntn, created_at, purchases(total), supplier_payments(amount)").order("name");
  if (error) throw error;
  const sum = (a: Record<string, number>[], k: string) => a.reduce((t, r) => t + Number(r[k]), 0);
  const list = data.map((s) => ({ ...s, bought: sum(s.purchases, "total"), paid: sum(s.supplier_payments, "amount") }));
  const bought = list.reduce((t, s) => t + s.bought, 0), paid = list.reduce((t, s) => t + s.paid, 0);
  const owed = list.reduce((t, s) => t + Math.max(0, s.bought - s.paid), 0), over = list.reduce((t, s) => t + Math.max(0, s.paid - s.bought), 0);
  return (
    <div className="space-y-5">
      <PageHeader title="Suppliers" sub="Click a supplier to see every product, bill and payment" icon={<Warehouse />} />
      <Stats items={[
        { label: "Suppliers", value: list.length, icon: <Warehouse /> },
        { label: "Purchased", value: pkr(bought), icon: <ShoppingBag />, tone: "blue" },
        { label: "Paid", value: pkr(paid), icon: <CheckCircle2 />, tone: "green" },
        { label: "Balance owed", value: pkr(owed), icon: <Wallet />, tone: "red", hint: over > 0 ? `${pkr(over)} paid extra` : undefined },
      ]} />
      {!list.length && <Card className="p-0"><Empty text="No suppliers yet." /></Card>}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {list.map((s) => <SupplierCard key={s.id} supplier={{ id: s.id, name: s.name, phone: s.phone, address: s.address, ntn: s.ntn, created_at: s.created_at, bought: s.bought, paid: s.paid }} />)}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Section title="New supplier" icon={<UserPlus />}><ActionForm action={addSupplier} submit="Add supplier" className="grid gap-3 sm:grid-cols-2"><Field name="name" label="Name" required /><Field name="phone" label="Phone" /><Field name="address" label="Address" /><Field name="ntn" label="NTN" /></ActionForm></Section>
        <Section title="Record a payment" icon={<Wallet />}><PaymentForm suppliers={list.map((s) => ({ id: s.id, name: s.name, owed: s.bought - s.paid }))} /></Section>
      </div>
    </div>
  );
}
