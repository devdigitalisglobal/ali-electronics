import { requireProfile } from "@/lib/supabase/server";
import { isoDay, one } from "@/lib/utils";

const date = (v: string | null | undefined, fallback: string) => (/^\d{4}-\d{2}-\d{2}$/.test(v ?? "") ? v! : fallback);

export async function report(fromRaw?: string | null, toRaw?: string | null) {
  const { supabase, profile } = await requireProfile(["admin", "manager"]);
  const admin = profile.role === "admin"; // A manager gets the sales, never the profit.
  const from = date(fromRaw, isoDay().slice(0, 8) + "01"), to = date(toRaw, isoDay());
  const [sales, expenses] = await Promise.all([
    supabase.from("sales").select("invoice_no, sold_at, taxable, tax, discount, total, customers(name), sale_items(sale_item_costs(cost))")
      .gte("sold_at", `${from}T00:00:00+05:00`).lte("sold_at", `${to}T23:59:59+05:00`).order("sold_at").limit(1000),
    supabase.from("expenses").select("amount").gte("spent_on", from).lte("spent_on", to),
  ]);
  if (sales.error) throw sales.error;
  const rows = sales.data.map((s) => {
    const cost = (s.sale_items as unknown as { sale_item_costs: { cost: number } }[]).reduce((t, i) => t + Number(one(i.sale_item_costs)?.cost ?? 0), 0);
    return {
      invoice: s.invoice_no as string, date: new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Karachi" }).format(new Date(s.sold_at)),
      customer: one(s.customers as unknown as { name: string })?.name ?? "Walk-in",
      taxable: Number(s.taxable), tax: Number(s.tax), discount: Number(s.discount), total: Number(s.total), profit: admin ? Number(s.taxable) - cost : 0,
    };
  });
  const sum = (k: "taxable" | "tax" | "discount" | "total" | "profit") => rows.reduce((t, r) => t + r[k], 0);
  const spent = (expenses.data ?? []).reduce((t, e) => t + Number(e.amount), 0);
  return { from, to, admin, rows, totals: { total: sum("total"), tax: sum("tax"), discount: sum("discount"), gross: sum("profit"), expenses: spent, net: sum("profit") - spent } };
}
