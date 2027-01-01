"use client";
import Link from "next/link";
import { useState } from "react";
import { CalendarDays, CheckCircle2, ClipboardList, MapPin, MessageCircle, Package, Phone, Truck, UserRound, Wrench, XCircle } from "lucide-react";
import { Badge, Button, Card, Person, type Tone } from "@/components/ui";
import { Fact, Modal, waLink } from "@/components/ui/modal";
import { day, dayTime } from "@/lib/utils";
import { UpdateForm } from "./update-form";

export type Delivery = { id: string; sale_id: string; address: string; due_on: string; assigned_to: string | null; status: string; overdue: boolean;
  assigned_at?: string | null; out_at?: string | null; delivered_at?: string | null; installed_at?: string | null; cancelled_at?: string | null;
  invoice_no: string; sold_at: string; customer: { name: string; phone: string } | null; items: { description: string; qty: number; serial: string | null }[] };
const tones: Record<string, Tone> = { pending: "gold", out_for_delivery: "blue", delivered: "green", installed: "green", cancelled: "red" };
const text = (s: string) => s.replaceAll("_", " ");
export function DeliveryCard({ delivery: d, canEdit, startOpen }: { delivery: Delivery; canEdit: boolean; startOpen: boolean }) {
  const [open, setOpen] = useState(startOpen);
  const name = d.customer?.name ?? "Walk-in";
  // Redrawn after each save, so the boxes always show what is really stored.
  const form = canEdit && <UpdateForm key={[d.status, d.assigned_to, d.assigned_at, d.out_at, d.delivered_at].join("|")} d={d} />;
  const arrived = d.status === "delivered" || d.status === "installed";
  const left = arrived || d.status === "out_for_delivery" || !!d.out_at;
  const when = (at?: string | null) => (at ? dayTime(at) : "Date not recorded");
  const steps: { title: string; note: string; done: boolean; icon: typeof Truck; bad?: boolean }[] = [
    { title: "Order placed", note: dayTime(d.sold_at), done: true, icon: ClipboardList },
    { title: d.assigned_to ? `Assigned to ${d.assigned_to}` : "Driver", note: d.assigned_to ? when(d.assigned_at) : "No driver assigned", done: !!d.assigned_to, icon: UserRound },
    { title: "Out for delivery", note: left ? when(d.out_at) : "Not yet", done: left, icon: Truck },
    ...(d.status === "cancelled" ? [{ title: "Cancelled", note: when(d.cancelled_at), done: true, icon: XCircle, bad: true }] : [
      { title: "Delivered", note: arrived ? when(d.delivered_at) : `Due ${day(d.due_on)}`, done: arrived, icon: CheckCircle2 },
      ...(d.status === "installed" ? [{ title: "Installed", note: when(d.installed_at), done: true, icon: Wrench }] : []),
    ]),
  ];
  return (
    <Card className="lift flex flex-col gap-4 p-5">
      <button type="button" aria-label={`Details of delivery ${d.invoice_no}`} onClick={() => setOpen(true)} className="flex flex-1 cursor-pointer flex-col gap-4 text-left">
        <span className="flex items-center justify-between"><span className="font-semibold text-gold">{d.invoice_no}</span><Badge tone={tones[d.status]}>{text(d.status)}</Badge></span>
        <Person name={name} sub={d.customer?.phone && <span className="flex items-center gap-1"><Phone className="size-3" />{d.customer.phone}</span>} />
        <span className="block space-y-2 rounded-xl bg-bg p-3 text-sm">
          <span className="flex gap-2"><MapPin className="mt-0.5 size-4 shrink-0 text-gold" />{d.address}</span>
          <span className="flex gap-2"><CalendarDays className="mt-0.5 size-4 shrink-0 text-gold" />Due {day(d.due_on)}{d.overdue && <Badge tone="red">Overdue</Badge>}</span>
          <span className="flex gap-2"><Truck className="mt-0.5 size-4 shrink-0 text-gold" /><span>{d.assigned_to ?? <span className="text-muted">No driver assigned</span>}{d.assigned_to && <span className="block text-xs text-muted">Assigned: {when(d.assigned_at)}</span>}</span></span>
          {left && !arrived && <span className="flex gap-2"><ClipboardList className="mt-0.5 size-4 shrink-0 text-gold" /><span>Out for delivery<span className="block text-xs text-muted">{when(d.out_at)}</span></span></span>}
          {arrived && <span className="flex gap-2"><CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" /><span>Delivered<span className="block text-xs text-muted">{when(d.delivered_at)}</span></span></span>}
        </span>
      </button>
      {canEdit && <Button type="button" className="h-10 w-full" onClick={() => setOpen(true)}>Update delivery</Button>}
      {open && (
        <Modal label={`Delivery ${d.invoice_no}`} onClose={() => setOpen(false)} header={
          <div className="flex items-center gap-4">
            <span className="grid size-16 shrink-0 place-items-center rounded-2xl border border-white/15 bg-white/10 text-[#d2ae5a]"><Truck className="size-8" /></span>
            <div className="min-w-0"><p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#d2ae5a]">Delivery {d.invoice_no}</p><h2 className="mt-1 break-words text-2xl font-bold leading-tight">{name}</h2>
              <p className="mt-2 flex flex-wrap gap-2"><span className="rounded-full bg-[#d2ae5a] px-3 py-0.5 text-xs font-bold capitalize text-[#0b1d3a]">{text(d.status)}</span>{d.overdue && <span className="rounded-full bg-rose-500 px-3 py-0.5 text-xs font-bold text-white">Overdue</span>}</p></div>
          </div>
        }>
          <div className="grid gap-3 sm:grid-cols-3">
            <Fact label="Driver">{d.assigned_to ?? "Not assigned"}</Fact>
            <Fact label="Out for delivery">{left ? when(d.out_at) : "Not yet"}</Fact>
            <Fact label="Delivered">{arrived ? when(d.delivered_at) : "Not yet"}</Fact>
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <h3 className="mb-3 font-semibold">Delivery progress</h3>
              <ol>{steps.map((s, i) => (
                <li key={s.title} className="relative flex gap-3 pb-5 last:pb-0">
                  {i < steps.length - 1 && <span className={`absolute left-[1.0625rem] top-9 h-[calc(100%-2.25rem)] w-0.5 ${steps[i + 1].done ? "bg-gold" : "bg-line"}`} />}
                  <span className={`grid size-9 shrink-0 place-items-center rounded-full ${s.bad ? "bg-rose-500 text-white" : s.done ? "bg-gold text-[#0b1d3a]" : "border border-line text-muted"}`}><s.icon className="size-4" /></span>
                  <span><span className={`block font-semibold ${s.done ? "" : "text-muted"}`}>{s.title}</span><span className="block text-xs text-muted">{s.note}</span></span>
                </li>
              ))}</ol>
            </div>
            <div className="space-y-4">
              <div><h3 className="mb-2 font-semibold">Deliver to</h3><p className="flex gap-2"><MapPin className="mt-0.5 size-4 shrink-0 text-gold" />{d.address}</p>
                {d.customer?.phone && <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1"><a href={`tel:${d.customer.phone}`} className="flex items-center gap-2 hover:text-gold"><Phone className="size-4 text-gold" />{d.customer.phone}</a><a href={waLink(d.customer.phone)} target="_blank" rel="noreferrer" className="flex items-center gap-2 hover:text-gold"><MessageCircle className="size-4 text-gold" />WhatsApp</a></p>}</div>
              <div><h3 className="mb-2 font-semibold">Products</h3><ul className="space-y-2">{d.items.map((i, n) => <li key={n} className="flex gap-2"><Package className="mt-0.5 size-4 shrink-0 text-gold" /><span>{i.description}{i.qty > 1 && ` × ${i.qty}`}{i.serial && <span className="block text-xs text-muted">S/N {i.serial}</span>}</span></li>)}</ul></div>
              <Link href={`/sales/${d.sale_id}`} className="inline-block font-semibold text-gold hover:underline">Open the bill</Link>
            </div>
          </div>
          {form && <div className="rounded-2xl bg-bg p-4"><p className="mb-3 font-semibold">Update this delivery</p>{form}</div>}
        </Modal>
      )}
    </Card>
  );
}
