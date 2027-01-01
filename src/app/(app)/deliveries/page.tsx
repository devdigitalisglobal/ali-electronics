import { CheckCircle2, Clock, Truck, XCircle } from "lucide-react";
import { Card, Empty, PageHeader, Stats } from "@/components/ui";
import { requireProfile } from "@/lib/supabase/server";
import { isoDay, one } from "@/lib/utils";
import { DeliveryCard, type Delivery } from "./card";

type Sale = { invoice_no: string; sold_at: string; customers: { name: string; phone: string } | null; sale_items: Delivery["items"] };

export default async function Deliveries() {
  const { supabase, profile } = await requireProfile();
  const { data, error } = await supabase.from("deliveries").select("*, sales(invoice_no, sold_at, customers(name, phone), sale_items(description, qty, serial))").order("due_on", { ascending: false }).order("id").limit(200);
  if (error) throw error;
  const count = (...s: string[]) => data.filter((d) => s.includes(d.status)).length;
  const open = (s: string) => s === "pending" || s === "out_for_delivery";
  return (
    <div className="space-y-5">
      <PageHeader title="Deliveries and installation" sub="Track every delivery from the shop to the customer" icon={<Truck />} />
      <Stats items={[
        { label: "Pending", value: count("pending"), icon: <Clock /> },
        { label: "On the way", value: count("out_for_delivery"), icon: <Truck />, tone: "blue" },
        { label: "Completed", value: count("delivered", "installed"), icon: <CheckCircle2 />, tone: "green" },
        { label: "Cancelled", value: count("cancelled"), icon: <XCircle />, tone: "red" },
      ]} />
      {!data.length && <Card className="p-0"><Empty text="No deliveries yet." /></Card>}
      <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
        {[...data].sort((a, b) => Number(open(b.status)) - Number(open(a.status))).map((d) => {
          const { sales, ...row } = d;
          const sale = one(sales as Sale);
          return <DeliveryCard key={d.id} canEdit={profile.role !== "salesman"} delivery={{ ...row, overdue: open(d.status) && d.due_on < isoDay(),
            invoice_no: sale?.invoice_no ?? "", sold_at: sale?.sold_at ?? "", customer: one(sale?.customers) ?? null, items: sale?.sale_items ?? [] }} />;
        })}
      </div>
    </div>
  );
}
