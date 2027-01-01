"use client";
import { useState, useTransition } from "react";
import { PackageMinus, X } from "lucide-react";
import type { Result } from "@/components/action-form";
import { ProductArt } from "@/components/product-art";
import { ProductPicker, type StockProduct } from "@/components/stock/picker";
import { Button, Field, Select } from "@/components/ui";
import { findStock, removeUnits, type StockUnit } from "@/lib/actions";
import { pkr } from "@/lib/utils";

const statuses: [string, string][] = [["damaged", "Damaged"], ["display", "Display item"], ["returned_to_supplier", "Returned to supplier"]];

/** A branch manager sees no supplier or cost, and cannot return units to a supplier. */
export function TakeOut({ products, admin }: { products: StockProduct[]; admin: boolean }) {
  const [productId, setProductId] = useState("");
  const [units, setUnits] = useState<StockUnit[]>([]);
  const [qty, setQty] = useState("1");
  const [supplier, setSupplier] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const [status, setStatus] = useState("damaged");
  const [reason, setReason] = useState("");
  const [result, setResult] = useState<Result>(null);
  const [pending, start] = useTransition();

  const product = products.find((p) => p.id === productId);
  const clear = () => { setProductId(""); setUnits([]); setQty("1"); setSupplier(""); setPicked([]); };
  function load(by: { product_id: string } | { serial: string }) {
    setResult(null); clear();
    start(async () => {
      const found = await findStock(by);
      if (!found.product_id) return setResult({ error: "serial" in by ? `Nothing in stock has the model or serial number “${by.serial}”.` : "This product was not found." });
      setProductId(found.product_id); setUnits(found.units);
      if ("serial" in by) { const hit = found.units.find((u) => u.serial === by.serial); if (hit?.serial) setPicked([hit.serial]); }
    });
  }
  const bySupplier = new Map<string, { id: string | null; name: string; qty: number }>();
  for (const u of units) { const k = u.supplier_id ?? "", s = bySupplier.get(k); bySupplier.set(k, { id: u.supplier_id, name: u.supplier, qty: (s?.qty ?? 0) + 1 }); }
  const pool = supplier ? units.filter((u) => u.supplier_id === supplier) : units;
  const serials = pool.flatMap((u) => (u.serial ? [u.serial] : []));
  const count = picked.length || Number(qty);
  const problem = !Number.isInteger(count) || count < 1 ? "Enter how many units to take out." : count > pool.length ? `Only ${pool.length} available.` : !reason.trim() ? "Enter a reason." : "";

  function save() {
    start(async () => {
      const r = await removeUnits({ product_id: productId, qty: count, status: status as "damaged", reason, supplier_id: supplier || null, serials: picked });
      setResult(r?.ok ? { ok: `${product?.model}: ${r.ok}` } : r);
      if (r?.ok) { clear(); setReason(""); }
    });
  }
  return (
    <div className="space-y-4">
      <ProductPicker products={products} selected={productId ? [productId] : []} onPick={(p) => load({ product_id: p.id })} onNoMatch={(serial) => load({ serial })} placeholder="Model, name, barcode or serial number" />
      {!product && <p className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-line py-8 text-center text-sm text-muted"><PackageMinus className="size-8 text-gold" />{pending ? "Looking…" : "Find the product to see its details and stock."}</p>}
      {product && <>
        <div className="rounded-2xl border border-line">
          <div className="flex items-center gap-3 p-4">
            <ProductArt category={product.category} brand={product.brand} className="size-16 shrink-0 rounded-xl" />
            <div className="min-w-0 flex-1"><p className="text-xs font-semibold text-gold">{product.brand} · {product.category}</p><p className="font-semibold leading-snug">{product.name}</p><p className="truncate text-xs text-muted">{product.model}{product.cost !== null && ` · cost ${pkr(product.cost)}`}</p></div>
            <button type="button" aria-label="Choose another product" onClick={clear} className="self-start rounded-full border border-line p-1.5 hover:border-gold"><X className="size-3.5" /></button>
          </div>
          <dl className="divide-y divide-line border-t border-line text-sm">
            <div className="flex justify-between gap-3 px-4 py-2.5 font-semibold"><dt>In stock</dt><dd className="tabular-nums">{units.length}</dd></div>
            {admin && [...bySupplier.values()].map((s) => <div key={s.id ?? ""} className="flex justify-between gap-3 px-4 py-2.5 text-muted"><dt>From {s.name}</dt><dd className="tabular-nums">{s.qty}</dd></div>)}
          </dl>
        </div>
        {!units.length ? <p className="text-sm text-muted">This product is out of stock, so there is nothing to take out.</p> : <>
          {admin && bySupplier.size > 1 && <Select label="Bought from" value={supplier} onChange={(e) => { setSupplier(e.target.value); setPicked([]); }} options={[["", "Any supplier (oldest first)"], ...[...bySupplier.values()].flatMap((s): [string, string][] => (s.id ? [[s.id, `${s.name} (${s.qty})`]] : []))]} />}
          <div className="grid grid-cols-2 gap-3">
            <Field label="Units to take out" type="number" min="1" max={pool.length} value={picked.length ? picked.length : qty} disabled={picked.length > 0} onChange={(e) => setQty(e.target.value)} />
            <Select label="Move to" value={status} onChange={(e) => setStatus(e.target.value)} options={admin ? statuses : statuses.slice(0, 2)} />
          </div>
          {serials.length > 0 && <div className="space-y-2"><p className="text-sm font-medium">Exact serial numbers <span className="font-normal text-muted">(optional)</span></p>
            <div className="flex max-h-28 flex-wrap gap-1.5 overflow-y-auto">{serials.map((s) => <button key={s} type="button" aria-pressed={picked.includes(s)} onClick={() => setPicked(picked.includes(s) ? picked.filter((x) => x !== s) : [...picked, s])} className={`rounded-lg border px-2.5 py-1 font-mono text-xs ${picked.includes(s) ? "border-gold bg-gold/15 text-gold" : "border-line text-muted hover:border-gold"}`}>{s}</button>)}</div></div>}
          <Field label="Reason" placeholder="For example, broken in transport" value={reason} onChange={(e) => setReason(e.target.value)} />
          <Button type="button" className="w-full" disabled={pending || !!problem} onClick={save}>{pending ? "Saving…" : `Take ${count > 0 ? count : ""} unit${count === 1 ? "" : "s"} out of stock`}</Button>
          {problem && !result?.error && <p className="text-sm text-muted">{problem}</p>}
        </>}
      </>}
      {result?.error && <p role="alert" className="text-sm text-danger">{result.error}</p>}
      {result?.ok && <p role="status" className="text-sm font-semibold text-gold">{result.ok}</p>}
    </div>
  );
}
