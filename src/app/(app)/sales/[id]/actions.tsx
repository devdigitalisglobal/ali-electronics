"use client";
import Link from "next/link";
import { Button, linkButton } from "@/components/ui";

export function BillActions({ id, thermal, phone, message }: { id: string; thermal: boolean; phone?: string; message: string }) {
  const number = phone?.replace(/\D/g, "").replace(/^0/, "92") ?? "";
  return (
    <div className="no-print flex flex-wrap justify-center gap-2">
      <Button onClick={() => window.print()}>Print / save PDF</Button>
      <Link className={linkButton} href={`/sales/${id}${thermal ? "" : "?size=80"}`}>{thermal ? "A4 layout" : "80mm receipt"}</Link>
      <a className={linkButton} target="_blank" rel="noreferrer" href={`https://wa.me/${number}?text=${encodeURIComponent(message)}`}>Share on WhatsApp</a>
    </div>
  );
}
