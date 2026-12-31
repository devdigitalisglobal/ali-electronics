import Link from "next/link";
import { AlertTriangle, Banknote, Boxes, CalendarDays, ShieldCheck, TrendingUp, Truck, Wallet } from "lucide-react";
import { BrandBars, SalesTrend } from "@/components/charts";
import { Badge, Card, PageHeader, linkButton } from "@/components/ui";
import { requireProfile } from "@/lib/supabase/server";
import { day, isoDay, one, pkr } from "@/lib/utils";

type Sale = { id: string; invoice_no: string; sold_at: string; total: number; taxable: number; customers: { name: string } | null;
  sale_items: { description: string; qty: number; line_total: number; products: { brands: { name: string } | null } | null; sale_item_costs: unknown }[] };

export default async function Dashboard() {
  const { supabase, profile } = await requireProfile();
  const staff = profile.role !== "salesman";
  const monthStart = isoDay().slice(0, 8) + "01";
  const since = monthStart < isoDay(29) ? monthStart : isoDay(29);
  // RLS limits a salesman to his own sales, deliveries and claims.
  const [sales, products, deliveries, claims, expenses] = await Promise.all([
    supabase.from("sales").select("id, invoice_no, sold_at, total, taxable, customers(name), sale_items(description, qty, line_total, products(brands(name)), sale_item_costs(cost))")
      .gte("sold_at", `${since}T00:00:00+05:00`).order("sold_at", { ascending: false }),
    supabase.from("products").select("id, name, model, min_stock, stock_levels(qty), product_costs(purchase_price)").eq("active", true),
    supabase.from("deliveries").select("id", { count: "exact", head: true }).in("status", ["pending", "out_for_delivery"]),
    supabase.from("warranty_claims").select("id", { count: "exact", head: true }).not("stage", "in", "(returned,rejected)"),
    supabase.from("expenses").select("amount").gte("spent_on", monthStart),
  ]);
  for (const r of [sales, products, deliveries, claims, expenses]) if (r.error) throw r.error;
  const rows = (sales.data ?? []) as unknown as Sale[];
  const key = (s: Sale) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Karachi" }).format(new Date(s.sold_at));
  const sum = (a: Sale[], f: (s: Sale) => number) => a.reduce((t, s) => t + f(s), 0);
  const today = rows.filter((s) => key(s) === isoDay());
  const month = rows.filter((s) => key(s) >= monthStart);
  const gross = sum(month, (s) => Number(s.taxable) - s.sale_items.reduce((t, i) => t + Number((one(i.sale_item_costs as { cost: number }) ?? { cost: 0 }).cost), 0));
  const net = gross - (expenses.data ?? []).reduce((t, e) => t + Number(e.amount), 0);

  const stock = (products.data ?? []).map((p) => ({ ...p, qty: one(p.stock_levels as unknown as { qty: number })?.qty ?? 0, cost: one(p.product_costs as unknown as { purchase_price: number })?.purchase_price ?? 0 }));
  const low = stock.filter((p) => p.qty <= p.min_stock);

  const trend = Array.from({ length: 30 }, (_, i) => isoDay(29 - i)).map((d) => ({ label: d.slice(5), sales: sum(rows.filter((s) => key(s) === d), (s) => Number(s.total)) }));
  const brands = new Map<string, number>(), best = new Map<string, number>();
  for (const s of rows) for (const i of s.sale_items) {
    const b = one(one(i.products)?.brands)?.name ?? "Other";
    brands.set(b, (brands.get(b) ?? 0) + Number(i.line_total));
    best.set(i.description, (best.get(i.description) ?? 0) + i.qty);
  }

  const cards: [string, string | number, string, typeof Banknote][] = [
    [staff ? "Sales today" : "My sales today", pkr(sum(today, (s) => Number(s.total))), `${today.length} invoices`, Banknote],
    [staff ? "Sales this month" : "My sales this month", pkr(sum(month, (s) => Number(s.total))), `${month.length} invoices`, CalendarDays],
    ...(staff ? [
      ["Gross profit (month)", pkr(gross), "Excluding sales tax", TrendingUp],
      ["Net profit (month)", pkr(net), "After expenses", Wallet],
      ["Stock value", pkr(stock.reduce((t, p) => t + p.qty * Number(p.cost), 0)), `${stock.reduce((t, p) => t + p.qty, 0)} units at cost`, Boxes],
      ["Low stock", low.length, "At or below minimum", AlertTriangle],
    ] as [string, string | number, string, typeof Banknote][] : []),
    ["Pending deliveries", deliveries.count ?? 0, "Not yet delivered", Truck],
    ["Open warranty claims", claims.count ?? 0, "In progress", ShieldCheck],
  ];

  return (
    <div className="space-y-6">
      <PageHeader title={`Welcome, ${profile.full_name}`} sub={`Ali Electronics · ${day(new Date())}`}>
        <Link href="/pos" className={linkButton}>New sale</Link>
      </PageHeader>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map(([label, value, hint, Icon]) => (
          <Card key={label} className="relative overflow-hidden p-5">
            <span className="absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-gold to-transparent" />
            <div className="flex items-start justify-between gap-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted">{label}</p>
              <span className="rounded-lg bg-gold/15 p-2 text-gold"><Icon className="size-4" /></span>
            </div>
            <p className="mt-2 text-2xl font-semibold tabular-nums">{value}</p><p className="mt-1 text-xs text-muted">{hint}</p>
          </Card>
        ))}
      </div>
      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2"><h2 className="mb-4 font-semibold">Sales, last 30 days</h2><SalesTrend data={trend} /></Card>
        <Card><h2 className="mb-4 font-semibold">By brand</h2><BrandBars data={[...brands].map(([label, v]) => ({ label, sales: v })).sort((a, b) => b.sales - a.sales)} /></Card>
      </div>
      <div className="grid gap-4 xl:grid-cols-3">
        <Card><h2 className="mb-3 font-semibold">Recent invoices</h2>
          <ul className="divide-y divide-line text-sm">{rows.slice(0, 6).map((s) => (
            <li key={s.id} className="flex justify-between gap-3 py-2.5"><Link href={`/sales/${s.id}`} className="hover:text-gold">{s.invoice_no}<span className="block text-xs text-muted">{one(s.customers)?.name ?? "Walk-in"} · {day(s.sold_at)}</span></Link><span className="tabular-nums">{pkr(Number(s.total))}</span></li>
          ))}{!rows.length && <li className="py-2 text-muted">No sales yet.</li>}</ul>
        </Card>
        <Card><h2 className="mb-3 font-semibold">Best sellers</h2>
          <ul className="divide-y divide-line text-sm">{[...best].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([n, q]) => <li key={n} className="flex justify-between gap-3 py-2.5"><span>{n}</span><Badge>{q} sold</Badge></li>)}
            {!best.size && <li className="py-2 text-muted">No sales yet.</li>}</ul>
        </Card>
        <Card><h2 className="mb-3 font-semibold">Low stock</h2>
          <ul className="divide-y divide-line text-sm">{low.slice(0, 6).map((p) => <li key={p.id} className="flex justify-between gap-3 py-2.5"><span>{p.name}<span className="block text-xs text-muted">{p.model}</span></span><Badge tone="red">{p.qty} left</Badge></li>)}
            {!low.length && <li className="py-2 text-muted">Nothing is running low.</li>}</ul>
        </Card>
      </div>
    </div>
  );
}
