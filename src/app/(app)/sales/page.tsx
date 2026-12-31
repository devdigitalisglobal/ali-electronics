import Link from "next/link";
import { PageHeader, Table } from "@/components/ui";
import { requireProfile } from "@/lib/supabase/server";
import { day, one, pkr } from "@/lib/utils";

export default async function Sales() {
  const { supabase } = await requireProfile();
  const { data, error } = await supabase.from("sales").select("id, invoice_no, sold_at, total, discount, customers(name), profiles(full_name)").order("sold_at", { ascending: false }).limit(200);
  if (error) throw error;
  return (
    <div className="space-y-5">
      <PageHeader title="Invoices" sub="Latest 200" />
      <Table head={["Invoice", "Date", "Customer", "Salesman", "Discount", "Total"]} empty={!data.length}>
        {data.map((s) => (
          <tr key={s.id}>
            <td><Link className="font-medium text-gold" href={`/sales/${s.id}`}>{s.invoice_no}</Link></td><td>{day(s.sold_at)}</td>
            <td>{one(s.customers as unknown as { name: string })?.name ?? "Walk-in"}</td><td>{one(s.profiles as unknown as { full_name: string })?.full_name ?? "—"}</td>
            <td className="tabular-nums">{pkr(Number(s.discount))}</td><td className="font-medium tabular-nums">{pkr(Number(s.total))}</td>
          </tr>
        ))}
      </Table>
    </div>
  );
}
