"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { Result } from "@/components/action-form";
import { fetchAll, requireProfile } from "@/lib/supabase/server";
import { one } from "@/lib/utils";

// Every action re-checks the role; the database enforces it again with RLS.
const text = z.string().trim().min(1).max(300);
const optional = z.string().trim().max(500).transform((v) => v || null);
const money = z.coerce.number().min(0).max(1e9);
const id = z.guid();
const method = z.enum(["cash", "card", "bank", "wallet"]);
const managers = ["admin", "manager"] as const;
// Suppliers, purchases and costs.
const adminOnly = ["admin"] as const;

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
  const { supabase, profile } = await requireProfile([...managers]);
  const p = parse(z.object({
    id: z.union([id, z.literal("")]), brand_id: id, category_id: id, name: text, model: text, sku: text, barcode: optional,
    selling_price: money, min_selling_price: money, purchase_price: profile.role === "admin" ? money : z.undefined().optional(),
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
  if (purchase_price !== undefined) {
    const cost = await supabase.from("product_costs").upsert({ product_id: saved.data.id, purchase_price });
    if (cost.error) return { error: cost.error.message };
  }
  revalidatePath("/products");
  // A new product opens its own page, where its first stock can be added.
  redirect(pid ? "/products" : `/products/${saved.data.id}`);
}

export async function addCustomer(_: Result, form: FormData) {
  const { supabase } = await requireProfile();
  const p = parse(z.object({ name: text, phone: text, address: optional }), form);
  if (!p.data) return { error: p.error };
  return done("/customers", (await supabase.from("customers").insert(p.data)).error, "Customer added.");
}

export async function addSupplier(_: Result, form: FormData) {
  const { supabase } = await requireProfile([...adminOnly]);
  const p = parse(z.object({ name: text, phone: optional, address: optional, ntn: optional }), form);
  if (!p.data) return { error: p.error };
  return done("/suppliers", (await supabase.from("suppliers").insert(p.data)).error, "Supplier added.");
}

export async function addSupplierPayment(_: Result, form: FormData): Promise<Result> {
  const { supabase } = await requireProfile([...adminOnly]);
  const p = parse(z.object({ supplier_id: id, amount: money.refine((v) => v > 0), method }), form);
  if (!p.data) return { error: p.error };
  // The database refuses anything above the balance owed and says how much is extra.
  return done("/suppliers", (await supabase.from("supplier_payments").insert(p.data)).error, "Payment recorded.");
}

const units = z.coerce.number().int().min(1).max(1000);
const stockLine = { qty: units, unit_cost: money, warranty: z.coerce.number().int().min(0).max(240), serials: z.string().max(20000) };
const serialList = (v: string) => v.split(/[\n,]+/).map((s) => s.trim()).filter(Boolean);
const labels: Record<string, string> = { qty: "units", unit_cost: "cost per unit", warranty: "warranty months", serials: "serial numbers", supplier_id: "supplier", product_id: "product", reason: "reason", date: "date" };
const firstIssue = (e: z.ZodError) => {
  const path = e.issues[0].path, row = path.find((x) => typeof x === "number");
  const field = String(path.at(-1));
  return `Check the ${labels[field] ?? field}${typeof row === "number" ? ` in row ${row + 1}` : ""}.`;
};
const toItem = ({ qty, unit_cost, warranty, serials }: { qty: number; unit_cost: number; warranty: number; serials: string }) =>
  ({ qty, unit_cost, supplier_warranty_months: warranty, serials: serialList(serials) });
const stockChanged = (error: { message: string } | null, ok: string): Result => {
  if (error) return { error: error.message };
  revalidatePath("/", "layout");
  return { ok };
};
const plural = (n: number) => `${n} unit${n === 1 ? "" : "s"}`;

/** One supplier bill with several products. */
const purchase = z.object({ supplier_id: id, invoice_no: z.string().trim().max(100), date: z.iso.date(), lines: z.array(z.object({ product_id: id, ...stockLine })).min(1).max(100) });
export async function receiveStock(input: z.input<typeof purchase>): Promise<Result> {
  const { supabase } = await requireProfile([...adminOnly]);
  const p = purchase.safeParse(input);
  if (!p.success) return { error: firstIssue(p.error) };
  const { supplier_id, invoice_no, date, lines } = p.data;
  const { error } = await supabase.rpc("receive_purchase", {
    p_supplier: supplier_id, p_invoice: invoice_no, p_date: date, p_items: lines.map((l) => ({ product_id: l.product_id, ...toItem(l) })),
  });
  return stockChanged(error, `${plural(lines.reduce((t, l) => t + l.qty, 0))} of ${lines.length} product${lines.length === 1 ? "" : "s"} added to stock.`);
}

/** One product bought from one or more suppliers. */
const lots = z.object({ product_id: id, date: z.iso.date(), lots: z.array(z.object({ supplier_id: id, invoice_no: z.string().trim().max(100), ...stockLine })).min(1).max(20) });
export async function addStock(input: z.input<typeof lots>): Promise<Result> {
  const { supabase } = await requireProfile([...adminOnly]);
  const p = lots.safeParse(input);
  if (!p.success) return { error: firstIssue(p.error) };
  const { error } = await supabase.rpc("add_stock", {
    p_product: p.data.product_id, p_date: p.data.date, p_lots: p.data.lots.map((l) => ({ supplier_id: l.supplier_id, invoice_no: l.invoice_no, ...toItem(l) })),
  });
  return stockChanged(error, `${plural(p.data.lots.reduce((t, l) => t + l.qty, 0))} added to stock.`);
}

const takeOut = z.object({ product_id: id, qty: units, status: z.enum(["damaged", "display", "returned_to_supplier"]), reason: text, supplier_id: id.nullable(), serials: z.array(z.string().max(100)).max(1000) });
export async function removeUnits(input: z.input<typeof takeOut>): Promise<Result> {
  const { supabase } = await requireProfile([...managers]);
  const p = takeOut.safeParse(input);
  if (!p.success) return { error: firstIssue(p.error) };
  const d = p.data;
  const { error } = await supabase.rpc("remove_units", { p_product: d.product_id, p_qty: d.qty, p_status: d.status, p_reason: d.reason, p_supplier: d.supplier_id, p_serials: d.serials.length ? d.serials : null });
  return stockChanged(error, `${plural(d.qty)} taken out of stock.`);
}

export type StockUnit = { serial: string | null; supplier_id: string | null; supplier: string };
/** Units in stock for one product, found by the product itself or by one of its serial numbers. */
export async function findStock(input: { product_id: string } | { serial: string }): Promise<{ product_id?: string; units: StockUnit[] }> {
  const { supabase } = await requireProfile([...managers]);
  let product = "product_id" in input ? id.safeParse(input.product_id).data : undefined;
  if ("serial" in input) {
    const serial = text.safeParse(input.serial).data;
    if (serial) product = (await supabase.from("serial_units").select("product_id").eq("serial", serial).eq("status", "in_stock").maybeSingle()).data?.product_id;
  }
  if (!product) return { units: [] };
  const rows = await fetchAll((from, to) => supabase.from("serial_units").select("serial, purchase_items(purchases(supplier_id, suppliers(name)))")
    .eq("product_id", product).eq("status", "in_stock").order("created_at").order("id").range(from, to));
  return {
    product_id: product,
    units: rows.map((u) => {
      const bought = one(one(u.purchase_items as unknown as { purchases: { supplier_id: string; suppliers: { name: string } } })?.purchases);
      return { serial: u.serial, supplier_id: bought?.supplier_id ?? null, supplier: one(bought?.suppliers)?.name ?? "Supplier not recorded" };
    }),
  };
}

// Times are typed in Pakistan time, which has no summer clock change.
const moment = z.union([z.literal("").transform(() => null), z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/).transform((v) => `${v}:00+05:00`)]).default(null);
export async function updateDelivery(_: Result, form: FormData): Promise<Result> {
  const { supabase } = await requireProfile([...managers]);
  const p = parse(z.object({ id, status: z.enum(["pending", "out_for_delivery", "delivered", "installed", "cancelled"]), assigned_to: optional, assigned_at: moment, out_at: moment, delivered_at: moment }), form);
  if (!p.data) return { error: p.error };
  const { id: rowId, out_at, delivered_at, ...values } = p.data;
  const steps = ([["Assigned", values.assigned_at], ["Out for delivery", out_at], ["Delivered", delivered_at]] as const).flatMap(([name, at]) => (at ? [{ name, at: Date.parse(at) }] : []));
  for (const [i, s] of steps.entries()) {
    if (Number.isNaN(s.at)) return { error: `Check the "${s.name}" date and time.` };
    if (s.at > Date.now() + 5 * 60_000) return { error: `The "${s.name}" time is in the future.` };
    if (i && s.at < steps[i - 1].at) return { error: `"${s.name}" cannot be before "${steps[i - 1].name}".` };
  }
  // A cancelled delivery keeps whatever had already been recorded.
  const row = values.status === "cancelled" ? values : { ...values, out_at, delivered_at };
  return done("/deliveries", (await supabase.from("deliveries").update(row).eq("id", rowId)).error);
}

export type CustomerBill = { id: string; invoice_no: string; sold_at: string; total: number; methods: string; delivery: string | null; items: { description: string; qty: number; serial: string | null }[] };
/** A customer's bills, newest first. A salesman gets only the bills he made. */
export async function customerHistory(customer: string): Promise<CustomerBill[]> {
  const { supabase } = await requireProfile();
  const { data, error } = await supabase.from("sales").select("id, invoice_no, sold_at, total, sale_items(description, qty, serial), sale_payments(method), deliveries(status)")
    .eq("customer_id", id.parse(customer)).order("sold_at", { ascending: false }).limit(200);
  if (error) throw error;
  return data.map((s) => ({
    id: s.id, invoice_no: s.invoice_no, sold_at: s.sold_at, total: Number(s.total), items: s.sale_items,
    methods: [...new Set(s.sale_payments.map((p) => p.method))].join(" and "), delivery: one(s.deliveries as unknown as { status: string })?.status ?? null,
  }));
}

export type SupplierHistory = {
  products: { id: string; name: string; model: string; qty: number; left: number; total: number; last: string }[];
  bills: { id: string; invoice_no: string; on: string; total: number; items: { name: string; model: string; qty: number; unit_cost: number }[] }[];
  payments: { id: string; on: string; amount: number; method: string }[];
};
/** Everything bought from one supplier and every payment made, newest first. */
export async function supplierHistory(supplier: string): Promise<SupplierHistory> {
  const { supabase } = await requireProfile([...adminOnly]);
  const sid = id.parse(supplier);
  const [bills, items, payments] = await Promise.all([
    fetchAll((from, to) => supabase.from("purchases").select("id, invoice_no, purchased_on, total").eq("supplier_id", sid).order("purchased_on", { ascending: false }).order("id").range(from, to)),
    fetchAll((from, to) => supabase.from("purchase_items").select("purchase_id, product_id, qty, unit_cost, products(name, model), purchases!inner(supplier_id), serial_units(status)").eq("purchases.supplier_id", sid).eq("serial_units.status", "in_stock").order("id").range(from, to)),
    fetchAll((from, to) => supabase.from("supplier_payments").select("id, paid_on, amount, method").eq("supplier_id", sid).order("paid_on", { ascending: false }).order("id").range(from, to)),
  ]);
  const dates = new Map(bills.map((b) => [b.id, b.purchased_on as string]));
  const products = new Map<string, SupplierHistory["products"][number]>(), lines = new Map<string, SupplierHistory["bills"][number]["items"]>();
  for (const i of items) {
    const p = one(i.products as unknown as { name: string; model: string }), on = dates.get(i.purchase_id) ?? "", unit_cost = Number(i.unit_cost);
    const sum = products.get(i.product_id) ?? { id: i.product_id, name: p?.name ?? "", model: p?.model ?? "", qty: 0, left: 0, total: 0, last: "" };
    products.set(i.product_id, { ...sum, qty: sum.qty + i.qty, left: sum.left + i.serial_units.length, total: sum.total + i.qty * unit_cost, last: on > sum.last ? on : sum.last });
    lines.set(i.purchase_id, [...(lines.get(i.purchase_id) ?? []), { name: p?.name ?? "", model: p?.model ?? "", qty: i.qty, unit_cost }]);
  }
  return {
    products: [...products.values()].sort((a, b) => b.last.localeCompare(a.last) || a.name.localeCompare(b.name)),
    bills: bills.map((b) => ({ id: b.id, invoice_no: b.invoice_no, on: b.purchased_on, total: Number(b.total), items: lines.get(b.id) ?? [] })),
    payments: payments.map((p) => ({ id: p.id, on: p.paid_on, amount: Number(p.amount), method: p.method })),
  };
}

export async function addClaim(_: Result, form: FormData) {
  const { supabase } = await requireProfile();
  const p = parse(z.object({ serial: text, model: optional, problem: text }), form);
  if (!p.data) return { error: p.error };
  const { serial: ref, model, problem } = p.data;
  let item = (await supabase.from("sale_items").select("id").eq("serial", ref).maybeSingle()).data;
  if (!item) {
    // Products without a serial number are found by the invoice they were sold on.
    const { data: bill } = await supabase.from("sales").select("sale_items(id, description, products(model))").eq("invoice_no", ref.toUpperCase()).maybeSingle();
    if (!bill) return { error: "No sale you can access has that serial or invoice number." };
    const lines = bill.sale_items as unknown as { id: string; products: { model: string } }[];
    const found = model ? lines.filter((l) => one(l.products)?.model.toLowerCase() === model.toLowerCase()) : lines;
    if (found.length !== 1) return { error: found.length ? "That bill has several products. Enter the model number too." : "That model is not on this bill." };
    item = found[0];
  }
  return done("/warranty", (await supabase.from("warranty_claims").insert({ sale_item_id: item.id, problem })).error, "Claim registered.");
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
