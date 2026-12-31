import Link from "next/link";
import { Badge, PageHeader, Table } from "@/components/ui";
import { updateDelivery } from "@/lib/actions";
import { requireProfile } from "@/lib/supabase/server";
import { day, one } from "@/lib/utils";

export default async function Deliveries() {
  const { supabase, profile } = await requireProfile();
  const { data, error } = await supabase.from("deliveries").select("id, sale_id, address, due_on, assigned_to, status, sales(invoice_no)").order("due_on", { ascending: false }).limit(200);
  if (error) throw error;
  const box = "h-9 rounded-lg border border-line bg-card px-2 text-sm";
  return (
    <div className="space-y-5">
      <PageHeader title="Deliveries and installation" />
      <Table head={["Invoice", "Due", "Address", "Status and assigned person"]} empty={!data.length}>
        {data.map((d) => (
          <tr key={d.id}>
            <td><Link className="text-gold" href={`/sales/${d.sale_id}`}>{one(d.sales as unknown as { invoice_no: string })?.invoice_no}</Link></td><td>{day(d.due_on)}</td><td>{d.address}</td>
            <td>{profile.role === "salesman" ? <Badge>{d.status.replaceAll("_", " ")}</Badge> : (
              <form action={updateDelivery} className="flex flex-wrap gap-2">
                <input type="hidden" name="id" value={d.id} />
                <select name="status" defaultValue={d.status} aria-label="Status" className={box}>{["pending", "out_for_delivery", "delivered", "installed", "cancelled"].map((s) => <option key={s} value={s}>{s.replaceAll("_", " ")}</option>)}</select>
                <input name="assigned_to" defaultValue={d.assigned_to ?? ""} placeholder="Assigned to" aria-label="Assigned to" className={box} />
                <button className="text-sm font-semibold text-gold">Save</button>
              </form>
            )}</td>
          </tr>
        ))}
      </Table>
    </div>
  );
}
