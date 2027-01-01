"use client";
import Link from "next/link";
import { useState } from "react";
import { PackagePlus, ShoppingCart, TrendingDown, TrendingUp, Users } from "lucide-react";
import { BrandBars, Donut, SalesTrend, palette } from "@/components/charts";
import { Card } from "@/components/ui";
import { day, pkr } from "@/lib/utils";

export type PeriodKey = "today" | "yesterday" | "week" | "month" | "half";
type Point = { label: string; sales: number };
export type Period = { from: string; to: string; grain: "hour" | "day" | "month"; total: number; invoices: number; units: number; previous: number; profit: number | null;
  methods: Point[]; brands: Point[]; best: { label: string; qty: number }[]; trend: { at: string; sales: number }[] };

const choices: { key: PeriodKey; button: string; title: string; before: string }[] = [
  { key: "today", button: "Today", title: "Sales today", before: "yesterday" },
  { key: "yesterday", button: "Last day", title: "Sales yesterday", before: "the day before" },
  { key: "week", button: "Last 7 days", title: "Sales, last 7 days", before: "the 7 days before" },
  { key: "month", button: "Last month", title: "Sales, last 30 days", before: "the 30 days before" },
  { key: "half", button: "Last 6 months", title: "Sales, last 6 months", before: "the 6 months before" },
];
// The times are already in Pakistan time, so they are formatted without any shift.
const label = (at: string, grain: Period["grain"]) => new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", ...(grain === "hour" ? { hour: "numeric", hour12: true } : grain === "day" ? { day: "2-digit", month: "short" } : { month: "short", year: "2-digit" }) }).format(new Date(`${at}Z`));

/** All periods arrive with the page, so switching between them is instant. */
export function SalesOverview({ periods, mine, greeting, date, children }: { periods: Record<PeriodKey, Period>; mine: boolean; greeting: string; date: string; children: React.ReactNode }) {
  const [key, setKey] = useState<PeriodKey>("today");
  const p = periods[key], choice = choices.find((c) => c.key === key)!;
  const change = p.previous ? Math.round(((p.total - p.previous) / p.previous) * 100) : null;
  const mixTotal = p.methods.reduce((t, m) => t + m.sales, 0) || 1;
  const actions = [["/pos", "New sale", ShoppingCart], ["/customers", "Customers", Users], ...(mine ? [] : [["/products/new", "Add product", PackagePlus] as const])] as const;
  const none = <p className="grid h-44 place-items-center text-sm text-muted">No sales in this period.</p>;
  return (
    <>
      <section className="rise relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#0b1d3a] via-[#12305c] to-[#0b1d3a] p-6 text-white md:p-8">
        <div className="pointer-events-none absolute -right-16 -top-24 size-72 rounded-full bg-[#d2ae5a]/25 blur-3xl" />
        <div className="relative flex flex-wrap items-start justify-between gap-5">
          <div><p className="text-sm text-white/70">{date}</p><h1 className="mt-1 text-2xl font-semibold md:text-3xl">{greeting}</h1></div>
          <div role="group" aria-label="Sales period" className="flex max-w-full gap-1 overflow-x-auto rounded-2xl border border-white/15 bg-white/10 p-1">
            {choices.map((c) => <button key={c.key} type="button" aria-pressed={key === c.key} onClick={() => setKey(c.key)} className={`whitespace-nowrap rounded-xl px-3.5 py-2 text-sm font-semibold transition ${key === c.key ? "bg-[#d2ae5a] text-[#0b1d3a] shadow" : "text-white/75 hover:bg-white/10 hover:text-white"}`}>{c.button}</button>)}
          </div>
        </div>
        <div className="relative mt-6 flex flex-wrap items-end justify-between gap-6">
          <div key={key} className="rise" aria-live="polite">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#d2ae5a]">{mine ? `My ${choice.title.toLowerCase()}` : choice.title}</p>
            <p className="mt-1 text-4xl font-bold tabular-nums md:text-5xl">{pkr(p.total)}</p>
            <p className="mt-2 flex flex-wrap items-center gap-x-2 text-sm text-white/70">
              <span>{p.from === p.to ? day(p.from) : `${day(p.from)} to ${day(p.to)}`} · {p.invoices} invoice{p.invoices === 1 ? "" : "s"} · {p.units} unit{p.units === 1 ? "" : "s"}{p.profit !== null && ` · gross profit ${pkr(p.profit)}`}</span>
            </p>
            <p className="mt-1 flex items-center gap-1.5 text-sm text-white/70">{change !== null && <span className={`inline-flex items-center gap-1 font-semibold ${change < 0 ? "text-rose-300" : "text-emerald-300"}`}>{change < 0 ? <TrendingDown className="size-4" /> : <TrendingUp className="size-4" />}{Math.abs(change)}%</span>}{change === null ? `No sales ${choice.before}` : `compared with ${pkr(p.previous)} ${choice.before}`}</p>
          </div>
          <div className="flex flex-wrap gap-3">
            {actions.map(([href, text, Icon], i) => (
              <Link key={href} href={href} className={`flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold transition hover:-translate-y-0.5 ${i === 0 ? "bg-[#d2ae5a] text-[#0b1d3a]" : "border border-white/20 bg-white/10 backdrop-blur"}`}><Icon className="size-4" />{text}</Link>
            ))}
          </div>
        </div>
      </section>
      {children}
      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2"><h2 className="mb-4 font-semibold">{choice.title}</h2><SalesTrend data={p.trend.map((t) => ({ label: label(t.at, p.grain), sales: t.sales }))} /></Card>
        <Card><h2 className="font-semibold">How customers paid</h2><p className="mb-2 text-xs text-muted">{choice.button}</p>{p.methods.length ? <><Donut data={p.methods} />
          <ul className="mt-3 space-y-2 text-sm">{p.methods.map((m, i) => <li key={m.label} className="flex items-center gap-2 capitalize"><span className="size-2.5 rounded-full" style={{ background: palette[i % palette.length] }} />{m.label}<span className="ml-auto text-muted">{Math.round((m.sales / mixTotal) * 100)}%</span></li>)}</ul></> : none}
        </Card>
      </div>
      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2"><h2 className="font-semibold">Sales by brand</h2><p className="mb-4 text-xs text-muted">{choice.button}</p>{p.brands.length ? <BrandBars data={p.brands} /> : none}</Card>
        <Card><h2 className="font-semibold">Best sellers</h2><p className="mb-3 text-xs text-muted">{choice.button}</p>
          {p.best.length ? <ul className="space-y-4 text-sm">{p.best.map((b, i) => (
            <li key={b.label}><div className="flex justify-between gap-3"><span><span className="mr-2 font-semibold text-gold">{i + 1}</span>{b.label}</span><span className="shrink-0 text-muted">{b.qty} sold</span></div>
              <div className="mt-1.5 h-1.5 rounded-full bg-line"><div className="h-full rounded-full bg-gold" style={{ width: `${(b.qty / p.best[0].qty) * 100}%` }} /></div></li>
          ))}</ul> : none}
        </Card>
      </div>
    </>
  );
}
