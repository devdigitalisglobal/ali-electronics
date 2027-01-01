import { PageHeader } from "@/components/ui";
import { fetchAll, requireProfile } from "@/lib/supabase/server";
import { one } from "@/lib/utils";
import { Pos, type Item } from "./pos";

export default async function PosPage() {
  const { supabase, profile } = await requireProfile();
  const [products, units] = await Promise.all([
    supabase.from("products").select("id, name, model, sku, barcode, selling_price, min_selling_price, tax_rate, further_tax_rate, tax_inclusive, tax_mode, warranty_parts_months, warranty_compressor_months, warranty_service_months, brands(name), categories(name), stock_levels(qty)").eq("active", true).order("name"),
    fetchAll((from, to) => supabase.from("serial_units").select("product_id, serial").eq("status", "in_stock").not("serial", "is", null).order("created_at").order("id").range(from, to)),
  ]);
  if (products.error) throw products.error;
  const serials = new Map<string, string[]>();
  for (const u of units) serials.set(u.product_id, [...(serials.get(u.product_id) ?? []), u.serial!]);
  const items: Item[] = products.data.map((p) => ({
    ...p, selling_price: Number(p.selling_price), min_selling_price: Number(p.min_selling_price),
    added_tax: p.tax_inclusive || p.tax_mode === "exempt" || p.tax_mode === "third_schedule" ? 0 : Number(p.tax_rate) + Number(p.further_tax_rate),
    brand: one(p.brands as unknown as { name: string })?.name ?? "",
    category: one(p.categories as unknown as { name: string })?.name ?? "",
    qty: one(p.stock_levels as unknown as { qty: number })?.qty ?? 0,
    serials: serials.get(p.id) ?? [],
  }));
  return <div className="space-y-5"><PageHeader title="New sale" sub="Pick a product or scan it, then enter the customer details. Every sale is paid in full." /><Pos items={items} canGoBelowMin={profile.role !== "salesman"} /></div>;
}
