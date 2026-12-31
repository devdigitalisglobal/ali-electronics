"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Trash2 } from "lucide-react";
import { Button, Card, Field, Input, Select } from "@/components/ui";
import { createSale } from "@/lib/actions";
import { pkr } from "@/lib/utils";

export type Item = { id: string; name: string; model: string; sku: string; barcode: string | null; selling_price: number; min_selling_price: number; added_tax: number; qty: number; serials: string[] };
type Line = { item: Item; serial: string; price: number };
const methods = [["cash", "Cash"], ["card", "Card"], ["bank", "Bank transfer"], ["wallet", "Mobile wallet"]] as [string, string][];

export function Pos({ items, customers, canGoBelowMin }: { items: Item[]; customers: { id: string; name: string; phone: string }[]; canGoBelowMin: boolean }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [lines, setLines] = useState<Line[]>([]);
  const [customer, setCustomer] = useState("");
  const [method, setMethod] = useState("cash");
  const [second, setSecond] = useState({ method: "card", amount: 0 });
  const [delivery, setDelivery] = useState({ on: false, address: "", due_on: "", charge: 0 });
  const [error, setError] = useState("");
  const [pending, start] = useTransition();

  const term = q.trim().toLowerCase();
  const matches = term ? items.filter((i) => [i.name, i.model, i.sku, i.barcode ?? ""].some((v) => v.toLowerCase().includes(term)) || i.serials.some((s) => s.toLowerCase() === term)).slice(0, 8) : [];
  const free = (i: Item) => i.serials.filter((s) => !lines.some((l) => l.serial === s));

  function add(item: Item) {
    const scanned = free(item).find((s) => s.toLowerCase() === term);
    const serial = scanned ?? free(item)[0];
    if (!serial) return setError(`${item.name} is out of stock.`);
    setLines([...lines, { item, serial, price: item.selling_price }]); setQ(""); setError("");
  }
  const lineTotal = (l: Line) => l.price * (1 + l.item.added_tax / 100);
  const total = Math.round((lines.reduce((t, l) => t + lineTotal(l), 0) + (delivery.on ? delivery.charge : 0)) * 100) / 100;
  const discount = lines.reduce((t, l) => t + l.item.selling_price - l.price, 0);
  const update = (n: number, patch: Partial<Line>) => setLines(lines.map((l, i) => (i === n ? { ...l, ...patch } : l)));

  function pay() {
    setError("");
    start(async () => {
      const result = await createSale({
        customer: customer || null,
        items: lines.map((l) => ({ product_id: l.item.id, qty: 1, unit_price: l.price, serial: l.serial })),
        payments: second.amount > 0 ? [{ method: method as "cash", amount: total - second.amount }, { method: second.method as "card", amount: second.amount }] : [{ method: method as "cash", amount: total }],
        delivery: delivery.on ? { address: delivery.address, due_on: delivery.due_on, charge: delivery.charge } : null,
      });
      if (result.id) router.push(`/sales/${result.id}`);
      else setError(result.error ?? "Could not save the sale.");
    });
  }

  return (
    <div className="grid items-start gap-4 xl:grid-cols-[1fr_380px]">
      <div className="space-y-4">
        <Card className="p-4">
          <Input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Scan barcode or serial, or search name / model"
            onKeyDown={(e) => { if (e.key === "Enter" && matches[0]) { e.preventDefault(); add(matches[0]); } }} />
          {matches.map((i) => (
            <button key={i.id} onClick={() => add(i)} className="mt-2 flex w-full justify-between gap-3 rounded-lg border border-line p-3 text-left text-sm hover:border-gold">
              <span>{i.name}<span className="block text-xs text-muted">{i.model} · {free(i).length} available</span></span><span className="tabular-nums">{pkr(i.selling_price)}</span>
            </button>
          ))}
          {term && !matches.length && <p className="mt-3 text-sm text-muted">No match.</p>}
        </Card>
        <Card className="space-y-3 p-4">
          {!lines.length && <p className="py-8 text-center text-sm text-muted">The bill is empty.</p>}
          {lines.map((l, n) => (
            <div key={l.serial} className="grid items-end gap-3 border-b border-line pb-3 sm:grid-cols-[1fr_180px_140px_40px]">
              <div className="text-sm"><p className="font-medium">{l.item.name}</p><p className="text-xs text-muted">{l.item.model} · list {pkr(l.item.selling_price)}{!canGoBelowMin && ` · lowest ${pkr(l.item.min_selling_price)}`}</p></div>
              <Select aria-label="Serial number" value={l.serial} onChange={(e) => update(n, { serial: e.target.value })} options={[l.serial, ...free(l.item)].map((s) => [s, s])} />
              <Input aria-label="Price" type="number" value={l.price} min={canGoBelowMin ? 0 : l.item.min_selling_price} max={l.item.selling_price} onChange={(e) => update(n, { price: Number(e.target.value) })} />
              <button aria-label="Remove" className="h-11 text-danger" onClick={() => setLines(lines.filter((_, i) => i !== n))}><Trash2 className="mx-auto size-4" /></button>
            </div>
          ))}
        </Card>
      </div>
      <Card className="space-y-4 xl:sticky xl:top-20">
        <Select label="Customer" value={customer} onChange={(e) => setCustomer(e.target.value)} options={[["", "Walk-in customer"], ...customers.map((c) => [c.id, `${c.name} · ${c.phone}`] as [string, string])]} />
        <Select label="Payment" value={method} onChange={(e) => setMethod(e.target.value)} options={methods} />
        <div className="grid grid-cols-2 gap-2">
          <Select label="Split with" value={second.method} onChange={(e) => setSecond({ ...second, method: e.target.value })} options={methods} />
          <Field label="Split amount" type="number" min="0" value={second.amount || ""} onChange={(e) => setSecond({ ...second, amount: Number(e.target.value) })} />
        </div>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={delivery.on} onChange={(e) => setDelivery({ ...delivery, on: e.target.checked })} /> Delivery / installation</label>
        {delivery.on && <div className="space-y-2">
          <Field label="Address" value={delivery.address} onChange={(e) => setDelivery({ ...delivery, address: e.target.value })} />
          <Field label="Date" type="date" value={delivery.due_on} onChange={(e) => setDelivery({ ...delivery, due_on: e.target.value })} />
          <Field label="Charges" type="number" min="0" value={delivery.charge || ""} onChange={(e) => setDelivery({ ...delivery, charge: Number(e.target.value) })} />
        </div>}
        <div className="space-y-1 border-t border-line pt-3 text-sm">
          <p className="flex justify-between text-muted"><span>Items</span><span>{lines.length}</span></p>
          <p className="flex justify-between text-muted"><span>Discount</span><span>{pkr(discount)}</span></p>
          <p className="flex justify-between text-2xl font-semibold"><span>Total</span><span className="tabular-nums text-gold">{pkr(total)}</span></p>
        </div>
        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
        <Button className="h-12 w-full" disabled={pending || !lines.length || second.amount > total} onClick={pay}>{pending ? "Saving…" : "Complete sale"}</Button>
      </Card>
    </div>
  );
}
