"use client";
import { useEffect, useRef } from "react";
import { ShoppingCart, ShieldCheck, X } from "lucide-react";
import { ProductArt } from "@/components/product-art";
import { pkr } from "@/lib/utils";
import type { Item } from "./pos";

const months = (m: number) => (m ? `${m} months` : "Not covered");

export function ProductDetails({ item, available, serials, inCart, onAdd, onClose }: { item: Item; available: number; serials: string[]; inCart: number; onAdd: () => void; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => ref.current?.showModal(), []);
  const tax = item.tax_mode === "exempt" ? "Tax exempt" : item.tax_mode === "third_schedule" ? "Included in printed retail price" : `${item.tax_rate}% ${item.added_tax ? "added on top" : "included in price"}`;
  return (
    <dialog ref={ref} aria-label={item.name} onClose={onClose} onClick={(e) => e.target === e.currentTarget && onClose()}
      className="m-auto max-h-[92vh] w-[min(94vw,56rem)] overflow-y-auto rounded-3xl border border-line bg-card p-0 text-fg shadow-2xl backdrop:bg-[#050c18]/70 backdrop:backdrop-blur-sm">
      <div className="rise grid md:grid-cols-[0.9fr_1.1fr]">
        <div className="relative bg-gradient-to-br from-[#0b1d3a] to-[#163563]">
          <ProductArt category={item.category} brand={item.brand} className="h-52 md:h-full md:min-h-[26rem]" />
          <span className="absolute left-4 top-4 rounded-full bg-[#d2ae5a] px-4 py-1 text-xs font-bold text-[#0b1d3a]">{item.brand}</span>
          <span className="absolute bottom-4 left-4 rounded-full bg-white/10 px-4 py-1.5 text-xs font-semibold text-white">{available > 0 ? `${available} available` : "Out of stock"}</span>
        </div>
        <div className="space-y-5 p-6 md:p-8">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-gold">{item.category}</p>
              <h2 className="mt-1 text-2xl font-bold leading-tight">{item.name}</h2>
              <p className="mt-1 text-sm text-muted">Model {item.model}</p>
            </div>
            <button type="button" aria-label="Close" onClick={onClose} className="rounded-full border border-line p-2 hover:border-gold"><X className="size-4" /></button>
          </div>
          <p className="text-4xl font-bold tabular-nums text-gold">{pkr(item.selling_price)}</p>
          <dl className="grid grid-cols-2 gap-2 text-sm">
            {[["SKU", item.sku], ["Barcode", item.barcode || "—"], ["Sales tax", tax], ["Cart", inCart ? `${inCart} added` : "Not added"]].map(([l, v]) => (
              <div key={l} className="rounded-xl bg-bg p-3"><dt className="text-xs text-muted">{l}</dt><dd className="break-words font-semibold">{v}</dd></div>
            ))}
          </dl>
          <div className="rounded-2xl border border-line p-4">
            <p className="flex items-center gap-2 text-sm font-semibold"><ShieldCheck className="size-4 text-gold" />Warranty</p>
            <dl className="mt-3 grid grid-cols-3 gap-2 text-center text-sm">
              {([["Parts", item.warranty_parts_months], ["Compressor", item.warranty_compressor_months], ["Service", item.warranty_service_months]] as const).map(([l, m]) => (
                <div key={l}><dt className="text-xs text-muted">{l}</dt><dd className="font-semibold">{months(m)}</dd></div>
              ))}
            </dl>
          </div>
          {serials.length > 0 && <div><p className="mb-2 text-xs text-muted">Serial numbers available</p><p className="flex max-h-20 flex-wrap gap-1.5 overflow-y-auto">{serials.map((s) => <span key={s} className="rounded-md border border-line px-2 py-0.5 font-mono text-xs">{s}</span>)}</p></div>}
          <button type="button" disabled={available < 1} onClick={() => { onAdd(); onClose(); }} className="flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#e2c478] to-[#b8933f] font-semibold text-[#0b1d3a] transition hover:brightness-110 disabled:opacity-50">
            <ShoppingCart className="size-5" />{available > 0 ? "Add to cart" : "Out of stock"}
          </button>
        </div>
      </div>
    </dialog>
  );
}
