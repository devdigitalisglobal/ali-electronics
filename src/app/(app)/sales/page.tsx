import Link from "next/link";
import { BadgePercent, Calculator, Plus, ReceiptText, Wallet } from "lucide-react";
import { Badge, PageHeader, Person, Stats, Table, linkButton } from "@/components/ui";
import { requireProfile } from "@/lib/supabase/server";
import { day, one, pkr } from "@/lib/utils";

export default async function Sales() {
  const { supabase } = await requireProfile();
  const { data, error } = await supabase.from("sales").select("id, invoice_no, sold_at, total, discount, customers(name, phone), profiles(full_name), sale_payments(method)").order("sold_at", { ascending: false }).limit(200);
  if (error) throw error;
  const total = data.reduce((t, s) => t + Number(s.total), 0);
  return (
    <div className="space-y-5">
      <PageHeader title="Invoices" sub="Latest 200 bills. Open one to print or share it." icon={<ReceiptText />}><Link className={linkButton} href="/pos"><Plus className="size-4" />New sale</Link></PageHeader>
      <Stats items={[
        { label: "Invoices", value: data.length, icon: <ReceiptText /> },
        { label: "Total value", value: pkr(total), icon: <Wallet />, tone: "green" },
        { label: "Average bill", value: pkr(data.length ? total / data.length : 0), icon: <Calculator />, tone: "blue" },
        { label: "Discount given", value: pkr(data.reduce((t, s) => t + Number(s.discount), 0)), icon: <BadgePercent />, tone: "violet" },
      ]} />
      <Table title="All invoices" head={["Invoice", "Customer", "Date", "Paid by", "Salesman", "Discount", "Total", ""]} empty={!data.length}>
        {data.map((s) => {
          const c = one(s.customers as unknown as { name: string; phone: string });
          return (
            <tr key={s.id}>
              <td><Link className="font-semibold text-gold" href={`/sales/${s.id}`}>{s.invoice_no}</Link></td>
              <td><Person name={c?.name ?? "Walk-in"} sub={c?.phone} /></td><td>{day(s.sold_at)}</td>
              <td><span className="flex gap-1">{(s.sale_payments as unknown as { method: string }[]).map((p, i) => <Badge key={i} tone={p.method === "cash" ? "green" : "blue"}>{p.method}</Badge>)}</span></td>
              <td>{one(s.profiles as unknown as { full_name: string })?.full_name ?? "—"}</td>
              <td className="tabular-nums text-muted">{pkr(Number(s.discount))}</td><td className="font-bold tabular-nums">{pkr(Number(s.total))}</td>
              <td><Link className="whitespace-nowrap rounded-lg border border-line px-3 py-1.5 text-xs font-semibold hover:border-gold" href={`/sales/${s.id}`}>View bill</Link></td>
            </tr>
          );
        })}
      </Table>
    </div>
  );
}
