import Link from "next/link";
import { Badge, PageHeader, Table, linkButton } from "@/components/ui";
import { requireProfile } from "@/lib/supabase/server";
import { one, pkr } from "@/lib/utils";

export default async function Products({ searchParams }: { searchParams: Promise<{ q?: string; brand?: string }> }) {
  const { supabase, profile } = await requireProfile();
  const staff = profile.role !== "salesman";
  const params = await searchParams;
  // Only characters that are safe inside a PostgREST filter string.
  const q = (params.q ?? "").replace(/[^\p{L}\p{N} _-]/gu, "").slice(0, 60);
  const brand = /^[0-9a-f-]{36}$/i.test(params.brand ?? "") ? params.brand : undefined;
  let query = supabase.from("products").select("id, name, model, sku, selling_price, min_stock, is_demo, brands(name), categories(name), stock_levels(qty)").order("name").limit(500);
  if (q) query = query.or(`name.ilike.%${q}%,model.ilike.%${q}%,sku.ilike.%${q}%,barcode.eq.${q}`);
  if (brand) query = query.eq("brand_id", brand);
  const [{ data, error }, brands] = await Promise.all([query, supabase.from("brands").select("id, name").order("name")]);
  if (error) throw error;
  const chip = (active: boolean) => `rounded-full border px-4 py-1.5 text-sm ${active ? "border-gold bg-gold/15 text-gold" : "border-line text-muted hover:border-gold"}`;
  return (
    <div className="space-y-5">
      <PageHeader title="Products" sub={`${data.length} shown`}>{staff && <Link href="/products/new" className={linkButton}>Add product</Link>}</PageHeader>
      <div className="flex flex-wrap gap-2">
        <Link href="/products" className={chip(!brand)}>All brands</Link>
        {brands.data?.map((b) => <Link key={b.id} href={`/products?brand=${b.id}`} className={chip(brand === b.id)}>{b.name}</Link>)}
      </div>
      <Table head={["Product", "Category", "SKU", "Price", "Stock", ""]} empty={!data.length}>
        {data.map((p) => {
          const qty = one(p.stock_levels as unknown as { qty: number })?.qty ?? 0;
          return (
            <tr key={p.id}>
              <td><p className="font-medium">{p.name}</p><p className="text-xs text-muted">{one(p.brands as unknown as { name: string })?.name} · {p.model}{p.is_demo && " · DEMO"}</p></td>
              <td>{one(p.categories as unknown as { name: string })?.name}</td><td className="text-muted">{p.sku}</td>
              <td className="tabular-nums">{pkr(Number(p.selling_price))}</td>
              <td><Badge tone={qty <= p.min_stock ? "red" : "muted"}>{qty}</Badge></td>
              <td>{staff && <Link href={`/products/${p.id}`} className="text-gold">Edit</Link>}</td>
            </tr>
          );
        })}
      </Table>
    </div>
  );
}
