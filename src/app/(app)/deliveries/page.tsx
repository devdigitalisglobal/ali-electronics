import Link from "next/link";
import { CalendarDays, CheckCircle2, Clock, MapPin, Phone, Truck, XCircle } from "lucide-react";
import { Badge, Card, Empty, PageHeader, Person, Stats, type Tone } from "@/components/ui";
import { updateDelivery } from "@/lib/actions";
import { requireProfile } from "@/lib/supabase/server";
import { day, isoDay, one } from "@/lib/utils";

const tones: Record<string, Tone> = { pending: "gold", out_for_delivery: "blue", delivered: "green", installed: "green", cancelled: "red" };

export default async function Deliveries() {
  const { supabase, profile } = await requireProfile();
  const { data, error } = await supabase.from("deliveries").select("id, sale_id, address, due_on, assigned_to, status, sales(invoice_no, customers(name, phone))").order("due_on", { ascending: false }).limit(200);
  if (error) throw error;
  const count = (...s: string[]) => data.filter((d) => s.includes(d.status)).length;
  const box = "h-10 rounded-xl border border-line bg-card px-3 text-sm outline-none focus:border-gold";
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
          const sale = one(d.sales as unknown as { invoice_no: string; customers: { name: string; phone: string } });
          const c = one(sale?.customers);
          return (
            <Card key={d.id} className="lift flex flex-col gap-4 p-5">
              <div className="flex items-center justify-between">
                <Link className="font-semibold text-gold" href={`/sales/${d.sale_id}`}>{sale?.invoice_no}</Link>
                <Badge tone={tones[d.status]}>{d.status.replaceAll("_", " ")}</Badge>
              </div>
              <Person name={c?.name ?? "Walk-in"} sub={c?.phone && <span className="flex items-center gap-1"><Phone className="size-3" />{c.phone}</span>} />
              <div className="space-y-2 rounded-xl bg-bg p-3 text-sm">
                <p className="flex gap-2"><MapPin className="mt-0.5 size-4 shrink-0 text-gold" />{d.address}</p>
                <p className="flex gap-2"><CalendarDays className="mt-0.5 size-4 shrink-0 text-gold" />{day(d.due_on)}
                  {open(d.status) && d.due_on < isoDay() && <Badge tone="red">Overdue</Badge>}</p>
              </div>
              {profile.role !== "salesman" && (
                <form action={updateDelivery} className="mt-auto grid grid-cols-[1fr_1fr_auto] gap-2">
                  <input type="hidden" name="id" value={d.id} />
                  <select name="status" defaultValue={d.status} aria-label="Status" className={`${box} min-w-0`}>{Object.keys(tones).map((s) => <option key={s} value={s}>{s.replaceAll("_", " ")}</option>)}</select>
                  <input name="assigned_to" defaultValue={d.assigned_to ?? ""} placeholder="Assigned to" aria-label="Assigned to" className={`${box} min-w-0`} />
                  <button className="rounded-xl bg-primary px-4 text-sm font-semibold text-primary-fg">Save</button>
                </form>
              )}
            </Card>
          );
        })}
      </div>
    </div>
  );
}
