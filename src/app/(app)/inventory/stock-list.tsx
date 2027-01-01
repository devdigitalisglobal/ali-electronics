"use client";
import Link from "next/link";
import { useState } from "react";
import { Search } from "lucide-react";
import { ProductArt } from "@/components/product-art";
import type { StockProduct } from "@/components/stock/picker";
import { Badge, Card, Empty } from "@/components/ui";

const PAGE = 20;
const filters = [
  ["all", "All", () => true],
  ["in", "In stock", (p: StockProduct) => p.qty > 0],
  ["low", "Running low", (p: StockProduct) => p.qty > 0 && p.qty <= p.min],
  ["out", "Out of stock", (p: StockProduct) => p.qty === 0],
] as const;

/** How many of each product are on hand now, with a filter for what has run out. */
export function StockList({ products }: { products: StockProduct[] }) {
  const [filter, setFilter] = useState<(typeof filters)[number][0]>("all");
  const [q, setQ] = useState("");
  const [limit, setLimit] = useState(PAGE);
  const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const found = products.filter(filters.find((f) => f[0] === filter)![2]).filter((p) => words.every((w) => `${p.name} ${p.model} ${p.sku} ${p.barcode ?? ""} ${p.brand} ${p.category}`.toLowerCase().includes(w)));
  return (
    <Card className="overflow-hidden p-0">
      <div className="flex flex-wrap items-center gap-3 border-b border-line p-4">
        <h2 className="font-semibold">Stock now</h2>
        <div role="group" aria-label="Filter stock" className="flex flex-wrap gap-1.5">
          {filters.map(([key, label, test]) => <button key={key} type="button" aria-pressed={filter === key} onClick={() => { setFilter(key); setLimit(PAGE); }} className={`rounded-full border px-3.5 py-1.5 text-sm ${filter === key ? "border-gold bg-gold font-semibold text-[#0b1d3a]" : "border-line text-muted hover:border-gold"}`}>{label} ({products.filter(test).length})</button>)}
        </div>
        <label className="relative w-full sm:ml-auto sm:w-72"><Search className="absolute left-3 top-3 size-4 text-muted" />
          <input aria-label="Search stock" placeholder="Search name or model" value={q} onChange={(e) => { setQ(e.target.value); setLimit(PAGE); }} className="h-10 w-full rounded-full border border-line bg-bg pl-9 pr-4 text-sm outline-none focus:border-gold" /></label>
      </div>
      {!found.length ? <Empty text="No products here." /> : (
        <ul className="grid grid-cols-1 gap-px bg-line lg:grid-cols-2">{found.slice(0, limit).map((p) => (
          <li key={p.id} className="bg-card"><Link href={`/products/${p.id}`} className="flex items-center gap-3 px-4 py-3 text-sm transition hover:bg-gold/10">
            <ProductArt category={p.category} brand={p.brand} className="size-10 shrink-0 rounded-lg" />
            <span className="min-w-0 flex-1"><span className="block font-medium">{p.name}</span><span className="block text-xs text-muted">{p.model}</span></span>
            <span className="hidden sm:block"><Badge tone={p.qty === 0 ? "red" : p.qty <= p.min ? "gold" : "green"}>{p.qty === 0 ? "Out of stock" : p.qty <= p.min ? "Running low" : "In stock"}</Badge></span>
            <span className={`w-8 text-right text-lg font-bold tabular-nums ${p.qty === 0 ? "text-danger" : ""}`}>{p.qty}</span>
          </Link></li>
        ))}</ul>
      )}
      {found.length > limit && <button type="button" onClick={() => setLimit(limit + 100)} className="w-full border-t border-line p-3 text-sm font-semibold text-gold hover:bg-gold/10">Show more ({found.length - limit} left)</button>}
    </Card>
  );
}
