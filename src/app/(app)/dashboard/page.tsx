import Link from "next/link";
import { AlertTriangle, ArrowRight, Boxes, CalendarDays, ShieldCheck, ShoppingCart, TrendingUp, Truck, Wallet } from "lucide-react";
import { ProductArt } from "@/components/product-art";
import { Badge, Card } from "@/components/ui";
import { fetchAll, requireProfile } from "@/lib/supabase/server";
import { day, isoDay, one, pkr } from "@/lib/utils";
import { DeliveryReminders } from "./reminders";
import { SalesOverview, type Period, type PeriodKey } from "./overview";

type Sale = { id: string; invoice_no: string; sold_at: string; total: number; customers: { name: string } | null };

export default async function Dashboard() {
  const { supabase, profile } = await requireProfile();
  const staff = profile.role !== "salesman", admin = profile.role === "admin";
  const monthStart = isoDay().slice(0, 8) + "01";
  // A salesman gets only his own sales, deliveries and claims.
  const [overview, recent, products, deliveries, claims, expenses, due] = await Promise.all([
    supabase.rpc("sales_overview"),
    supabase.from("sales").select("id, invoice_no, sold_at, total, customers(name)").order("sold_at", { ascending: false }).limit(6),
    fetchAll((from, to) => supabase.from("products").select("id, name, model, min_stock, brands(name), categories(name), stock_levels(qty), product_costs(purchase_price)").eq("active", true).order("id").range(from, to)),
    supabase.from("deliveries").select("id", { count: "exact", head: true }).in("status", ["pending", "out_for_delivery"]),
    supabase.from("warranty_claims").select("id", { count: "exact", head: true }).not("stage", "in", "(returned,rejected)"),
    supabase.from("expenses").select("amount").gte("spent_on", monthStart),
    supabase.from("deliveries").select("id, due_on, assigned_to, status, address, sales(invoice_no, customers(name))").in("status", ["pending", "out_for_delivery"]).lte("due_on", isoDay(-1)).order("due_on").order("id").limit(100),
  ]);
  for (const r of [overview, recent, deliveries, claims, expenses, due]) if (r.error) throw r.error;
  const rows = (recent.data ?? []) as unknown as Sale[];
  const periods = overview.data as Record<PeriodKey | "calendar", Period>;
  const month = periods.calendar;
  const gross = month.profit ?? 0; // Only the admin gets profit and costs from the database.
  const net = gross - (expenses.data ?? []).reduce((t, e) => t + Number(e.amount), 0);

  const stock = products.map((p) => ({ ...p, qty: one(p.stock_levels as unknown as { qty: number })?.qty ?? 0, cost: one(p.product_costs as unknown as { purchase_price: number })?.purchase_price ?? 0 }));
  const low = stock.filter((p) => p.qty <= p.min_stock);

  const hour = Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Karachi", hour: "2-digit", hour12: false }).format(new Date()));
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";

  type Kpi = [string, string | number, string, typeof Wallet, string, string];
  const cards: Kpi[] = [
    [staff ? "Sales this month" : "My sales this month", pkr(month.total), `${month.invoices} invoices`, CalendarDays, "bg-gold/15 text-gold", "/sales"],
    ...(staff ? [
      ["Average bill", pkr(month.invoices ? month.total / month.invoices : 0), "This month", ShoppingCart, "bg-sky-500/15 text-sky-500", "/sales"],
      ...(admin ? [["Gross profit", pkr(gross), "This month, excl. tax", TrendingUp, "bg-emerald-500/15 text-emerald-500", "/reports"],
      ["Net profit", pkr(net), "After expenses", Wallet, "bg-blue-500/15 text-blue-500", "/reports"],
      ["Stock value", pkr(stock.reduce((t, p) => t + p.qty * Number(p.cost), 0)), `${stock.reduce((t, p) => t + p.qty, 0)} units at cost`, Boxes, "bg-violet-500/15 text-violet-500", "/inventory"]]
        : [["Units in stock", stock.reduce((t, p) => t + p.qty, 0), "All products", Boxes, "bg-violet-500/15 text-violet-500", "/inventory"]]),
      ["Low stock", low.length, "At or below minimum", AlertTriangle, "bg-rose-500/15 text-rose-500", "/products"],
    ] as Kpi[] : []),
    ["Pending deliveries", deliveries.count ?? 0, "Not yet delivered", Truck, "bg-orange-500/15 text-orange-500", "/deliveries"],
    ["Warranty claims", claims.count ?? 0, "Open", ShieldCheck, "bg-teal-500/15 text-teal-500", "/warranty"],
  ];

  return (
    <div className="space-y-6">
      <SalesOverview periods={periods} mine={!staff} date={day(new Date())} greeting={`${greeting}, ${profile.full_name}`}>
      <DeliveryReminders list={(due.data ?? []).map(({ sales, ...d }) => {
        const sale = one(sales as unknown as { invoice_no: string; customers: { name: string } | null });
        return { ...d, invoice_no: sale?.invoice_no ?? "", name: one(sale?.customers)?.name ?? "Walk-in" };
      })} />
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
      </SalesOverview>
      <div className="grid gap-4 xl:grid-cols-2">
        <Card><h2 className="mb-3 font-semibold">Recent invoices</h2>
          <ul className="divide-y divide-line text-sm">{rows.map((s) => (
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
