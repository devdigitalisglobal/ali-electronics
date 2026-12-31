import Link from "next/link";
import { AlertTriangle, ArrowRight, Boxes, CalendarDays, PackagePlus, ShieldCheck, ShoppingCart, TrendingUp, Truck, Users, Wallet } from "lucide-react";
import { BrandBars, Donut, SalesTrend, palette } from "@/components/charts";
import { ProductArt } from "@/components/product-art";
import { Badge, Card } from "@/components/ui";
import { requireProfile } from "@/lib/supabase/server";
import { day, isoDay, one, pkr } from "@/lib/utils";

type Sale = { id: string; invoice_no: string; sold_at: string; total: number; taxable: number; customers: { name: string } | null;
  sale_payments: { method: string; amount: number }[];
  sale_items: { description: string; qty: number; line_total: number; products: { brands: { name: string } | null } | null; sale_item_costs: unknown }[] };

export default async function Dashboard() {
  const { supabase, profile } = await requireProfile();
  const staff = profile.role !== "salesman";
  const monthStart = isoDay().slice(0, 8) + "01";
  const since = monthStart < isoDay(29) ? monthStart : isoDay(29);
  // RLS limits a salesman to his own sales, deliveries and claims.
  const [sales, products, deliveries, claims, expenses] = await Promise.all([
    supabase.from("sales").select("id, invoice_no, sold_at, total, taxable, customers(name), sale_payments(method, amount), sale_items(description, qty, line_total, products(brands(name)), sale_item_costs(cost))")
      .gte("sold_at", `${since}T00:00:00+05:00`).order("sold_at", { ascending: false }),
    supabase.from("products").select("id, name, model, min_stock, brands(name), categories(name), stock_levels(qty), product_costs(purchase_price)").eq("active", true),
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

  const methods = new Map<string, number>();
  for (const s of rows) for (const p of s.sale_payments) methods.set(p.method, (methods.get(p.method) ?? 0) + Number(p.amount));
  const mix = [...methods].map(([label, v]) => ({ label, sales: v }));
  const mixTotal = mix.reduce((t, m) => t + m.sales, 0) || 1;
  const yesterday = sum(rows.filter((s) => key(s) === isoDay(1)), (s) => Number(s.total));
  const todayTotal = sum(today, (s) => Number(s.total));
  const top = [...best].sort((a, b) => b[1] - a[1]).slice(0, 5);
  const hour = Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Karachi", hour: "2-digit", hour12: false }).format(new Date()));
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";

  type Kpi = [string, string | number, string, typeof Wallet, string, string];
  const cards: Kpi[] = [
    [staff ? "Sales this month" : "My sales this month", pkr(sum(month, (s) => Number(s.total))), `${month.length} invoices`, CalendarDays, "bg-gold/15 text-gold", "/sales"],
    ...(staff ? [
      ["Average bill", pkr(month.length ? sum(month, (s) => Number(s.total)) / month.length : 0), "This month", ShoppingCart, "bg-sky-500/15 text-sky-500", "/sales"],
      ["Gross profit", pkr(gross), "This month, excl. tax", TrendingUp, "bg-emerald-500/15 text-emerald-500", "/reports"],
      ["Net profit", pkr(net), "After expenses", Wallet, "bg-blue-500/15 text-blue-500", "/reports"],
      ["Stock value", pkr(stock.reduce((t, p) => t + p.qty * Number(p.cost), 0)), `${stock.reduce((t, p) => t + p.qty, 0)} units at cost`, Boxes, "bg-violet-500/15 text-violet-500", "/inventory"],
      ["Low stock", low.length, "At or below minimum", AlertTriangle, "bg-rose-500/15 text-rose-500", "/products"],
    ] as Kpi[] : []),
    ["Pending deliveries", deliveries.count ?? 0, "Not yet delivered", Truck, "bg-orange-500/15 text-orange-500", "/deliveries"],
    ["Warranty claims", claims.count ?? 0, "Open", ShieldCheck, "bg-teal-500/15 text-teal-500", "/warranty"],
  ];
  const actions = [["/pos", "New sale", ShoppingCart], ["/customers", "Customers", Users], ...(staff ? [["/products/new", "Add product", PackagePlus] as const] : [])] as const;

  return (
    <div className="space-y-6">
      <section className="rise relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#0b1d3a] via-[#12305c] to-[#0b1d3a] p-6 text-white md:p-8">
        <div className="pointer-events-none absolute -right-16 -top-24 size-72 rounded-full bg-[#d2ae5a]/25 blur-3xl" />
        <div className="relative flex flex-wrap items-end justify-between gap-6">
          <div>
            <p className="text-sm text-white/70">{day(new Date())}</p>
            <h1 className="mt-1 text-2xl font-semibold md:text-3xl">{greeting}, {profile.full_name}</h1>
            <p className="mt-6 text-xs font-semibold uppercase tracking-[0.2em] text-[#d2ae5a]">{staff ? "Sales today" : "My sales today"}</p>
            <p className="mt-1 text-4xl font-bold tabular-nums md:text-5xl">{pkr(todayTotal)}</p>
            <p className="mt-2 text-sm text-white/70">{today.length} invoices · yesterday {pkr(yesterday)}</p>
          </div>
          <div className="flex flex-wrap gap-3">
            {actions.map(([href, label, Icon], i) => (
              <Link key={href} href={href} className={`flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold transition hover:-translate-y-0.5 ${i === 0 ? "bg-[#d2ae5a] text-[#0b1d3a]" : "border border-white/20 bg-white/10 backdrop-blur"}`}>
                <Icon className="size-4" />{label}
              </Link>
            ))}
          </div>
        </div>
      </section>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map(([label, value, hint, Icon, tone, href], i) => (
          <Link key={label} href={href} className="rise" style={{ animationDelay: `${i * 40}ms` }}>
            <Card className="lift h-full p-5">
              <div className="flex items-center justify-between"><span className={`rounded-xl p-2.5 ${tone}`}><Icon className="size-5" /></span><ArrowRight className="size-4 text-muted" /></div>
              <p className="mt-4 text-sm text-muted">{label}</p><p className="mt-1 text-2xl font-semibold tabular-nums">{value}</p><p className="mt-1 text-xs text-muted">{hint}</p>
            </Card>
          </Link>
        ))}
      </div>
      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2"><h2 className="mb-4 font-semibold">Sales, last 30 days</h2><SalesTrend data={trend} /></Card>
        <Card><h2 className="mb-2 font-semibold">How customers paid</h2><Donut data={mix} />
          <ul className="mt-3 space-y-2 text-sm">{mix.map((m, i) => <li key={m.label} className="flex items-center gap-2 capitalize"><span className="size-2.5 rounded-full" style={{ background: palette[i % palette.length] }} />{m.label}<span className="ml-auto text-muted">{Math.round((m.sales / mixTotal) * 100)}%</span></li>)}</ul>
        </Card>
      </div>
      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2"><h2 className="mb-4 font-semibold">Sales by brand</h2><BrandBars data={[...brands].map(([label, v]) => ({ label, sales: v })).sort((a, b) => b.sales - a.sales)} /></Card>
        <Card><h2 className="mb-3 font-semibold">Best sellers</h2>
          <ul className="space-y-4 text-sm">{top.map(([n, q], i) => (
            <li key={n}><div className="flex justify-between gap-3"><span><span className="mr-2 font-semibold text-gold">{i + 1}</span>{n}</span><span className="shrink-0 text-muted">{q} sold</span></div>
              <div className="mt-1.5 h-1.5 rounded-full bg-line"><div className="h-full rounded-full bg-gold" style={{ width: `${(q / top[0][1]) * 100}%` }} /></div></li>
          ))}{!top.length && <li className="text-muted">No sales yet.</li>}</ul>
        </Card>
      </div>
      <div className="grid gap-4 xl:grid-cols-2">
        <Card><h2 className="mb-3 font-semibold">Recent invoices</h2>
          <ul className="divide-y divide-line text-sm">{rows.slice(0, 6).map((s) => (
            <li key={s.id}><Link href={`/sales/${s.id}`} className="flex items-center gap-3 py-3 hover:text-gold">
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-gold/15 font-semibold text-gold">{(one(s.customers)?.name ?? "W").replace("DEMO ", "").charAt(0)}</span>
              <span>{one(s.customers)?.name ?? "Walk-in"}<span className="block text-xs text-muted">{s.invoice_no} · {day(s.sold_at)}</span></span><span className="ml-auto font-semibold tabular-nums">{pkr(Number(s.total))}</span></Link></li>
          ))}{!rows.length && <li className="py-2 text-muted">No sales yet.</li>}</ul>
        </Card>
        <Card><h2 className="mb-3 font-semibold">Running low</h2>
          <ul className="divide-y divide-line text-sm">{low.slice(0, 6).map((p) => (
            <li key={p.id} className="flex items-center gap-3 py-3">
              <ProductArt className="size-10 shrink-0 rounded-lg" category={one(p.categories as unknown as { name: string })?.name ?? ""} brand={one(p.brands as unknown as { name: string })?.name ?? ""} />
              <span>{p.name}<span className="block text-xs text-muted">{p.model}</span></span><span className="ml-auto"><Badge tone="red">{p.qty} left</Badge></span></li>
          ))}{!low.length && <li className="py-2 text-muted">Nothing is running low.</li>}</ul>
        </Card>
      </div>
    </div>
  );
}
