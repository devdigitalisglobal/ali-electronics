import { notFound } from "next/navigation";
import { Boxes, History, PackagePlus, Tag, TrendingUp, Wallet } from "lucide-react";
import { ProductArt } from "@/components/product-art";
import { Badge, Empty, PageHeader, Section, Stats } from "@/components/ui";
import { requireProfile } from "@/lib/supabase/server";
import { day, isoDay, one, pkr } from "@/lib/utils";
import { ProductForm } from "../form";
import { AddStock } from "./add-stock";

type Bought = { id: string; qty: number; unit_cost: number; purchases: { invoice_no: string; purchased_on: string; suppliers: { name: string } }; serial_units: { status: string }[] };
export default async function EditProduct({ params }: { params: Promise<{ id: string }> }) {
  const { supabase } = await requireProfile(["admin", "manager"]);
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [product, suppliers, items] = await Promise.all([
    supabase.from("products").select("name, model, sku, selling_price, min_stock, brands(name), categories(name), stock_levels(qty), product_costs(purchase_price)").eq("id", id).maybeSingle(),
    supabase.from("suppliers").select("id, name").order("name"),
    supabase.from("purchase_items").select("id, qty, unit_cost, purchases(invoice_no, purchased_on, suppliers(name)), serial_units(status)").eq("product_id", id),
  ]);
  for (const r of [product, suppliers, items]) if (r.error) throw r.error;
  const p = product.data;
  if (!p) notFound();
  const brand = one(p.brands as unknown as { name: string })?.name ?? "", category = one(p.categories as unknown as { name: string })?.name ?? "";
  const qty = one(p.stock_levels as unknown as { qty: number })?.qty ?? 0, cost = Number(one(p.product_costs as unknown as { purchase_price: number })?.purchase_price ?? 0), price = Number(p.selling_price);
  const lots = (items.data as unknown as Bought[]).map((i) => {
    const b = one(i.purchases), has = (...s: string[]) => i.serial_units.filter((u) => s.includes(u.status)).length;
    return { id: i.id, supplier: one(b?.suppliers)?.name ?? "", invoice: b?.invoice_no, on: b?.purchased_on ?? "", cost: Number(i.unit_cost), bought: i.qty, left: has("in_stock"), sold: has("sold"), out: has("damaged", "display", "returned_to_supplier") };
  }).sort((a, b) => b.on.localeCompare(a.on));
  return (
    <div className="space-y-5">
      <PageHeader icon={<ProductArt category={category} brand={brand} className="size-full rounded-2xl" />} title={p.name} sub={`${brand} · ${category} · Model ${p.model} · ${p.sku}`} />
      <Stats items={[
        { label: "In stock", value: qty, icon: <Boxes />, tone: qty <= p.min_stock ? "red" : "gold", hint: `Alert at ${p.min_stock} or below` },
        { label: "Purchase price", value: pkr(cost), icon: <Wallet />, tone: "blue", hint: "Latest cost per unit" },
        { label: "Selling price", value: pkr(price), icon: <Tag />, tone: "violet" },
        { label: "Margin per unit", value: pkr(price - cost), icon: <TrendingUp />, tone: price > cost ? "green" : "red", hint: "Selling minus purchase price" },
      ]} />
      <div className="grid items-start gap-5 xl:grid-cols-2">
        <Section title="Add quantity" sub="Split it between suppliers if you bought from more than one" icon={<PackagePlus />}>
          <AddStock productId={id} suppliers={(suppliers.data ?? []).map((s) => [s.id, s.name])} cost={cost} qty={qty} today={isoDay()} />
        </Section>
        <Section title="Where this stock came from" sub="Every purchase of this product" icon={<History />}>
          {!lots.length ? <Empty text="No purchases recorded yet." /> : (
            <ul className="max-h-[32rem] divide-y divide-line overflow-y-auto">{lots.map((l) => (
              <li key={l.id} className="py-4 first:pt-0 last:pb-0">
                <div className="flex items-start justify-between gap-3">
                  <div><p className="font-semibold">{l.supplier}</p><p className="text-xs text-muted">{l.on && day(l.on)} · Invoice {l.invoice}</p></div>
                  <p className="text-right font-semibold tabular-nums">{pkr(l.cost)}<span className="block text-xs font-normal text-muted">per unit</span></p>
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5"><Badge tone="muted">{l.bought} bought</Badge><Badge tone={l.left ? "green" : "muted"}>{l.left} in stock</Badge>{l.sold > 0 && <Badge tone="blue">{l.sold} sold</Badge>}{l.out > 0 && <Badge tone="red">{l.out} taken out</Badge>}</div>
              </li>
            ))}</ul>
          )}
        </Section>
      </div>
      <ProductForm id={id} />
    </div>
  );
}
