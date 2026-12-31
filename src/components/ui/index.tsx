import { cn } from "@/lib/utils";

export function Button({ className, ...props }: React.ComponentProps<"button">) {
  return <button className={cn("inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-primary px-5 text-sm font-semibold text-primary-fg transition hover:opacity-90 focus-visible:outline-2 focus-visible:outline-gold disabled:opacity-50", className)} {...props} />;
}
export function Input({ className, ...props }: React.ComponentProps<"input">) {
  return <input className={cn("h-11 w-full rounded-lg border border-line bg-card px-3 text-sm outline-none transition focus:border-gold", className)} {...props} />;
}
export function Card({ className, ...props }: React.ComponentProps<"div">) {
  return <div className={cn("rounded-xl border border-line bg-card p-6 shadow-sm", className)} {...props} />;
}
export function Field({ label, ...props }: { label: string } & React.ComponentProps<"input">) {
  return <label className="block space-y-1.5 text-sm font-medium"><span className="block">{label}</span><Input {...props} /></label>;
}
