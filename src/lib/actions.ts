"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { Result } from "@/components/action-form";
import { requireProfile } from "@/lib/supabase/server";

// Every action re-checks the role; the database enforces it again with RLS.
const text = z.string().trim().min(1).max(300);
const optional = z.string().trim().max(500).transform((v) => v || null);
const money = z.coerce.number().min(0).max(1e9);
const id = z.guid();
const method = z.enum(["cash", "card", "bank", "wallet"]);
const managers = ["admin", "manager"] as const;

function parse<T extends z.ZodType>(schema: T, form: FormData) {
  const r = schema.safeParse(Object.fromEntries(form));
  return r.success ? { data: r.data as z.infer<T> } : { error: `Check the field: ${r.error.issues[0].path.join(".")}` };
}
const done = (path: string, error: { message: string } | null, ok = "Saved."): Result => {
  if (error) return { error: error.message };
  revalidatePath(path);
  return { ok };
};

export async function saveProduct(_: Result, form: FormData): Promise<Result> {
  const { supabase } = await requireProfile([...managers]);
  const p = parse(z.object({
    id: z.union([id, z.literal("")]), brand_id: id, category_id: id, name: text, model: text, sku: text, barcode: optional,
    selling_price: money, min_selling_price: money, purchase_price: money,
    tax_mode: z.enum(["standard", "reduced", "exempt", "third_schedule"]), tax_rate: z.coerce.number().min(0).max(100),
    further_tax_rate: z.coerce.number().min(0).max(100), tax_inclusive: z.enum(["true", "false"]),
    printed_retail_price: z.union([z.literal("").transform(() => null), money]),
    warranty_parts_months: z.coerce.number().int().min(0), warranty_compressor_months: z.coerce.number().int().min(0),
    warranty_service_months: z.coerce.number().int().min(0), min_stock: z.coerce.number().int().min(0),
  }), form);
  if (!p.data) return { error: p.error };
  const { id: pid, purchase_price, tax_inclusive, ...row } = p.data;
  if (row.min_selling_price > row.selling_price) return { error: "Minimum price cannot exceed selling price." };
  const values = { ...row, tax_inclusive: tax_inclusive === "true" };
  const saved = pid
    ? await supabase.from("products").update(values).eq("id", pid).select("id").single()
    : await supabase.from("products").insert(values).select("id").single();
  if (saved.error) return { error: saved.error.message };
  const cost = await supabase.from("product_costs").upsert({ product_id: saved.data.id, purchase_price });
  if (cost.error) return { error: cost.error.message };
  revalidatePath("/products");
  redirect("/products");
}

export async function addCustomer(_: Result, form: FormData) {
  const { supabase } = await requireProfile();
  const p = parse(z.object({ name: text, phone: text, address: optional }), form);
  if (!p.data) return { error: p.error };
  return done("/customers", (await supabase.from("customers").insert(p.data)).error, "Customer added.");
}

export async function addSupplier(_: Result, form: FormData) {
  const { supabase } = await requireProfile([...managers]);
  const p = parse(z.object({ name: text, phone: optional, address: optional, ntn: optional }), form);
  if (!p.data) return { error: p.error };
  return done("/suppliers", (await supabase.from("suppliers").insert(p.data)).error, "Supplier added.");
}

export async function addSupplierPayment(_: Result, form: FormData) {
  const { supabase } = await requireProfile([...managers]);
  const p = parse(z.object({ supplier_id: id, amount: money, method }), form);
  if (!p.data) return { error: p.error };
  return done("/suppliers", (await supabase.from("supplier_payments").insert(p.data)).error, "Payment recorded.");
}

export async function receiveStock(_: Result, form: FormData): Promise<Result> {
  const { supabase } = await requireProfile([...managers]);
  const p = parse(z.object({ supplier_id: id, invoice_no: text, product_id: id, unit_cost: money, warranty: z.coerce.number().int().min(0), serials: z.string().max(5000) }), form);
  if (!p.data) return { error: p.error };
  const serials = p.data.serials.split(/[\n,]+/).map((s) => s.trim()).filter(Boolean);
  if (!serials.length) return { error: "Enter at least one serial number." };
  const { error } = await supabase.rpc("receive_purchase", {
    p_supplier: p.data.supplier_id, p_invoice: p.data.invoice_no, p_date: new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Karachi" }).format(new Date()),
    p_items: [{ product_id: p.data.product_id, qty: serials.length, unit_cost: p.data.unit_cost, supplier_warranty_months: p.data.warranty, serials }],
  });
  return done("/inventory", error, `${serials.length} unit(s) added to stock.`);
}

export async function removeUnit(_: Result, form: FormData) {
  const { supabase } = await requireProfile([...managers]);
  const p = parse(z.object({ serial: text, status: z.enum(["damaged", "display", "returned_to_supplier"]), reason: text }), form);
  if (!p.data) return { error: p.error };
  const { error } = await supabase.rpc("remove_unit", { p_serial: p.data.serial, p_status: p.data.status, p_reason: p.data.reason });
  return done("/inventory", error, "Unit removed from saleable stock.");
}

export async function updateDelivery(form: FormData) {
  const { supabase } = await requireProfile([...managers]);
  const p = parse(z.object({ id, status: z.enum(["pending", "out_for_delivery", "delivered", "installed", "cancelled"]), assigned_to: optional }), form);
  if (!p.data) return;
  const { id: rowId, ...values } = p.data;
  const { error } = await supabase.from("deliveries").update(values).eq("id", rowId);
  if (error) throw error;
  revalidatePath("/deliveries");
}

export async function addClaim(_: Result, form: FormData) {
  const { supabase } = await requireProfile();
  const p = parse(z.object({ serial: text, problem: text }), form);
  if (!p.data) return { error: p.error };
  const { data: item } = await supabase.from("sale_items").select("id").eq("serial", p.data.serial).maybeSingle();
  if (!item) return { error: "No sale you can access has that serial number." };
  return done("/warranty", (await supabase.from("warranty_claims").insert({ sale_item_id: item.id, problem: p.data.problem })).error, "Claim registered.");
}

export async function updateClaim(form: FormData) {
  const { supabase } = await requireProfile([...managers]);
  const p = parse(z.object({ id, stage: z.enum(["received", "sent_to_company", "repaired", "replaced", "rejected", "returned"]), cost: money, notes: optional }), form);
  if (!p.data) return;
  const { id: rowId, ...values } = p.data;
  const { error } = await supabase.from("warranty_claims").update({ ...values, updated_at: new Date().toISOString() }).eq("id", rowId);
  if (error) throw error;
  revalidatePath("/warranty");
}

export async function addExpense(_: Result, form: FormData) {
  const { supabase } = await requireProfile([...managers]);
  const p = parse(z.object({ category: z.enum(["rent", "salaries", "bills", "transport", "other"]), amount: money, method, spent_on: z.iso.date(), note: optional }), form);
  if (!p.data) return { error: p.error };
  return done("/expenses", (await supabase.from("expenses").insert(p.data)).error, "Expense recorded.");
}

export async function saveCashDay(_: Result, form: FormData) {
  const { supabase } = await requireProfile([...managers]);
  const p = parse(z.object({ day: z.iso.date(), opening: money, counted: z.union([z.literal("").transform(() => null), money]), note: optional }), form);
  if (!p.data) return { error: p.error };
  return done("/expenses", (await supabase.from("cash_days").upsert(p.data)).error, "Cash day saved.");
}

export async function saveSettings(_: Result, form: FormData) {
  const { supabase } = await requireProfile(["admin"]);
  const p = parse(z.object({ name: text, address: optional, phone: optional, ntn: optional, strn: optional, warranty_terms: optional }), form);
  if (!p.data) return { error: p.error };
  return done("/settings", (await supabase.from("shop_settings").update(p.data).eq("id", 1)).error);
}

export async function removeDemo(_: Result, form: FormData) {
  const { supabase } = await requireProfile(["admin"]);
  if (form.get("confirm") !== "REMOVE") return { error: "Type REMOVE to confirm." };
  return done("/", (await supabase.rpc("remove_demo_data")).error, "Demo data removed.");
}

const sale = z.object({
  customer: z.object({ name: text, phone: z.string().trim().regex(/^[0-9+ -]{7,20}$/), address: text, email: z.union([z.literal(""), z.email().max(200)]) }),
  items: z.array(z.object({ product_id: id, qty: z.number().int().min(1), unit_price: money, serial: z.string().max(100).nullable() })).min(1).max(50),
  payments: z.array(z.object({ method, amount: money })).min(1).max(4),
  delivery: z.object({ address: text, due_on: z.iso.date(), charge: money }).nullable(),
});

export async function createSale(input: z.input<typeof sale>): Promise<{ error?: string; id?: string }> {
  const { supabase } = await requireProfile();
  const p = sale.safeParse(input);
  if (!p.success) return { error: `Check the ${p.error.issues[0].path.join(" ")} field.` };
  const { data, error } = await supabase.rpc("checkout", { p_customer: p.data.customer, p_items: p.data.items, p_payments: p.data.payments, p_delivery: p.data.delivery });
  if (error) return { error: error.message };
  revalidatePath("/", "layout");
  return { id: data as string };
}
