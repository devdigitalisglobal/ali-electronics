import { Card } from "@/components/ui";
import { requireProfile } from "@/lib/supabase/server";

export default async function Dashboard() {
  const { supabase, profile } = await requireProfile();
  const { data, error } = await supabase.from("products")
    .select("id, name, model, min_stock, stock_levels(qty)").eq("active", true);
  if (error) throw error;
  const rows = (data ?? []).map((p) => {
    const s = p.stock_levels as unknown as { qty: number } | { qty: number }[] | null;
    return { ...p, qty: (Array.isArray(s) ? s[0]?.qty : s?.qty) ?? 0 };
  });
  const low = rows.filter((p) => p.qty <= p.min_stock);
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Welcome, {profile.full_name}</h1>
      <div className="grid gap-4 sm:grid-cols-3">
        {[["Active products", rows.length], ["Units in stock", rows.reduce((a, p) => a + p.qty, 0)], ["Low stock", low.length]].map(([label, value]) => (
          <Card key={label}><p className="text-sm text-muted">{label}</p><p className="mt-2 text-3xl font-semibold">{value}</p></Card>
        ))}
      </div>
      <Card>
        <h2 className="mb-3 font-semibold">Low stock</h2>
        {low.length === 0 ? <p className="text-sm text-muted">Nothing is running low.</p> : (
          <ul className="divide-y divide-line text-sm">
            {low.map((p) => <li key={p.id} className="flex justify-between py-2"><span>{p.name} ({p.model})</span><span className="text-danger">{p.qty} left</span></li>)}
          </ul>
        )}
      </Card>
    </div>
  );
}
