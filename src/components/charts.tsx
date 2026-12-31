"use client";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { pkr } from "@/lib/utils";

const tip = { contentStyle: { background: "var(--card)", border: "1px solid var(--line)", borderRadius: 12, color: "var(--fg)" }, itemStyle: { color: "var(--fg)" }, formatter: (v: unknown) => pkr(Number(v)) };
const axis = { stroke: "var(--muted)", fontSize: 11, tickLine: false, axisLine: false };
const short = (v: number) => (v >= 1e6 ? `${(v / 1e6).toFixed(1)}M` : v >= 1e3 ? `${Math.round(v / 1e3)}k` : String(v));
export const palette = ["#d2ae5a", "#4f8ef7", "#2fbf9b", "#a78bfa", "#f2796b", "#f59e42", "#5ac8e0", "#94a3b8"];
type Point = { label: string; sales: number };

export function SalesTrend({ data }: { data: Point[] }) {
  return (
    <ResponsiveContainer width="100%" height={280}>
      <AreaChart data={data}>
        <defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#d2ae5a" stopOpacity={0.45} /><stop offset="1" stopColor="#d2ae5a" stopOpacity={0} /></linearGradient></defs>
        <CartesianGrid stroke="var(--line)" strokeDasharray="4 4" vertical={false} /><XAxis dataKey="label" {...axis} minTickGap={24} /><YAxis {...axis} tickFormatter={short} width={42} />
        <Tooltip {...tip} /><Area type="monotone" dataKey="sales" name="Sales" stroke="#d2ae5a" strokeWidth={2.5} fill="url(#g)" />
      </AreaChart>
    </ResponsiveContainer>
  );
}
export function BrandBars({ data }: { data: Point[] }) {
  return (
    <ResponsiveContainer width="100%" height={260}>
      <BarChart data={data}>
        <XAxis dataKey="label" {...axis} interval={0} fontSize={10} /><YAxis {...axis} tickFormatter={short} width={42} />
        <Tooltip {...tip} cursor={{ fill: "transparent" }} />
        <Bar dataKey="sales" name="Sales" radius={[8, 8, 0, 0]} barSize={28}>{data.map((d, i) => <Cell key={d.label} fill={palette[i % palette.length]} />)}</Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}
export function Donut({ data }: { data: Point[] }) {
  return (
    <ResponsiveContainer width="100%" height={180}>
      <PieChart>
        <Pie data={data} dataKey="sales" nameKey="label" innerRadius={55} outerRadius={82} paddingAngle={3} stroke="none">{data.map((d, i) => <Cell key={d.label} fill={palette[i % palette.length]} />)}</Pie>
        <Tooltip {...tip} />
      </PieChart>
    </ResponsiveContainer>
  );
}
