import Link from "next/link";
import { ArrowRight, BellRing } from "lucide-react";
import { Badge, Card, type Tone } from "@/components/ui";
import { day, isoDay } from "@/lib/utils";

export type Reminder = { id: string; due_on: string; assigned_to: string | null; status: string; address: string; invoice_no: string; name: string };

/** Deliveries due by tomorrow, or already late, that are not delivered yet. */
export function DeliveryReminders({ list }: { list: Reminder[] }) {
  if (!list.length) return null;
  const today = isoDay(), noDriver = list.filter((d) => !d.assigned_to).length;
  const due = (d: Reminder): [string, Tone] => (d.due_on < today ? [`Late, due ${day(d.due_on)}`, "red"] : d.due_on === today ? ["Due today", "gold"] : ["Due tomorrow", "blue"]);
  return (
    <Card className="rise overflow-hidden border-amber-500/50 p-0">
      <div className="flex flex-wrap items-center gap-3 border-b border-line bg-amber-500/10 px-5 py-4">
        <span className="grid size-10 place-items-center rounded-xl bg-amber-500/20 text-amber-700 dark:text-amber-300"><BellRing className="size-5" /></span>
        <div className="mr-auto"><h2 className="font-semibold">Delivery reminder</h2><p className="text-xs text-muted">{list.length} not delivered yet{noDriver > 0 && `, ${noDriver} without a driver`}</p></div>
        <Link href="/deliveries" className="text-sm font-semibold text-gold hover:underline">All deliveries</Link>
      </div>
      <ul className="max-h-96 divide-y divide-line overflow-y-auto text-sm">{list.map((d) => {
        const [when, tone] = due(d);
        return (
          <li key={d.id}><Link href={`/deliveries?open=${d.id}`} className="group flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3 transition hover:bg-gold/10">
            <span className="min-w-0 flex-1 basis-48"><span className="block font-medium">{d.name} <span className="text-xs text-muted">{d.invoice_no}</span></span><span className="block truncate text-xs text-muted">{d.address}</span></span>
            <span className="flex flex-wrap gap-1.5"><Badge tone={tone}>{when}</Badge><Badge tone={d.assigned_to ? "muted" : "red"}>{d.assigned_to ? `Driver: ${d.assigned_to}` : "No driver"}</Badge><Badge tone={d.status === "pending" ? "gold" : "blue"}>{d.status === "pending" ? "Not sent" : "On the way"}</Badge></span>
            <ArrowRight className="hidden size-4 text-muted transition group-hover:translate-x-0.5 sm:block" />
          </Link></li>
        );
      })}</ul>
    </Card>
  );
}
