"use client";
import Link from "next/link";
import { MessageCircle, Printer, ReceiptText } from "lucide-react";
import { Button, linkButton } from "@/components/ui";

export function BillActions({ id, thermal, phone, message }: { id: string; thermal: boolean; phone?: string; message: string }) {
  const number = phone?.replace(/\D/g, "").replace(/^0/, "92") ?? "";
  const tab = (on: boolean) => `rounded-full px-5 py-2 text-sm font-semibold ${on ? "bg-gold text-[#0b1d3a]" : "text-muted"}`;
  function print() {
    // A receipt roll has no fixed page length, so size the page to the receipt itself.
    const receipt = thermal ? document.querySelector<HTMLElement>(".bill.thermal") : null;
    if (receipt) {
      const style = document.getElementById("receipt-page") ?? document.head.appendChild(Object.assign(document.createElement("style"), { id: "receipt-page" }));
      style.textContent = `@media print { @page { size: 80mm ${Math.ceil(receipt.scrollHeight * 0.2646) + 14}mm !important; margin: 3mm; } }`;
    } else document.getElementById("receipt-page")?.remove();
    window.print();
  }
  return (
    <div className="no-print flex flex-wrap items-center justify-center gap-3">
      <div className="flex rounded-full border border-line bg-card p-1"><Link className={tab(!thermal)} href={`/sales/${id}`}>A4</Link><Link className={tab(thermal)} href={`/sales/${id}?size=80`}>80mm</Link></div>
      <Button onClick={print}><Printer className="size-4" />Print / save PDF</Button>
      <a className={linkButton} target="_blank" rel="noreferrer" href={`https://wa.me/${number}?text=${encodeURIComponent(message)}`}><MessageCircle className="size-4" />WhatsApp</a>
      <Link className="inline-flex h-11 items-center gap-2 rounded-xl border border-line px-5 text-sm font-semibold" href="/pos"><ReceiptText className="size-4" />New sale</Link>
    </div>
  );
}
