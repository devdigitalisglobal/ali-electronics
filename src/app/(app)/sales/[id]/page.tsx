import { notFound } from "next/navigation";
import { requireProfile } from "@/lib/supabase/server";
import { day, one, pkr } from "@/lib/utils";
import { rupeesInWords } from "@/lib/words";
import { BillActions } from "./actions";

type Item = { id: string; description: string; serial: string | null; qty: number; unit_price: number; tax: number; line_total: number; warranty_parts_months: number; warranty_compressor_months: number; warranty_service_months: number };
type Payment = { method: string; amount: number };

const warranty = (i: Item) => [["Parts", i.warranty_parts_months], ["Compressor", i.warranty_compressor_months], ["Service", i.warranty_service_months]]
  .filter(([, m]) => Number(m) > 0).map(([l, m]) => `${l} ${m} months`).join(" · ") || "No warranty";

export default async function Invoice({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ size?: string }> }) {
  const { supabase } = await requireProfile();
  const { id } = await params;
  const thermal = (await searchParams).size === "80";
  const [{ data: s }, { data: shop }] = await Promise.all([
    supabase.from("sales").select("*, customers(name, phone, address, email), profiles(full_name), sale_items(*), sale_payments(method, amount), deliveries(address, due_on)").eq("id", id).maybeSingle(),
    supabase.from("shop_settings").select("*").eq("id", 1).single(),
  ]);
  if (!s) notFound();
  const c = one(s.customers as { name: string; phone: string; address: string | null; email: string | null } | null);
  const delivery = one(s.deliveries as { address: string; due_on: string } | null);
  const items = s.sale_items as Item[];
  const payments = s.sale_payments as Payment[];
  const salesman = one(s.profiles as { full_name: string } | null)?.full_name ?? "—";
  const name = shop?.name ?? "Ali Electronics";
  const contact = [shop?.address, shop?.phone].filter(Boolean).join(" · ");
  const time = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Karachi", hour: "2-digit", minute: "2-digit", hour12: true }).format(new Date(s.sold_at));
  const message = `${name}\nInvoice ${s.invoice_no} (${day(s.sold_at)})\n${items.map((i) => `${i.description}${i.qty > 1 ? ` x ${i.qty}` : ""} ${i.serial ?? ""} - ${pkr(Number(i.line_total))}`).join("\n")}\nTotal: ${pkr(Number(s.total))}`;
  const summary: [string, number][] = [["Value excl. tax", Number(s.taxable)], ["Sales tax", Number(s.tax)],
    ...(Number(s.delivery_charge) > 0 ? [["Delivery charges", Number(s.delivery_charge)] as [string, number]] : [])];
  const discount = Number(s.discount);
  const label = "text-[10px] font-bold uppercase tracking-[0.18em] text-[#9a7a2e]";

  return (
    <div className="space-y-4">
      <style>{thermal ? "@page { size: 80mm 297mm; margin: 3mm; }" : "@page { size: A4; margin: 9mm; }"}</style>
      <BillActions id={id} thermal={thermal} phone={c?.phone} message={message} />
      {thermal ? (
        <article className="bill thermal mx-auto w-full max-w-[300px] bg-white p-4 text-[11px] leading-snug text-black shadow-xl">
          <header className="text-center">
            <p className="mx-auto grid size-10 place-items-center rounded-full bg-black text-sm font-bold text-white">AE</p>
            <h1 className="mt-1 text-lg font-extrabold uppercase tracking-wider">{name}</h1>
            <p>{shop?.address}</p><p>{shop?.phone}</p>
            {(shop?.ntn || shop?.strn) && <p>NTN {shop?.ntn || "—"} · STRN {shop?.strn || "—"}</p>}
          </header>
          <p className="my-2 bg-black py-1 text-center text-xs font-bold tracking-[0.3em] text-white">SALES INVOICE</p>
          <dl className="grid grid-cols-[auto_1fr] gap-x-2 [&_dd]:text-right">
            <dt>Invoice</dt><dd className="font-bold">{s.invoice_no}</dd><dt>Date</dt><dd>{day(s.sold_at)}, {time}</dd><dt>Salesman</dt><dd>{salesman}</dd>
            <dt>Customer</dt><dd className="font-bold">{c?.name ?? "Walk-in"}</dd>{c?.phone && <><dt>Phone</dt><dd>{c.phone}</dd></>}{c?.address && <><dt>Address</dt><dd>{c.address}</dd></>}
          </dl>
          <ul className="my-2 border-y-2 border-black">
            {items.map((i) => (
              <li key={i.id} className="border-b border-dashed border-black/50 py-1.5 last:border-0">
                <p className="font-bold">{i.description}</p>
                {i.serial && <p>S/N {i.serial}</p>}
                <p className="flex justify-between"><span>{i.qty} × {pkr(Number(i.unit_price))}</span><span className="font-bold">{pkr(Number(i.line_total))}</span></p>
                <p className="text-[10px]">Warranty: {warranty(i)}</p>
              </li>
            ))}
          </ul>
          {summary.map(([l, v]) => <p key={l} className="flex justify-between"><span>{l}</span><span>{pkr(v)}</span></p>)}
          <p className="my-1 flex justify-between border-y-2 border-black py-1 text-base font-extrabold"><span>TOTAL</span><span>{pkr(Number(s.total))}</span></p>
          {payments.map((p, n) => <p key={n} className="flex justify-between capitalize"><span>Paid by {p.method}</span><span>{pkr(Number(p.amount))}</span></p>)}
          {discount > 0 && <p className="mt-1 border border-dashed border-black py-1 text-center font-bold">You saved {pkr(discount)}</p>}
          {delivery && <p className="mt-2"><b>Delivery {day(delivery.due_on)}:</b> {delivery.address}</p>}
          <footer className="mt-3 border-t border-dashed border-black pt-2 text-center">
            <p className="text-[10px]">{shop?.warranty_terms}</p><p className="mt-2 font-bold">Thank you for your purchase!</p>
          </footer>
        </article>
      ) : (
        <div className="overflow-x-auto">
          <article className="bill mx-auto w-[794px] overflow-hidden rounded-lg bg-white text-[13px] text-[#1c2740] shadow-2xl">
            <header className="flex items-center justify-between bg-[#0b1d3a] px-9 py-6 text-white">
              <div className="flex items-center gap-4">
                <span className="grid size-16 place-items-center rounded-2xl bg-[#d2ae5a] text-2xl font-extrabold text-[#0b1d3a]">AE</span>
                <div>
                  <h1 className="text-2xl font-bold uppercase tracking-[0.14em]">{name}</h1>
                  <p className="text-white/70">Electronics and home appliances</p>
                  {contact && <p className="text-white/70">{contact}</p>}
                </div>
              </div>
              <div className="text-right">
                <p className="text-xs font-bold tracking-[0.35em] text-[#d2ae5a]">SALES INVOICE</p>
                <p className="mt-1 text-2xl font-bold">{s.invoice_no}</p>
                <p className="text-white/70">{day(s.sold_at)}, {time}</p>
              </div>
            </header>
            <div className="h-1.5 bg-gradient-to-r from-[#b8933f] via-[#ecd391] to-[#b8933f]" />
            <div className="space-y-5 px-9 py-6">
              <div className="grid grid-cols-3 gap-4">
                <div className="rounded-xl bg-[#f5f6f9] p-4">
                  <p className={label}>Billed to</p><p className="mt-1 text-base font-bold">{c?.name ?? "Walk-in customer"}</p><p>{c?.phone}</p><p>{c?.address}</p><p>{c?.email}</p>
                </div>
                <div className="rounded-xl bg-[#f5f6f9] p-4">
                  <p className={label}>Shop details</p><p className="mt-1">NTN: {shop?.ntn || "—"}</p><p>STRN: {shop?.strn || "—"}</p><p>Salesman: {salesman}</p>
                </div>
                <div className="rounded-xl bg-[#f5f6f9] p-4">
                  <p className={label}>Delivery</p>
                  {delivery ? <><p className="mt-1 font-bold">{day(delivery.due_on)}</p><p>{delivery.address}</p></> : <p className="mt-1">Collected from shop</p>}
                </div>
              </div>
              <table className="w-full border-collapse">
                <thead><tr className="bg-[#0b1d3a] text-left text-[11px] uppercase tracking-wider text-white">
                  <th className="rounded-l-lg px-3 py-2.5">#</th><th className="px-3 py-2.5">Product and warranty</th><th className="px-3 py-2.5 text-center">Qty</th><th className="px-3 py-2.5 text-right">Unit price</th><th className="px-3 py-2.5 text-right">Tax</th><th className="rounded-r-lg px-3 py-2.5 text-right">Amount</th>
                </tr></thead>
                <tbody>
                  {items.map((i, n) => (
                    <tr key={i.id} className="break-inside-avoid border-b border-[#e6e8ee] align-top">
                      <td className="px-3 py-3 text-[#7a849a]">{n + 1}</td>
                      <td className="px-3 py-3"><p className="font-bold">{i.description}</p>{i.serial && <p className="font-mono text-[11px]">S/N {i.serial}</p>}<p className="text-[11px] text-[#7a849a]">Warranty: {warranty(i)}</p></td>
                      <td className="px-3 py-3 text-center">{i.qty}</td><td className="px-3 py-3 text-right tabular-nums">{pkr(Number(i.unit_price))}</td><td className="px-3 py-3 text-right tabular-nums">{pkr(Number(i.tax))}</td><td className="px-3 py-3 text-right font-bold tabular-nums">{pkr(Number(i.line_total))}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="flex break-inside-avoid items-start justify-between gap-8">
                <div className="flex-1 space-y-4">
                  <div><p className={label}>Amount in words</p><p className="mt-1 font-semibold">{rupeesInWords(Number(s.total))}</p></div>
                  <div><p className={label}>Payment</p>{payments.map((p, n) => <p key={n} className="mt-1 capitalize">{p.method}: <b>{pkr(Number(p.amount))}</b></p>)}</div>
                  <p className="inline-block -rotate-3 rounded-lg border-[3px] border-emerald-600 px-4 py-1 text-lg font-extrabold tracking-[0.2em] text-emerald-600">PAID IN FULL</p>
                </div>
                <div className="w-72">
                  {summary.map(([l, v]) => <p key={l} className="flex justify-between border-b border-[#e6e8ee] px-3 py-2"><span>{l}</span><span className="tabular-nums">{pkr(v)}</span></p>)}
                  <p className="mt-2 flex items-center justify-between rounded-xl bg-[#0b1d3a] px-4 py-3 text-white"><span className="font-semibold">Grand total</span><span className="text-xl font-bold tabular-nums text-[#e2c478]">{pkr(Number(s.total))}</span></p>
                  {discount > 0 && <p className="mt-2 text-right font-semibold text-emerald-700">You saved {pkr(discount)}</p>}
                </div>
              </div>
              <div className="break-inside-avoid rounded-xl border border-[#e6e8ee] p-4 text-[11px]"><p className={label}>Warranty terms</p><p className="mt-1">{shop?.warranty_terms}</p></div>
              <div className="flex break-inside-avoid justify-between pt-7 text-center text-[11px] text-[#7a849a]">
                <p className="w-52 border-t border-[#7a849a] pt-1">Customer signature</p><p className="w-52 border-t border-[#7a849a] pt-1">For {name}</p>
              </div>
            </div>
            <footer className="border-t-4 border-[#d2ae5a] bg-[#0b1d3a] py-3 text-center text-xs text-white">Thank you for shopping at {name}. Please keep this invoice for warranty claims.</footer>
          </article>
        </div>
      )}
    </div>
  );
}
