import { cn } from "@/lib/utils";

export function Button({ className, ...props }: React.ComponentProps<"button">) {
  return <button className={cn("inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-primary px-5 text-sm font-semibold text-primary-fg transition hover:opacity-90 focus-visible:outline-2 focus-visible:outline-gold disabled:opacity-50", className)} {...props} />;
}
export function Input({ className, ...props }: React.ComponentProps<"input">) {
  return <input className={cn("h-11 w-full rounded-lg border border-line bg-card px-3 text-sm outline-none transition focus:border-gold", className)} {...props} />;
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
      <select className="h-11 w-full rounded-lg border border-line bg-card px-3 text-sm outline-none focus:border-gold" {...props}>
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </label>
  );
}
export function PageHeader({ title, sub, children }: { title: string; sub?: string; children?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div><h1 className="text-2xl font-semibold tracking-tight">{title}</h1>{sub && <p className="mt-1 text-sm text-muted">{sub}</p>}<div className="mt-3 h-0.5 w-10 rounded bg-gold" /></div>
      <div className="no-print flex gap-2">{children}</div>
    </div>
  );
}
export function Table({ head, children, empty }: { head: string[]; children: React.ReactNode; empty?: boolean }) {
  return (
    <Card className="overflow-x-auto p-0">
      {empty ? <p className="p-10 text-center text-sm text-muted">Nothing here yet.</p> : (
        <table className="tbl"><thead><tr>{head.map((h) => <th key={h}>{h}</th>)}</tr></thead><tbody>{children}</tbody></table>
      )}
    </Card>
  );
}
export function Badge({ children, tone = "gold" }: { children: React.ReactNode; tone?: "gold" | "red" | "muted" }) {
  const tones = { gold: "bg-gold/15 text-gold", red: "bg-danger/15 text-danger", muted: "bg-line text-muted" };
  return <span className={cn("inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize", tones[tone])}>{children}</span>;
}
export const linkButton = "inline-flex h-11 items-center gap-2 rounded-lg bg-primary px-5 text-sm font-semibold text-primary-fg transition hover:opacity-90";
