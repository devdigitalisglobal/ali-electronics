"use client";
import { useState } from "react";
import { Check, Search } from "lucide-react";
import { ProductArt } from "@/components/product-art";
import { Badge, Input } from "@/components/ui";

export type StockProduct = { id: string; name: string; model: string; sku: string; barcode: string | null; brand: string; category: string; qty: number; min: number; /** Only the admin gets this. */ cost: number | null };

/** Searchable product list. Typing a model, name, SKU or barcode narrows it; Enter takes the first match. */
export function ProductPicker({ products, selected, onPick, onNoMatch, placeholder }: {
  products: StockProduct[]; selected: string[]; onPick: (p: StockProduct) => void; onNoMatch?: (term: string) => void; placeholder: string;
}) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const all = products.filter((p) => words.every((w) => `${p.name} ${p.model} ${p.sku} ${p.barcode ?? ""} ${p.brand} ${p.category}`.toLowerCase().includes(w)));
  const exact = (p: StockProduct) => [p.model, p.sku, p.barcode].some((v) => v?.toLowerCase() === q.trim().toLowerCase());
  const shown = [...all].sort((a, b) => Number(exact(b)) - Number(exact(a))).slice(0, 40);
  return (
    <div className="relative" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}>
      <Search className="pointer-events-none absolute left-3.5 top-3.5 size-4 text-muted" />
      <Input value={q} placeholder={placeholder} aria-label={placeholder} autoComplete="off" className="pl-10"
        onFocus={() => setOpen(true)} onChange={(e) => { setQ(e.target.value); setOpen(true); }}
        onKeyDown={(e) => {
          if (e.key === "Escape") setOpen(false);
          if (e.key !== "Enter") return;
          e.preventDefault();
          if (!words.length) return;
          if (shown[0]) { onPick(shown[0]); setQ(""); setOpen(false); }
          else onNoMatch?.(q.trim());
        }} />
      {open && (
        <div className="absolute inset-x-0 top-full z-20 mt-2 max-h-80 overflow-y-auto rounded-2xl border border-line bg-card p-1.5 shadow-2xl">
          {shown.map((p) => {
            const on = selected.includes(p.id);
            return (
              <button key={p.id} type="button" aria-pressed={on} onClick={() => onPick(p)} className={`flex w-full items-center gap-3 rounded-xl p-2 text-left text-sm transition hover:bg-gold/10 ${on ? "bg-gold/10" : ""}`}>
                <span className={`grid size-5 shrink-0 place-items-center rounded-md border ${on ? "border-gold bg-gold text-[#0b1d3a]" : "border-line"}`}>{on && <Check className="size-3.5" />}</span>
                <ProductArt category={p.category} brand={p.brand} className="size-10 shrink-0 rounded-lg" />
                <span className="min-w-0 flex-1"><span className="block truncate font-medium">{p.name}</span><span className="block truncate text-xs text-muted">{p.model}</span></span>
                <Badge tone={p.qty <= p.min ? "red" : "muted"}>{p.qty} in stock</Badge>
              </button>
            );
          })}
          {all.length > shown.length && <p className="p-2 text-center text-xs text-muted">{all.length - shown.length} more. Keep typing to narrow the list.</p>}
          {!shown.length && (onNoMatch && words.length
            ? <button type="button" onClick={() => onNoMatch(q.trim())} className="w-full rounded-xl p-3 text-sm font-semibold text-gold hover:bg-gold/10">Look for serial number “{q.trim()}”</button>
            : <p className="p-4 text-center text-sm text-muted">No product matches.</p>)}
        </div>
      )}
    </div>
  );
}
