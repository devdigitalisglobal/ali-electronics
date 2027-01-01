"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Banknote, CreditCard, Landmark, Search, ShoppingBag, ShoppingCart, Smartphone, Store, Trash2, Truck } from "lucide-react";
import { ProductArt } from "@/components/product-art";
import { Button, Card, Field, Input, Select } from "@/components/ui";
import { createSale } from "@/lib/actions";
import { pkr } from "@/lib/utils";
import { ProductDetails } from "./details";

export type Item = { id: string; name: string; model: string; sku: string; barcode: string | null; brand: string; category: string; selling_price: number; min_selling_price: number; added_tax: number; qty: number; tax_rate: number; tax_mode: string; warranty_parts_months: number; warranty_compressor_months: number; warranty_service_months: number; serials: string[] };
// serial "" means units sold without a serial number; only those can have qty above 1.
type Line = { key: number; item: Item; serial: string; qty: number; price: number };
type Method = "cash" | "card" | "bank" | "wallet";
const methods = [["cash", "Cash", Banknote], ["card", "Card", CreditCard], ["bank", "Bank", Landmark], ["wallet", "Wallet", Smartphone]] as const;
const pick = (on: boolean) => `flex items-center justify-center gap-2 rounded-xl border p-3 text-sm font-semibold transition ${on ? "border-gold bg-gold/15 text-gold" : "border-line text-muted hover:border-gold"}`;
const step = (n: number, title: string) => <h2 className="flex items-center gap-3 font-semibold"><span className="grid size-7 place-items-center rounded-full bg-gold text-sm text-[#0b1d3a]">{n}</span>{title}</h2>;

export function Pos({ items, canGoBelowMin }: { items: Item[]; canGoBelowMin: boolean }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("");
  const [shown, setShown] = useState(12);
  const [lines, setLines] = useState<Line[]>([]);
  const [customer, setCustomer] = useState({ name: "", phone: "", address: "", email: "" });
  const [method, setMethod] = useState<Method>("cash");
  const [second, setSecond] = useState<{ method: Method; amount: number }>({ method: "card", amount: 0 });
  const [wants, setWants] = useState<boolean | null>(null);
  const [delivery, setDelivery] = useState({ address: "", due_on: "", charge: 0 });
  const [error, setError] = useState("");
  const [viewing, setViewing] = useState<Item | null>(null);
  const [pending, start] = useTransition();

  const term = q.trim().toLowerCase();
  const categories = [...new Set(items.map((i) => i.category))].sort();
  const matches = items.filter((i) => (!category || i.category === category) &&
    (!term || [i.name, i.model, i.sku, i.brand, i.barcode ?? ""].some((v) => v.toLowerCase().includes(term)) || i.serials.some((s) => s.toLowerCase() === term)));
  const free = (i: Item) => i.serials.filter((s) => !lines.some((l) => l.serial === s));
  const inCart = (i: Item) => lines.reduce((t, l) => (l.item.id === i.id ? t + l.qty : t), 0);
  const left = (i: Item) => i.qty - inCart(i);
  const freeBlank = (i: Item) => left(i) - free(i).length;

  function add(item: Item) {
    if (left(item) < 1) return setError(`${item.name} is out of stock.`);
    const serial = free(item).find((s) => s.toLowerCase() === term) ?? free(item)[0] ?? "";
    const same = serial ? -1 : lines.findIndex((l) => l.item.id === item.id && !l.serial);
    if (same >= 0) update(same, { qty: lines[same].qty + 1 });
    else setLines([...lines, { key: Math.max(0, ...lines.map((l) => l.key)) + 1, item, serial, qty: 1, price: item.selling_price }]);
    setQ(""); setError("");
  }
  const total = Math.round((lines.reduce((t, l) => t + l.price * l.qty * (1 + l.item.added_tax / 100), 0) + (wants ? delivery.charge : 0)) * 100) / 100;
  const discount = lines.reduce((t, l) => t + (l.item.selling_price - l.price) * l.qty, 0);
  const update = (n: number, patch: Partial<Line>) => setLines(lines.map((l, i) => (i === n ? { ...l, ...patch } : l)));
  const set = (k: keyof typeof customer) => (e: React.ChangeEvent<HTMLInputElement>) => setCustomer({ ...customer, [k]: e.target.value });

  const count = lines.reduce((t, l) => t + l.qty, 0);
  const missing = !lines.length ? "Add a product to the bill."
    : lines.some((l) => !Number.isInteger(l.qty) || l.qty < 1 || left(l.item) < 0) ? "Check the number of units on the bill."
    : !customer.name.trim() || !customer.phone.trim() || !customer.address.trim() ? "Enter the customer's name, phone and address."
    : wants === null ? "Choose whether delivery is needed."
    : wants && !delivery.due_on ? "Choose the delivery date."
    : second.amount > total ? "The split amount is more than the total." : "";

  function pay() {
    setError("");
    start(async () => {
      const result = await createSale({
        customer,
        items: lines.map((l) => ({ product_id: l.item.id, qty: l.qty, unit_price: l.price, serial: l.serial || null })),
        payments: second.amount > 0 ? [{ method, amount: total - second.amount }, { method: second.method, amount: second.amount }] : [{ method, amount: total }],
        delivery: wants ? { address: delivery.address.trim() || customer.address, due_on: delivery.due_on, charge: delivery.charge } : null,
      });
      if (result.id) router.push(`/sales/${result.id}`);
      else setError(result.error ?? "Could not save the sale.");
    });
  }

  return (
    <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_420px]">
      <div className="min-w-0 space-y-4">
        <div className="relative">
          <Search className="absolute left-4 top-4 size-5 text-muted" />
          <Input autoFocus value={q} onChange={(e) => { setQ(e.target.value); setShown(12); }} placeholder="Scan barcode or serial, or search name, brand or model" className="h-13 rounded-2xl pl-12"
            onKeyDown={(e) => { if (e.key === "Enter" && term && matches[0]) { e.preventDefault(); add(matches[0]); } }} />
        </div>
        <div className="flex flex-wrap gap-2">
          {["", ...categories].map((c) => <button key={c} onClick={() => { setCategory(c); setShown(12); }} className={`whitespace-nowrap rounded-full border px-4 py-1.5 text-sm ${category === c ? "border-gold bg-gold text-[#0b1d3a] font-semibold" : "border-line bg-card text-muted"}`}>{c || "All products"}</button>)}
        </div>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 2xl:grid-cols-4">
          {matches.slice(0, shown).map((i) => {
            const more = left(i), added = inCart(i);
            return (
              <div key={i.id} className={`lift flex flex-col overflow-hidden rounded-2xl border bg-card ${added ? "border-gold" : "border-line"}`}>
                <button type="button" onClick={() => setViewing(i)} aria-label={`Details of ${i.name}`} className="flex-1 cursor-pointer text-left">
                  <ProductArt category={i.category} brand={i.brand} className="h-28" />
                  <span className="block p-3 pb-2">
                    <span className="block text-xs text-muted">{i.brand} · {more} left</span>
                    <span className="mt-0.5 line-clamp-2 block min-h-10 text-sm font-semibold">{i.name}</span>
                    <span className="block truncate text-xs text-muted">{i.model}</span>
                    <span className="mt-1 block font-bold tabular-nums text-gold">{pkr(i.selling_price)}</span>
                  </span>
                </button>
                <button type="button" onClick={() => add(i)} disabled={more < 1} className="m-3 mt-0 flex h-10 items-center justify-center gap-2 rounded-xl bg-primary text-sm font-semibold text-primary-fg transition hover:opacity-90 disabled:opacity-40">
                  <ShoppingCart className="size-4" />{more < 1 ? (added ? `All added (${added})` : "Out of stock") : added ? `Add more (${added})` : "Add to cart"}
                </button>
              </div>
            );
          })}
        </div>
        {!matches.length && <p className="text-center text-sm text-muted">No product matches.</p>}
        {matches.length > shown && <div className="text-center"><button className="text-sm font-semibold text-gold" onClick={() => setShown(shown + 24)}>Show more ({matches.length - shown})</button></div>}
        {lines.length > 0 && <a href="#bill" className="sticky bottom-3 z-10 flex items-center justify-between rounded-2xl bg-gold px-5 py-3 font-semibold text-[#0b1d3a] shadow-xl xl:hidden"><span>View bill ({count})</span><span>{pkr(total)}</span></a>}
      </div>

      <div id="bill" className="scroll-mt-20 space-y-4">
        <Card className="space-y-3 p-5">
          {step(1, `Bill (${count})`)}
          {!lines.length && <p className="flex flex-col items-center gap-2 py-6 text-sm text-muted"><ShoppingBag className="size-8 text-gold" />Press “Add to cart” on a product.</p>}
          {lines.map((l, n) => (
            <div key={l.key} className="rounded-xl border border-line p-3">
              <div className="flex gap-3">
                <ProductArt category={l.item.category} brand={l.item.brand} className="size-12 shrink-0 rounded-lg" />
                <div className="min-w-0 flex-1 text-sm"><p className="font-semibold">{l.item.name}</p><p className="text-xs text-muted">{l.item.model} · list {pkr(l.item.selling_price)}{!canGoBelowMin && ` · lowest ${pkr(l.item.min_selling_price)}`}</p></div>
                <button aria-label="Remove" className="self-start text-danger" onClick={() => setLines(lines.filter((_, i) => i !== n))}><Trash2 className="size-4" /></button>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2">
                {l.item.serials.length > 0 && <Select label="Serial" value={l.serial} onChange={(e) => update(n, { serial: e.target.value, qty: 1 })}
                  options={[...(l.serial ? [l.serial] : []), ...free(l.item), ...(!l.serial || freeBlank(l.item) > 0 ? [""] : [])].map((s) => [s, s || "No serial number"])} />}
                {!l.serial && <Field label="Units" type="number" value={l.qty || ""} min={1} max={l.qty + freeBlank(l.item)} onChange={(e) => update(n, { qty: Math.min(Number(e.target.value), l.qty + freeBlank(l.item)) })} />}
                <Field label={l.qty > 1 ? "Price each" : "Price"} type="number" value={l.price} min={canGoBelowMin ? 0 : l.item.min_selling_price} max={l.item.selling_price} onChange={(e) => update(n, { price: Number(e.target.value) })} />
              </div>
            </div>
          ))}
        </Card>
        <Card className="space-y-3 p-5">
          {step(2, "Customer details")}
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Name *" value={customer.name} onChange={set("name")} autoComplete="off" />
            <Field label="Phone *" type="tel" value={customer.phone} onChange={set("phone")} autoComplete="off" placeholder="0300 1234567" />
          </div>
          <Field label="Address *" value={customer.address} onChange={set("address")} autoComplete="off" />
          <Field label="Email (optional)" type="email" value={customer.email} onChange={set("email")} autoComplete="off" />
        </Card>
        <Card className="space-y-3 p-5">
          {step(3, "Delivery needed?")}
          <div className="grid grid-cols-2 gap-2">
            <button type="button" className={pick(wants === true)} onClick={() => setWants(true)}><Truck className="size-4" />Yes, deliver</button>
            <button type="button" className={pick(wants === false)} onClick={() => setWants(false)}><Store className="size-4" />No, takes it now</button>
          </div>
          {wants && <div className="rise space-y-3">
            <Field label="Delivery address" value={delivery.address} placeholder={customer.address || "Same as customer address"} onChange={(e) => setDelivery({ ...delivery, address: e.target.value })} />
            <div className="grid grid-cols-2 gap-2">
              <Field label="Date *" type="date" value={delivery.due_on} onChange={(e) => setDelivery({ ...delivery, due_on: e.target.value })} />
              <Field label="Charges" type="number" min="0" value={delivery.charge || ""} onChange={(e) => setDelivery({ ...delivery, charge: Number(e.target.value) })} />
            </div>
          </div>}
        </Card>
        <Card className="space-y-3 p-5">
          {step(4, "Payment")}
          <div className="grid grid-cols-4 gap-2">{methods.map(([v, label, Icon]) => <button key={v} type="button" className={`${pick(method === v)} flex-col !gap-1 !p-2`} onClick={() => setMethod(v)}><Icon className="size-4" />{label}</button>)}</div>
          <details className="text-sm"><summary className="cursor-pointer text-muted">Split the payment</summary>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <Select label="Second method" value={second.method} onChange={(e) => setSecond({ ...second, method: e.target.value as Method })} options={methods.map(([v, l]) => [v, l])} />
              <Field label="Amount" type="number" min="0" value={second.amount || ""} onChange={(e) => setSecond({ ...second, amount: Number(e.target.value) })} />
            </div>
          </details>
          <div className="rounded-xl bg-gradient-to-br from-[#0b1d3a] to-[#14335f] p-4 text-white">
            <p className="flex justify-between text-sm text-white/70"><span>Discount</span><span>{pkr(discount)}</span></p>
            {wants && delivery.charge > 0 && <p className="flex justify-between text-sm text-white/70"><span>Delivery</span><span>{pkr(delivery.charge)}</span></p>}
            <p className="mt-1 flex items-end justify-between"><span>Total</span><span className="text-3xl font-bold tabular-nums text-[#d2ae5a]">{pkr(total)}</span></p>
          </div>
          {(error || (missing && lines.length > 0)) && <p role="alert" className={`text-sm ${error ? "text-danger" : "text-muted"}`}>{error || missing}</p>}
          <Button className="h-13 w-full text-base" disabled={pending || !!missing} onClick={pay}>{pending ? "Saving…" : "Complete sale"}</Button>
        </Card>
      </div>
      {viewing && <ProductDetails item={viewing} available={left(viewing)} serials={free(viewing)} inCart={inCart(viewing)} onAdd={() => add(viewing)} onClose={() => setViewing(null)} />}
    </div>
  );
}
