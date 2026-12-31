import { Card } from "@/components/ui";
import { requireProfile } from "@/lib/supabase/server";
import { pkr } from "@/lib/utils";

export default async function Products({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { supabase } = await requireProfile();
  // Only characters that are safe inside a PostgREST filter string.
  const q = ((await searchParams).q ?? "").replace(/[^\p{L}\p{N} _-]/gu, "").slice(0, 60);
  let query = supabase.from("products").select("id, name, model, sku, selling_price, stock_levels(qty)").order("name").limit(200);
  if (q) query = query.or(`name.ilike.%${q}%,model.ilike.%${q}%,sku.ilike.%${q}%,barcode.eq.${q}`);
  const { data, error } = await query;
  if (error) throw error;
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Products</h1>
      <Card className="overflow-x-auto p-0">
        {data.length === 0 ? <p className="p-6 text-sm text-muted">{q ? `No products match “${q}”.` : "No products yet."}</p> : (
          <table className="w-full text-sm">
            <thead className="text-left text-muted"><tr>{["Product", "Model", "SKU", "Price", "In stock"].map((h) => <th key={h} className="px-4 py-3 font-medium">{h}</th>)}</tr></thead>
            <tbody>
              {data.map((p) => {
                const s = p.stock_levels as unknown as { qty: number } | { qty: number }[] | null;
                return (
                  <tr key={p.id} className="border-t border-line">
                    <td className="px-4 py-3">{p.name}</td><td className="px-4 py-3">{p.model}</td><td className="px-4 py-3">{p.sku}</td>
                    <td className="px-4 py-3">{pkr(Number(p.selling_price))}</td><td className="px-4 py-3">{(Array.isArray(s) ? s[0]?.qty : s?.qty) ?? 0}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </Card>
    </div>
  );
}
