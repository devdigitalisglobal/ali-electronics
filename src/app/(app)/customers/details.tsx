"use client";
import Link from "next/link";
import { useState, useTransition } from "react";
import { ArrowRight, Mail, MapPin, MessageCircle, Phone, ReceiptText } from "lucide-react";
import { Badge, Empty, Person } from "@/components/ui";
import { Fact, Modal, waLink } from "@/components/ui/modal";
import { customerHistory, type CustomerBill } from "@/lib/actions";
import { day, pkr } from "@/lib/utils";

export type Customer = { id: string; name: string; phone: string; email: string | null; address: string | null; created_at: string; bills: number; spent: number };
const contact = "inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-2 text-sm font-semibold transition hover:border-[#d2ae5a]";

export function CustomerName({ customer: c }: { customer: Customer }) {
  const [open, setOpen] = useState(false);
  const [bills, setBills] = useState<CustomerBill[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [, start] = useTransition();
  function show() {
    setOpen(true); setFailed(false);
    start(async () => { try { setBills(await customerHistory(c.id)); } catch { setFailed(true); } });
  }
  return (
    <>
      <button type="button" onClick={show} className="cursor-pointer rounded-lg text-left transition hover:text-gold"><Person name={c.name} /></button>
      {open && (
        <Modal label={`Details of ${c.name}`} onClose={() => setOpen(false)} header={<>
          <div className="flex items-center gap-4">
            <span className="grid size-16 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-[#e2c478] to-[#b8933f] text-2xl font-bold uppercase text-[#0b1d3a]">{c.name.replace("DEMO ", "").charAt(0)}</span>
            <div className="min-w-0"><h2 className="break-words text-2xl font-bold leading-tight">{c.name}</h2><p className="mt-1 text-sm text-white/70">Customer since {day(c.created_at)}</p></div>
          </div>
          <div className="mt-5 flex flex-wrap gap-2">
            <a href={`tel:${c.phone}`} className={contact}><Phone className="size-4 text-[#d2ae5a]" />{c.phone}</a>
            <a href={waLink(c.phone)} target="_blank" rel="noreferrer" className={contact}><MessageCircle className="size-4 text-[#d2ae5a]" />WhatsApp</a>
            {c.email && <a href={`mailto:${c.email}`} className={contact}><Mail className="size-4 text-[#d2ae5a]" />{c.email}</a>}
          </div>
        </>}>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Fact label="Total spent"><span className="text-gold">{pkr(c.spent)}</span></Fact>
            <Fact label="Bills">{c.bills}</Fact>
            <Fact label="Average bill">{pkr(c.bills ? c.spent / c.bills : 0)}</Fact>
            <Fact label="Last purchase">{bills ? (bills[0] ? day(bills[0].sold_at) : "None yet") : "…"}</Fact>
          </div>
          <p className="flex gap-2 rounded-xl border border-line p-3"><MapPin className="mt-0.5 size-4 shrink-0 text-gold" /><span><span className="block text-xs text-muted">Address</span>{c.address || "Not given"}</span></p>
          <div>
            <h3 className="flex items-center gap-2 font-semibold"><ReceiptText className="size-4 text-gold" />Purchase history</h3>
            {failed ? <p role="alert" className="mt-3 text-danger">Could not load the purchases. Close this and try again.</p>
              : !bills ? <div className="mt-3 space-y-2" role="status" aria-label="Loading purchases">{[0, 1].map((i) => <div key={i} className="h-20 animate-pulse rounded-xl bg-line" />)}</div>
              : !bills.length ? <Empty text="No purchases yet." />
              : <ul className="mt-3 space-y-2">{bills.map((b) => (
                <li key={b.id}><Link href={`/sales/${b.id}`} className="group block rounded-xl border border-line p-3 transition hover:border-gold">
                  <span className="flex items-center justify-between gap-3"><span className="font-semibold text-gold">{b.invoice_no}</span><span className="font-bold tabular-nums">{pkr(b.total)}</span></span>
                  <span className="mt-1 block">{b.items.map((i, n) => <span key={n} className="block">{i.description}{i.qty > 1 && ` × ${i.qty}`}{i.serial && <span className="text-xs text-muted"> · S/N {i.serial}</span>}</span>)}</span>
                  <span className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted">{day(b.sold_at)}{b.methods && <span className="capitalize">· paid by {b.methods}</span>}{b.delivery && <Badge tone={b.delivery === "cancelled" ? "red" : b.delivery === "delivered" || b.delivery === "installed" ? "green" : "blue"}>{b.delivery === "pending" ? "Delivery pending" : b.delivery.replaceAll("_", " ")}</Badge>}<ArrowRight className="ml-auto size-4 transition group-hover:translate-x-0.5" /></span>
                </Link></li>
              ))}</ul>}
          </div>
        </Modal>
      )}
    </>
  );
}
