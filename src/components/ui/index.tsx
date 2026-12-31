import { Inbox } from "lucide-react";
import { cn } from "@/lib/utils";
import { SearchTable } from "./search-table";

export function Button({ className, ...props }: React.ComponentProps<"button">) {
  return <button className={cn("inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-fg transition hover:opacity-90 focus-visible:outline-2 focus-visible:outline-gold disabled:opacity-50", className)} {...props} />;
}
export function Input({ className, ...props }: React.ComponentProps<"input">) {
  return <input className={cn("h-11 w-full rounded-xl border border-line bg-card px-3 text-sm outline-none transition focus:border-gold", className)} {...props} />;
}
export function Card({ className, ...props }: React.ComponentProps<"div">) {
  return <div className={cn("rounded-2xl border border-line bg-card p-6 shadow-[0_1px_2px_rgb(0_0_0/.06),0_12px_32px_-24px_rgb(0_0_0/.35)]", className)} {...props} />;
}
export function Field({ label, ...props }: { label: string } & React.ComponentProps<"input">) {
  return <label className="block space-y-1.5 text-sm font-medium"><span className="block">{label}</span><Input {...props} /></label>;
}

export function Select({ label, options, ...props }: { label?: string; options: [string, string][] } & React.ComponentProps<"select">) {
  return (
    <label className="block space-y-1.5 text-sm font-medium">{label && <span className="block">{label}</span>}
      <select className="h-11 w-full rounded-xl border border-line bg-card px-3 text-sm outline-none focus:border-gold" {...props}>
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </label>
  );
}
export function PageHeader({ title, sub, icon, children }: { title: string; sub?: string; icon?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="rise relative flex flex-wrap items-center justify-between gap-4 overflow-hidden rounded-3xl bg-gradient-to-br from-[#0b1d3a] via-[#12305c] to-[#0b1d3a] p-6 text-white">
      <div className="pointer-events-none absolute -right-10 -top-20 size-56 rounded-full bg-[#d2ae5a]/25 blur-3xl" />
      <div className="relative flex items-center gap-4">
        {icon && <span className="grid size-14 shrink-0 place-items-center rounded-2xl border border-white/15 bg-white/10 text-[#d2ae5a] [&>svg]:size-7">{icon}</span>}
        <div><h1 className="text-2xl font-semibold tracking-tight md:text-3xl">{title}</h1>{sub && <p className="mt-1 text-sm text-white/70">{sub}</p>}</div>
      </div>
      {children && <div className="no-print relative flex flex-wrap gap-2 [&>a]:bg-[#d2ae5a] [&>a]:text-[#0b1d3a]">{children}</div>}
    </div>
  );
}
const tones = {
  gold: "bg-gold/15 text-gold", red: "bg-rose-500/15 text-rose-600 dark:text-rose-300", green: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  blue: "bg-blue-500/15 text-blue-700 dark:text-blue-300", violet: "bg-violet-500/15 text-violet-700 dark:text-violet-300", muted: "bg-line text-muted",
};
export type Tone = keyof typeof tones;
export function Stats({ items }: { items: { label: string; value: React.ReactNode; icon: React.ReactNode; tone?: Tone; hint?: string }[] }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {items.map((s, i) => (
        <Card key={s.label} className="rise flex items-center gap-3 p-4" style={{ animationDelay: `${i * 40}ms` }}>
          <span className={cn("grid size-12 shrink-0 place-items-center rounded-2xl [&>svg]:size-6", tones[s.tone ?? "gold"])}>{s.icon}</span>
          <div className="min-w-0"><p className="text-xs font-semibold uppercase tracking-wider text-muted">{s.label}</p><p className="mt-1 break-words text-xl font-bold leading-tight tabular-nums">{s.value}</p>{s.hint && <p className="text-xs text-muted">{s.hint}</p>}</div>
        </Card>
      ))}
    </div>
  );
}
export function Section({ title, sub, icon, className, children }: { title: string; sub?: string; icon: React.ReactNode; className?: string; children: React.ReactNode }) {
  return (
    <Card className={cn("overflow-hidden p-0", className)}>
      <div className="flex items-center gap-3 border-b border-line bg-gradient-to-r from-gold/10 to-transparent px-5 py-4">
        <span className="grid size-10 place-items-center rounded-xl bg-gold/15 text-gold [&>svg]:size-5">{icon}</span>
        <div><h2 className="font-semibold">{title}</h2>{sub && <p className="text-xs text-muted">{sub}</p>}</div>
      </div>
      <div className="p-5">{children}</div>
    </Card>
  );
}
export function Person({ name, sub }: { name: string; sub?: React.ReactNode }) {
  return (
    <span className="flex items-center gap-3">
      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-gradient-to-br from-gold/30 to-gold/10 text-sm font-bold text-gold">{name.replace("DEMO ", "").charAt(0)}</span>
      <span><span className="block font-medium">{name}</span>{sub && <span className="block text-xs text-muted">{sub}</span>}</span>
    </span>
  );
}
export function Empty({ text = "Nothing here yet." }: { text?: string }) {
  return <div className="flex flex-col items-center gap-3 p-12 text-sm text-muted"><Inbox className="size-10 text-gold" />{text}</div>;
}
export function Table({ head, children, empty, title }: { head: string[]; children: React.ReactNode; empty?: boolean; title?: string }) {
  return <Card className="overflow-hidden p-0">{empty ? <Empty /> : <SearchTable head={head} title={title}>{children}</SearchTable>}</Card>;
}
export function Badge({ children, tone = "gold" }: { children: React.ReactNode; tone?: Tone }) {
  return <span className={cn("inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize", tones[tone])}>{children}</span>;
}
export const linkButton = "inline-flex h-11 items-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-fg transition hover:opacity-90";
