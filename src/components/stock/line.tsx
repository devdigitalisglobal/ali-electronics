"use client";
import { Barcode } from "lucide-react";
import { Field } from "@/components/ui";

/** Values stay as typed text until the server checks them, so a half-typed number is never rewritten. */
export type StockLine = { qty: string; unit_cost: string; warranty: string; serials: string };
export const serialCount = (s: string) => s.split(/[\n,]+/).filter((x) => x.trim()).length;
export const lineTotal = (l: StockLine) => (Number(l.qty) || 0) * (Number(l.unit_cost) || 0);
export const lineProblem = (l: StockLine) =>
  !Number.isInteger(Number(l.qty)) || Number(l.qty) < 1 ? "Enter how many units." : l.unit_cost === "" ? "Enter the cost per unit."
    : serialCount(l.serials) > Number(l.qty) ? "There are more serial numbers than units." : "";

export function LineFields({ line, onChange }: { line: StockLine; onChange: (patch: Partial<StockLine>) => void }) {
  const n = serialCount(line.serials);
  return (
    <>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Field label="Units" type="number" min="1" max="1000" value={line.qty} onChange={(e) => onChange({ qty: e.target.value })} />
        <Field label="Cost per unit (Rs)" type="number" min="0" step="0.01" value={line.unit_cost} onChange={(e) => onChange({ unit_cost: e.target.value })} />
        <Field label="Warranty (months)" type="number" min="0" value={line.warranty} onChange={(e) => onChange({ warranty: e.target.value })} />
      </div>
      <details className="text-sm">
        <summary className="inline-flex cursor-pointer items-center gap-2 font-medium text-muted hover:text-gold"><Barcode className="size-4" />{n ? `${n} serial number${n === 1 ? "" : "s"}` : "Add serial numbers (optional)"}</summary>
        <textarea aria-label="Serial numbers, one per line" placeholder="One per line. Leave empty if the product has none." rows={3} value={line.serials} onChange={(e) => onChange({ serials: e.target.value })}
          className="mt-2 w-full rounded-xl border border-line bg-card p-3 font-mono text-sm outline-none focus:border-gold" />
      </details>
    </>
  );
}
