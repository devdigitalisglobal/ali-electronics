"use client";
import { useState, useTransition } from "react";
import { PackagePlus, Trash2 } from "lucide-react";
import type { Result } from "@/components/action-form";
import { ProductArt } from "@/components/product-art";
import { LineFields, lineProblem, lineTotal, type StockLine } from "@/components/stock/line";
import { ProductPicker, type StockProduct } from "@/components/stock/picker";
import { Button, Field, Select } from "@/components/ui";
import { receiveStock } from "@/lib/actions";
import { pkr } from "@/lib/utils";

export function ReceivePurchase({ suppliers, products, today }: { suppliers: [string, string][]; products: StockProduct[]; today: string }) {
  const [supplier, setSupplier] = useState("");
  const [invoice, setInvoice] = useState("");
  const [date, setDate] = useState(today);
  const [lines, setLines] = useState<(StockLine & { product: StockProduct })[]>([]);
  const [result, setResult] = useState<Result>(null);
  const [pending, start] = useTransition();

  const toggle = (product: StockProduct) => {
    setResult(null);
    setLines(lines.some((l) => l.product.id === product.id) ? lines.filter((l) => l.product.id !== product.id)
      : [...lines, { product, qty: "1", unit_cost: product.cost ? String(product.cost) : "", warranty: "12", serials: "" }]);
  };
  const units = lines.reduce((t, l) => t + (Number(l.qty) || 0), 0);
  const bad = lines.find(lineProblem);
  const problem = !supplier ? "Choose the supplier." : !lines.length ? "Choose at least one product." : bad ? `${bad.product.name}: ${lineProblem(bad)}` : "";

  function save() {
    start(async () => {
      const r = await receiveStock({ supplier_id: supplier, invoice_no: invoice, date, lines: lines.map(({ product, ...l }) => ({ product_id: product.id, ...l })) });
      setResult(r);
      if (r?.ok) { setLines([]); setInvoice(""); }
    });
  }
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <Select label="Supplier" value={supplier} onChange={(e) => setSupplier(e.target.value)} options={[["", "Choose supplier"], ...suppliers]} />
        <Field label="Supplier invoice no." placeholder="Optional" value={invoice} onChange={(e) => setInvoice(e.target.value)} />
        <Field label="Purchase date" type="date" max={today} value={date} onChange={(e) => setDate(e.target.value)} />
      </div>
      <div className="space-y-1.5"><p className="text-sm font-medium">Products in this order</p>
        <ProductPicker products={products} selected={lines.map((l) => l.product.id)} onPick={toggle} placeholder="Search by name or model and tick several products" /></div>
      {!lines.length && <p className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-line py-8 text-center text-sm text-muted"><PackagePlus className="size-8 text-gold" />Tick every product that came from this supplier.</p>}
      {lines.map((l, n) => (
        <div key={l.product.id} className="space-y-3 rounded-2xl border border-line p-4">
          <div className="flex items-center gap-3">
            <ProductArt category={l.product.category} brand={l.product.brand} className="size-11 shrink-0 rounded-lg" />
            <div className="min-w-0 flex-1 text-sm"><p className="truncate font-semibold">{l.product.name}</p><p className="truncate text-xs text-muted">{l.product.model} · {l.product.qty} in stock now</p></div>
            <span className="font-semibold tabular-nums">{pkr(lineTotal(l))}</span>
            <button type="button" aria-label={`Remove ${l.product.name}`} className="rounded-lg p-2 text-danger hover:bg-line" onClick={() => toggle(l.product)}><Trash2 className="size-4" /></button>
          </div>
          <LineFields line={l} onChange={(patch) => setLines(lines.map((x, i) => (i === n ? { ...x, ...patch } : x)))} />
        </div>
      ))}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-2xl bg-bg p-4">
        <p className="mr-auto text-sm text-muted">{lines.length} product{lines.length === 1 ? "" : "s"} · {units} unit{units === 1 ? "" : "s"}<span className="block text-xl font-bold tabular-nums text-fg">{pkr(lines.reduce((t, l) => t + lineTotal(l), 0))}</span></p>
        <Button type="button" disabled={pending || !!problem} onClick={save}>{pending ? "Saving…" : "Add to stock"}</Button>
      </div>
      {result?.error ? <p role="alert" className="text-sm text-danger">{result.error}</p> : result?.ok && !lines.length ? <p role="status" className="text-sm font-semibold text-gold">{result.ok}</p>
        : problem && lines.length > 0 && <p className="text-sm text-muted">{problem}</p>}
    </div>
  );
}
