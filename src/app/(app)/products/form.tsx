import { BadgePercent, Package, ShieldCheck, Wallet } from "lucide-react";
import { ActionForm } from "@/components/action-form";
import { Card, Field, Section, Select } from "@/components/ui";
import { saveProduct } from "@/lib/actions";
import { requireProfile } from "@/lib/supabase/server";
import { one } from "@/lib/utils";

export async function ProductForm({ id }: { id?: string }) {
  const { supabase, profile } = await requireProfile(["admin", "manager"]);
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
  const grid = "grid gap-4 sm:grid-cols-2";
  return (
    <ActionForm action={saveProduct} submit="Save product" className="grid items-start gap-5 xl:grid-cols-2">
      <input type="hidden" name="id" value={id ?? ""} />
      <Section title="Product details" sub="Name, model and codes" icon={<Package />}>
        <div className={grid}>
          <div className="sm:col-span-2"><Field name="name" label="Name" defaultValue={v("name")} required /></div>
          <Select name="brand_id" label="Brand" defaultValue={v("brand_id")} options={brands.data.map((b) => [b.id, b.name])} />
          <Select name="category_id" label="Category" defaultValue={v("category_id")} options={cats.data.map((c) => [c.id, c.name])} />
          <div className="sm:col-span-2"><Field name="model" label="Model" defaultValue={v("model")} required /></div>
          <Field name="sku" label="SKU" defaultValue={v("sku")} required />
          <Field name="barcode" label="Barcode" defaultValue={v("barcode")} />
        </div>
      </Section>
      <Section title="Prices" sub="In rupees, per unit" icon={<Wallet />}>
        <div className={grid}>
          {/* Only the admin. Receiving stock updates the cost, so the field is redrawn when it changes. */}
          {profile.role === "admin" && <Field key={`cost-${cost}`} name="purchase_price" label="Purchase price" type="number" min="0" step="0.01" defaultValue={cost ?? ""} required />}
          <Field name="selling_price" label="Selling price" type="number" min="0" step="0.01" defaultValue={v("selling_price")} required />
          <Field name="min_selling_price" label="Lowest price allowed" type="number" min="0" step="0.01" defaultValue={v("min_selling_price")} required />
          <Field name="printed_retail_price" label="Printed retail price" type="number" min="0" step="0.01" defaultValue={v("printed_retail_price")} placeholder="Only for Third Schedule" />
        </div>
      </Section>
      <Section title="Tax" sub="Used on every bill" icon={<BadgePercent />}>
        <div className={grid}>
          <Select name="tax_mode" label="Tax type" defaultValue={v("tax_mode", "standard")} options={[["standard", "Standard"], ["reduced", "Reduced"], ["exempt", "Exempt"], ["third_schedule", "Third Schedule (retail price)"]]} />
          <Select name="tax_inclusive" label="Price includes tax" defaultValue={v("tax_inclusive", "true")} options={[["true", "Yes"], ["false", "No"]]} />
          {num("tax_rate", "Tax rate %", 18)}{num("further_tax_rate", "Further tax %")}
        </div>
      </Section>
      <Section title="Warranty and stock alert" sub="Warranty is printed on the bill" icon={<ShieldCheck />}>
        <div className={grid}>
          {num("warranty_parts_months", "Parts warranty (months)", 12)}{num("warranty_compressor_months", "Compressor warranty (months)")}
          {num("warranty_service_months", "Service warranty (months)", 12)}{num("min_stock", "Alert when stock falls to", 2)}
        </div>
      </Section>
    </ActionForm>
  );
}
