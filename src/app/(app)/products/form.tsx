import { ActionForm } from "@/components/action-form";
import { Card, Field, Select } from "@/components/ui";
import { saveProduct } from "@/lib/actions";
import { requireProfile } from "@/lib/supabase/server";
import { one } from "@/lib/utils";

export async function ProductForm({ id }: { id?: string }) {
  const { supabase } = await requireProfile(["admin", "manager"]);
  const [brands, cats, product] = await Promise.all([
    supabase.from("brands").select("id, name").order("name"),
    supabase.from("categories").select("id, name").order("name"),
    id ? supabase.from("products").select("*, product_costs(purchase_price)").eq("id", id).single() : null,
  ]);
  const p = product?.data as Record<string, string | number | boolean | null> | undefined;
  const cost = one(product?.data?.product_costs as { purchase_price: number } | undefined)?.purchase_price;
  const v = (k: string, fallback: string | number = "") => String(p?.[k] ?? fallback);
  const num = (name: string, label: string, fallback: string | number = 0) => <Field key={name} name={name} label={label} type="number" min="0" step="0.01" defaultValue={v(name, fallback)} />;
  if (!brands.data?.length || !cats.data?.length) return <Card>Brands and categories come with the demo data. Load it first.</Card>;
  return (
    <Card>
      <ActionForm action={saveProduct} submit="Save product" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <input type="hidden" name="id" value={id ?? ""} />
        <Field name="name" label="Name" defaultValue={v("name")} required />
        <Field name="model" label="Model" defaultValue={v("model")} required />
        <Select name="brand_id" label="Brand" defaultValue={v("brand_id")} options={brands.data.map((b) => [b.id, b.name])} />
        <Select name="category_id" label="Category" defaultValue={v("category_id")} options={cats.data.map((c) => [c.id, c.name])} />
        <Field name="sku" label="SKU" defaultValue={v("sku")} required />
        <Field name="barcode" label="Barcode" defaultValue={v("barcode")} />
        <Field name="purchase_price" label="Purchase price" type="number" min="0" step="0.01" defaultValue={cost ?? ""} required />
        <Field name="selling_price" label="Selling price" type="number" min="0" step="0.01" defaultValue={v("selling_price")} required />
        <Field name="min_selling_price" label="Minimum selling price" type="number" min="0" step="0.01" defaultValue={v("min_selling_price")} required />
        <Select name="tax_mode" label="Tax type" defaultValue={v("tax_mode", "standard")} options={[["standard", "Standard"], ["reduced", "Reduced"], ["exempt", "Exempt"], ["third_schedule", "Third Schedule (retail price)"]]} />
        {num("tax_rate", "Tax rate %", 18)}{num("further_tax_rate", "Further tax %")}
        <Select name="tax_inclusive" label="Price includes tax" defaultValue={v("tax_inclusive", "true")} options={[["true", "Yes"], ["false", "No"]]} />
        <Field name="printed_retail_price" label="Printed retail price" type="number" min="0" step="0.01" defaultValue={v("printed_retail_price")} />
        {num("warranty_parts_months", "Parts warranty (months)", 12)}{num("warranty_compressor_months", "Compressor warranty (months)")}
        {num("warranty_service_months", "Service warranty (months)", 12)}{num("min_stock", "Minimum stock", 2)}
      </ActionForm>
    </Card>
  );
}
