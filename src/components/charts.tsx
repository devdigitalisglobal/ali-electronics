"use client";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { pkr } from "@/lib/utils";

const tip = { contentStyle: { background: "var(--card)", border: "1px solid var(--line)", borderRadius: 10, color: "var(--fg)" }, formatter: (v: unknown) => pkr(Number(v)) };
const axis = { stroke: "var(--muted)", fontSize: 11, tickLine: false, axisLine: false };
const short = (v: number) => (v >= 1e6 ? `${(v / 1e6).toFixed(1)}M` : v >= 1e3 ? `${Math.round(v / 1e3)}k` : String(v));

export function SalesTrend({ data }: { data: { label: string; sales: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height={260}>
      <AreaChart data={data}>
        <defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="var(--gold)" stopOpacity={0.45} /><stop offset="1" stopColor="var(--gold)" stopOpacity={0} /></linearGradient></defs>
        <CartesianGrid stroke="var(--line)" vertical={false} /><XAxis dataKey="label" {...axis} minTickGap={24} /><YAxis {...axis} tickFormatter={short} width={42} />
        <Tooltip {...tip} /><Area type="monotone" dataKey="sales" name="Sales" stroke="var(--gold)" strokeWidth={2.5} fill="url(#g)" />
      </AreaChart>
    </ResponsiveContainer>
  );
}
export function BrandBars({ data }: { data: { label: string; sales: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height={260}>
      <BarChart data={data} layout="vertical">
        <XAxis type="number" hide /><YAxis type="category" dataKey="label" {...axis} width={70} />
        <Tooltip {...tip} cursor={{ fill: "transparent" }} /><Bar dataKey="sales" name="Sales" fill="var(--gold)" radius={[0, 6, 6, 0]} barSize={16} />
      </BarChart>
    </ResponsiveContainer>
  );
}
