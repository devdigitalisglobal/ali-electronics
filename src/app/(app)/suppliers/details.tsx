"use client";
import { useState, useTransition } from "react";
import { Hash, MapPin, MessageCircle, Phone } from "lucide-react";
import { Badge, Empty, Person } from "@/components/ui";
import { Fact, Modal, waLink } from "@/components/ui/modal";
import { supplierHistory, type SupplierHistory } from "@/lib/actions";
import { day, pkr } from "@/lib/utils";

export type Supplier = { id: string; name: string; phone: string | null; address: string | null; ntn: string | null; created_at: string; bought: number; paid: number };
const contact = "inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-2 text-sm font-semibold transition hover:border-[#d2ae5a]";
const Bar = ({ s }: { s: Supplier }) => <span className="block h-2 rounded-full bg-line"><span className="block h-full rounded-full bg-gradient-to-r from-gold to-emerald-500" style={{ width: `${s.bought ? Math.min(100, (s.paid / s.bought) * 100) : 0}%` }} /></span>;
const tabs = [["products", "Products"], ["bills", "Purchase bills"], ["payments", "Payments"]] as const;

export function SupplierCard({ supplier: s }: { supplier: Supplier }) {
  const [open, setOpen] = useState(false);
  const [data, setData] = useState<SupplierHistory | null>(null);
  const [failed, setFailed] = useState(false);
  const [tab, setTab] = useState<(typeof tabs)[number][0]>("products");
  const [, start] = useTransition();
  const extra = s.paid > s.bought, left = Math.abs(s.bought - s.paid);
  const units = data?.products.reduce((t, p) => t + p.qty, 0);
  function show() {
    setOpen(true); setFailed(false);
    start(async () => { try { setData(await supplierHistory(s.id)); } catch { setFailed(true); } });
  }
  return (
    <>
      <button type="button" onClick={show} aria-label={`Open ${s.name}`} className="lift cursor-pointer rounded-2xl border border-line bg-card p-5 text-left shadow-[0_1px_2px_rgb(0_0_0/.06),0_12px_32px_-24px_rgb(0_0_0/.35)] transition hover:border-gold">
        <Person name={s.name} sub={[s.phone, s.address].filter(Boolean).join(" · ")} />
        <span className="mt-4 grid grid-cols-2 gap-3 text-sm">
          <span><span className="block text-xs text-muted">Purchased</span><span className="font-semibold tabular-nums">{pkr(s.bought)}</span></span>
          <span><span className="block text-xs text-muted">Paid</span><span className="font-semibold tabular-nums">{pkr(s.paid)}</span></span>
        </span>
        <span className="mt-3 block"><Bar s={s} /></span>
        <span className="mt-4 flex items-center justify-between border-t border-line pt-3"><span className="text-xs uppercase tracking-wider text-muted">{extra ? "Paid extra" : "Balance owed"}</span><span className={`text-lg font-bold tabular-nums ${extra ? "text-danger" : "text-gold"}`}>{pkr(left)}</span></span>
      </button>
      {open && (
        <Modal label={`Details of ${s.name}`} onClose={() => setOpen(false)} header={<>
          <div className="flex items-center gap-4">
            <span className="grid size-16 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-[#e2c478] to-[#b8933f] text-2xl font-bold uppercase text-[#0b1d3a]">{s.name.replace("DEMO ", "").charAt(0)}</span>
            <div className="min-w-0"><h2 className="break-words text-2xl font-bold leading-tight">{s.name}</h2><p className="mt-1 text-sm text-white/70">Added on {day(s.created_at)}</p></div>
          </div>
          {s.phone && <div className="mt-5 flex flex-wrap gap-2">
            <a href={`tel:${s.phone}`} className={contact}><Phone className="size-4 text-[#d2ae5a]" />{s.phone}</a>
            <a href={waLink(s.phone)} target="_blank" rel="noreferrer" className={contact}><MessageCircle className="size-4 text-[#d2ae5a]" />WhatsApp</a>
          </div>}
        </>}>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Fact label="Total purchased">{pkr(s.bought)}</Fact>
              <Fact label="Amount paid"><span className="text-emerald-600 dark:text-emerald-400">{pkr(s.paid)}</span></Fact>
              <Fact label={extra ? "Paid extra" : "Amount left to pay"}><span className={extra ? "text-danger" : "text-gold"}>{pkr(left)}</span></Fact>
              <Fact label="Units bought">{units ?? "…"}</Fact>
            </div>
            <Bar s={s} />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <p className="flex gap-2 rounded-xl border border-line p-3"><MapPin className="mt-0.5 size-4 shrink-0 text-gold" /><span><span className="block text-xs text-muted">Address</span>{s.address || "Not given"}</span></p>
            <p className="flex gap-2 rounded-xl border border-line p-3"><Hash className="mt-0.5 size-4 shrink-0 text-gold" /><span><span className="block text-xs text-muted">NTN</span>{s.ntn || "Not given"}</span></p>
          </div>
          <div>
            <div role="group" aria-label="Supplier history" className="flex gap-1 rounded-2xl bg-bg p-1">{tabs.map(([k, l]) => <button key={k} type="button" aria-pressed={tab === k} onClick={() => setTab(k)} className={`flex-1 rounded-xl px-2 py-2 text-sm font-semibold transition ${tab === k ? "bg-gold text-[#0b1d3a] shadow" : "text-muted hover:text-fg"}`}>{l}{data && ` (${data[k].length})`}</button>)}</div>
            {failed ? <p role="alert" className="mt-3 text-danger">Could not load the history. Close this and try again.</p>
              : !data ? <div className="mt-3 space-y-2" role="status" aria-label="Loading history">{[0, 1, 2].map((i) => <div key={i} className="h-16 animate-pulse rounded-xl bg-line" />)}</div>
              : !data[tab].length ? <Empty text={tab === "payments" ? "No payments yet." : "Nothing bought yet."} />
              : <ul className="mt-3 space-y-2">
                {tab === "products" && data.products.map((p) => (
                  <li key={p.id} className="rounded-xl border border-line p-3">
                    <span className="flex items-start justify-between gap-3"><span><span className="block font-semibold">{p.name}</span><span className="text-xs text-muted">{p.model}</span></span><span className="whitespace-nowrap text-right font-bold tabular-nums">{pkr(p.total)}<span className="block text-xs font-normal text-muted">{pkr(p.total / p.qty)} each</span></span></span>
                    <span className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-muted"><Badge tone="blue">{p.qty} bought</Badge><Badge tone={p.left ? "green" : "muted"}>{p.left} in stock</Badge><span className="ml-auto">Last bought {day(p.last)}</span></span>
                  </li>
                ))}
                {tab === "bills" && data.bills.map((b) => (
                  <li key={b.id} className="rounded-xl border border-line p-3">
                    <span className="flex items-center justify-between gap-3"><span><span className="font-semibold text-gold">{b.invoice_no}</span><span className="text-xs text-muted"> · {day(b.on)}</span></span><span className="font-bold tabular-nums">{pkr(b.total)}</span></span>
                    {b.items.map((i, n) => <span key={n} className="mt-1 flex justify-between gap-3"><span>{i.name} <span className="text-xs text-muted">{i.model}</span></span><span className="whitespace-nowrap text-muted tabular-nums">{i.qty} × {pkr(i.unit_cost)}</span></span>)}
                  </li>
                ))}
                {tab === "payments" && data.payments.map((p) => <li key={p.id} className="flex items-center justify-between gap-3 rounded-xl border border-line p-3"><span className="flex items-center gap-2">{day(p.on)}<Badge tone="blue">{p.method}</Badge></span><span className="font-bold tabular-nums text-emerald-600 dark:text-emerald-400">{pkr(p.amount)}</span></li>)}
              </ul>}
          </div>
        </Modal>
      )}
    </>
  );
}
