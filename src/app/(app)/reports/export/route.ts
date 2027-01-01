import { report } from "../data";

// Quote every cell and neutralise leading characters that Excel would run as a formula.
const cell = (v: string | number) => `"${String(v).replace(/^([=+@\t\r]|-(?!\d))/, "'$1").replaceAll('"', '""')}"`;

export async function GET(request: Request) {
  const q = new URL(request.url).searchParams;
  const { from, to, admin, rows } = await report(q.get("from"), q.get("to"));
  const head = ["Invoice", "Date", "Customer", "Excl tax", "Tax", "Discount", "Total", ...(admin ? ["Profit"] : [])];
  const csv = [head, ...rows.map((r) => [r.invoice, r.date, r.customer, r.taxable, r.tax, r.discount, r.total, ...(admin ? [r.profit] : [])])].map((r) => r.map(cell).join(",")).join("\r\n");
  return new Response("\ufeff" + csv, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="ali-electronics-sales-${from}-to-${to}.csv"` } });
}
