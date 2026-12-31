import { ActionForm } from "@/components/action-form";
import { Badge, Card, Field, PageHeader, Table } from "@/components/ui";
import { addClaim, updateClaim } from "@/lib/actions";
import { requireProfile } from "@/lib/supabase/server";
import { day, one } from "@/lib/utils";

const stages = ["received", "sent_to_company", "repaired", "replaced", "rejected", "returned"];

export default async function Warranty() {
  const { supabase, profile } = await requireProfile();
  const { data, error } = await supabase.from("warranty_claims").select("id, problem, stage, notes, cost, received_on, sale_items(description, serial, sales(invoice_no, sold_at))").order("received_on", { ascending: false }).limit(200);
  if (error) throw error;
  const box = "h-9 rounded-lg border border-line bg-card px-2 text-sm";
  return (
    <div className="space-y-5">
      <PageHeader title="Warranty claims" sub="Warranty starts on the sale date and follows the serial number" />
      <Card><ActionForm action={addClaim} submit="Register claim" className="grid gap-3 sm:grid-cols-2"><Field name="serial" label="Serial number sold" required /><Field name="problem" label="Problem" required /></ActionForm></Card>
      <Table head={["Received", "Item", "Problem", "Stage, cost and notes"]} empty={!data.length}>
        {data.map((c) => {
          const item = one(c.sale_items as unknown as { description: string; serial: string; sales: { invoice_no: string; sold_at: string } });
          const sale = one(item?.sales);
          return (
            <tr key={c.id}>
              <td>{day(c.received_on)}</td>
              <td>{item?.description}<span className="block text-xs text-muted">S/N {item?.serial} · {sale?.invoice_no} · sold {sale && day(sale.sold_at)}</span></td><td>{c.problem}</td>
              <td>{profile.role === "salesman" ? <Badge>{c.stage.replaceAll("_", " ")}</Badge> : (
                <form action={updateClaim} className="flex flex-wrap gap-2">
                  <input type="hidden" name="id" value={c.id} />
                  <select name="stage" defaultValue={c.stage} aria-label="Stage" className={box}>{stages.map((s) => <option key={s} value={s}>{s.replaceAll("_", " ")}</option>)}</select>
                  <input name="cost" type="number" min="0" defaultValue={c.cost} aria-label="Cost" className={`${box} w-24`} />
                  <input name="notes" defaultValue={c.notes ?? ""} placeholder="Notes" aria-label="Notes" className={box} />
                  <button className="text-sm font-semibold text-gold">Save</button>
                </form>
              )}</td>
            </tr>
          );
        })}
      </Table>
    </div>
  );
}
