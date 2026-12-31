import { Package } from "lucide-react";
import Link from "next/link";
import { ProductArt } from "@/components/product-art";
import { Badge, Card, PageHeader, linkButton } from "@/components/ui";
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
      <PageHeader icon={<Package />} title="Products" sub={`${data.length} shown`}>{staff && <Link href="/products/new" className={linkButton}>Add product</Link>}</PageHeader>
      <div className="flex flex-wrap gap-2">
        <Link href="/products" className={chip(!brand)}>All brands</Link>
        {brands.data?.map((b) => <Link key={b.id} href={`/products?brand=${b.id}`} className={chip(brand === b.id)}>{b.name}</Link>)}
      </div>
      {!data.length && <Card className="text-center text-sm text-muted">No products found.</Card>}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
        {data.map((p) => {
          const qty = one(p.stock_levels as unknown as { qty: number })?.qty ?? 0;
          const b = one(p.brands as unknown as { name: string })?.name ?? "", c = one(p.categories as unknown as { name: string })?.name ?? "";
          return (
            <Card key={p.id} className="lift flex flex-col overflow-hidden p-0">
              <div className="relative">
                <ProductArt category={c} brand={b} className="h-40" />
                <span className="absolute left-3 top-3 rounded-full bg-card/90 px-3 py-1 text-xs font-semibold">{b}</span>
                <span className="absolute right-3 top-3"><Badge tone={qty === 0 || qty <= p.min_stock ? "red" : "gold"}>{qty === 0 ? "Out of stock" : `${qty} in stock`}</Badge></span>
              </div>
              <div className="flex flex-1 flex-col p-4">
                <p className="text-xs uppercase tracking-wider text-muted">{c}{p.is_demo && " · Demo"}</p>
                <h2 className="mt-1 font-semibold leading-snug">{p.name}</h2>
                <p className="mt-1 text-xs text-muted">{p.model} · {p.sku}</p>
                <div className="mt-auto flex items-end justify-between pt-4">
                  <p className="text-xl font-bold tabular-nums text-gold">{pkr(Number(p.selling_price))}</p>
                  {staff && <Link href={`/products/${p.id}`} className="rounded-lg border border-line px-3 py-1.5 text-sm font-medium hover:border-gold">Edit</Link>}
                </div>
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
