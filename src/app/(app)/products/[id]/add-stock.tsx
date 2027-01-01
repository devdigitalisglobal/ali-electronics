"use client";
import { useState, useTransition } from "react";
import { Plus, Trash2 } from "lucide-react";
import type { Result } from "@/components/action-form";
import { LineFields, lineProblem, lineTotal, type StockLine } from "@/components/stock/line";
import { Button, Field, Select } from "@/components/ui";
import { addStock } from "@/lib/actions";
import { pkr } from "@/lib/utils";

type Lot = StockLine & { key: number; supplier_id: string; invoice_no: string };

export function AddStock({ productId, suppliers, cost, qty, today }: { productId: string; suppliers: [string, string][]; cost: number; qty: number; today: string }) {
  const blank = (key: number): Lot => ({ key, supplier_id: "", invoice_no: "", qty: "", unit_cost: cost ? String(cost) : "", warranty: "12", serials: "" });
  const [lots, setLots] = useState([blank(0)]);
  const [date, setDate] = useState(today);
  const [result, setResult] = useState<Result>(null);
  const [pending, start] = useTransition();
  const patch = (key: number, p: Partial<Lot>) => { setResult(null); setLots(lots.map((l) => (l.key === key ? { ...l, ...p } : l))); };
  const adding = lots.reduce((t, l) => t + (Number(l.qty) || 0), 0);
  const problem = lots.map((l, i) => { const p = !l.supplier_id ? "Choose the supplier." : lineProblem(l); return p && (lots.length > 1 ? `Supplier ${i + 1}: ${p}` : p); }).find(Boolean);

  function save() {
    start(async () => {
      const r = await addStock({ product_id: productId, date, lots: lots.map((l) => ({ supplier_id: l.supplier_id, invoice_no: l.invoice_no, qty: l.qty, unit_cost: l.unit_cost, warranty: l.warranty, serials: l.serials })) });
      setResult(r);
      if (r?.ok) setLots([blank(0)]);
    });
  }
  return (
    <div className="space-y-4">
      {lots.map((l, i) => (
        <div key={l.key} className="space-y-3 rounded-2xl border border-line p-4">
          <div className="flex items-center justify-between"><p className="text-sm font-semibold text-gold">Supplier {i + 1}</p>
            {lots.length > 1 && <button type="button" aria-label={`Remove supplier ${i + 1}`} onClick={() => setLots(lots.filter((x) => x.key !== l.key))} className="rounded-lg p-1.5 text-danger hover:bg-line"><Trash2 className="size-4" /></button>}</div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Select label="Bought from" value={l.supplier_id} onChange={(e) => patch(l.key, { supplier_id: e.target.value })} options={[["", "Choose supplier"], ...suppliers]} />
            <Field label="Supplier invoice no." placeholder="Optional" value={l.invoice_no} onChange={(e) => patch(l.key, { invoice_no: e.target.value })} />
          </div>
          <LineFields line={l} onChange={(p) => patch(l.key, p)} />
        </div>
      ))}
      <button type="button" onClick={() => setLots([...lots, blank(Math.max(...lots.map((l) => l.key)) + 1)])} className="flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-dashed border-line text-sm font-semibold text-muted transition hover:border-gold hover:text-gold"><Plus className="size-4" />Add another supplier</button>
      <div className="flex flex-wrap items-end gap-4 rounded-2xl bg-bg p-4">
        <div className="w-44"><Field label="Purchase date" type="date" max={today} value={date} onChange={(e) => setDate(e.target.value)} /></div>
        <p className="mr-auto text-sm text-muted">Stock {qty} → <b className="text-fg">{qty + adding}</b><span className="block text-lg font-bold tabular-nums text-fg">{pkr(lots.reduce((t, l) => t + lineTotal(l), 0))}</span></p>
        <Button type="button" disabled={pending || !!problem} onClick={save}>{pending ? "Saving…" : adding > 0 ? `Add ${adding} unit${adding === 1 ? "" : "s"}` : "Add to stock"}</Button>
      </div>
      {result?.error ? <p role="alert" className="text-sm text-danger">{result.error}</p> : result?.ok ? <p role="status" className="text-sm font-semibold text-gold">{result.ok}</p>
        : adding > 0 && problem && <p className="text-sm text-muted">{problem}</p>}
    </div>
  );
}
