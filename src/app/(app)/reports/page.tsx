import Link from "next/link";
import { BadgePercent, BarChart3, Calculator, Download, Landmark, Receipt, ReceiptText, ShoppingCart, TrendingUp, Wallet } from "lucide-react";
import { SalesTrend } from "@/components/charts";
import { Badge, Button, Card, Field, PageHeader, Stats, Table } from "@/components/ui";
import { day, isoDay, pkr } from "@/lib/utils";
import { report } from "./data";

export default async function Reports({ searchParams }: { searchParams: Promise<{ from?: string; to?: string }> }) {
  const p = await searchParams;
  const { from, to, admin, rows, totals } = await report(p.from, p.to);
  const days = new Map<string, number>();
  for (const r of rows) days.set(r.date, (days.get(r.date) ?? 0) + r.total);
  const trend = [...days].map(([d, sales]) => ({ label: day(d).slice(0, 6), sales }));
  const today = isoDay();
  const ranges = [["Today", today], ["Last 7 days", isoDay(6)], ["Last 30 days", isoDay(29)], ["This month", today.slice(0, 8) + "01"], ["This year", today.slice(0, 5) + "01-01"]];
  return (
    <div className="space-y-5">
      <PageHeader title={admin ? "Sales, profit and tax report" : "Sales and tax report"} sub={`${day(from)} to ${day(to)}`} icon={<BarChart3 />}>
        <a className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#d2ae5a] px-5 text-sm font-semibold text-[#0b1d3a]" href={`/reports/export?from=${from}&to=${to}`}><Download className="size-4" />Export for Excel</a>
      </PageHeader>
      <Card className="no-print space-y-4 p-5">
        <div className="flex flex-wrap gap-2">{ranges.map(([l, f]) => <Link key={l} href={`/reports?from=${f}&to=${today}`} className={`rounded-full border px-4 py-1.5 text-sm ${from === f && to === today ? "border-gold bg-gold font-semibold text-[#0b1d3a]" : "border-line text-muted hover:border-gold"}`}>{l}</Link>)}</div>
        <form className="flex flex-wrap items-end gap-3"><Field label="From" type="date" name="from" defaultValue={from} key={from} /><Field label="To" type="date" name="to" defaultValue={to} key={to} /><Button>Apply</Button></form>
      </Card>
      <Stats items={[
        { label: "Sales", value: pkr(totals.total), icon: <ShoppingCart /> },
        ...(admin ? [{ label: "Gross profit", value: pkr(totals.gross), icon: <TrendingUp />, tone: "green" as const }] : []),
        { label: "Expenses", value: pkr(totals.expenses), icon: <Receipt />, tone: "red" },
        ...(admin ? [{ label: "Net profit", value: pkr(totals.net), icon: <Wallet />, tone: "blue" as const }] : []),
        { label: "Sales tax", value: pkr(totals.tax), icon: <Landmark />, tone: "violet" },
        { label: "Discounts", value: pkr(totals.discount), icon: <BadgePercent /> },
        { label: "Invoices", value: rows.length, icon: <ReceiptText />, tone: "blue" },
        { label: "Average bill", value: pkr(rows.length ? totals.total / rows.length : 0), icon: <Calculator />, tone: "green" },
      ]} />
      {trend.length > 1 && <Card><h2 className="mb-4 font-semibold">Daily sales</h2><SalesTrend data={trend} /></Card>}
      <Table title="Invoices in this period" head={["Invoice", "Date", "Customer", "Excl. tax", "Tax", "Total", ...(admin ? ["Profit"] : [])]} empty={!rows.length}>
        {rows.map((r) => <tr key={r.invoice}><td className="font-semibold text-gold">{r.invoice}</td><td>{day(r.date)}</td><td>{r.customer}</td><td className="tabular-nums">{pkr(r.taxable)}</td><td className="tabular-nums">{pkr(r.tax)}</td><td className="font-bold tabular-nums">{pkr(r.total)}</td>{admin && <td><Badge tone={r.profit < 0 ? "red" : "green"}>{pkr(r.profit)}</Badge></td>}</tr>)}
      </Table>
    </div>
  );
}
