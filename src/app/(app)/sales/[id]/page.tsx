import { notFound } from "next/navigation";
import { requireProfile } from "@/lib/supabase/server";
import { day, one, pkr } from "@/lib/utils";
import { BillActions } from "./actions";

export default async function Invoice({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ size?: string }> }) {
  const { supabase } = await requireProfile();
  const { id } = await params;
  const thermal = (await searchParams).size === "80";
  const [{ data: s }, { data: shop }] = await Promise.all([
    supabase.from("sales").select("*, customers(name, phone, address), profiles(full_name), sale_items(*), sale_payments(method, amount)").eq("id", id).maybeSingle(),
    supabase.from("shop_settings").select("*").eq("id", 1).single(),
  ]);
  if (!s) notFound();
  const c = one(s.customers as { name: string; phone: string; address: string | null } | null);
  const items = s.sale_items as { id: string; description: string; serial: string | null; qty: number; unit_price: number; tax: number; line_total: number; warranty_parts_months: number; warranty_compressor_months: number; warranty_service_months: number }[];
  const message = `${shop?.name}\nInvoice ${s.invoice_no} (${day(s.sold_at)})\n${items.map((i) => `${i.description} ${i.serial ?? ""} - ${pkr(Number(i.line_total))}`).join("\n")}\nTotal: ${pkr(Number(s.total))}`;
  const row = (l: string, v: number, strong = false) => <p className={`flex justify-between gap-8 ${strong ? "border-t border-line pt-2 text-lg font-semibold" : ""}`}><span>{l}</span><span className="tabular-nums">{pkr(v)}</span></p>;
  return (
    <div className="space-y-4">
      <BillActions id={id} thermal={thermal} phone={c?.phone} message={message} />
      <article className={`bill mx-auto space-y-5 rounded-xl border border-line bg-card p-8 text-sm shadow-sm ${thermal ? "thermal max-w-xs" : "max-w-3xl"}`}>
        <header className="border-b-2 border-gold pb-4 text-center">
          <h1 className="text-2xl font-bold tracking-wide">{shop?.name ?? "Ali Electronics"}</h1>
          <p className="text-muted">{[shop?.address, shop?.phone].filter(Boolean).join(" · ")}</p>
          <p className="text-muted">NTN: {shop?.ntn || "—"} · STRN: {shop?.strn || "—"}</p>
        </header>
        <div className="flex flex-wrap justify-between gap-2">
          <div><p className="font-semibold">{s.invoice_no}</p><p>{day(s.sold_at)}</p><p>Salesman: {one(s.profiles as { full_name: string } | null)?.full_name ?? "—"}</p></div>
          <div className={thermal ? "" : "text-right"}><p className="font-semibold">{c?.name ?? "Walk-in customer"}</p><p>{c?.phone}</p><p>{c?.address}</p></div>
        </div>
        <ul className="divide-y divide-line">
          {items.map((i) => (
            <li key={i.id} className="py-2">
              <p className="flex justify-between gap-3"><span className="font-medium">{i.description}</span><span className="tabular-nums">{pkr(Number(i.line_total))}</span></p>
              <p className="text-xs text-muted">{i.serial && `S/N ${i.serial} · `}{i.qty} × {pkr(Number(i.unit_price))} · tax {pkr(Number(i.tax))}</p>
              <p className="text-xs text-muted">Warranty: parts {i.warranty_parts_months}m, compressor {i.warranty_compressor_months}m, service {i.warranty_service_months}m</p>
            </li>
          ))}
        </ul>
        <div className="ml-auto max-w-xs space-y-1">
          {row("Value excl. tax", Number(s.taxable))}{row("Sales tax", Number(s.tax))}{row("Discount given", Number(s.discount))}
          {Number(s.delivery_charge) > 0 && row("Delivery", Number(s.delivery_charge))}{row("Total", Number(s.total), true)}
          {(s.sale_payments as { method: string; amount: number }[]).map((p, n) => <p key={n} className="flex justify-between text-muted"><span className="capitalize">Paid by {p.method}</span><span>{pkr(Number(p.amount))}</span></p>)}
        </div>
        <footer className="border-t border-line pt-3 text-center text-xs text-muted"><p>{shop?.warranty_terms}</p><p className="mt-2">Thank you for shopping at {shop?.name}.</p></footer>
      </article>
    </div>
  );
}
