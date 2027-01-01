import { CheckCircle2, Clock, Send, ShieldCheck, ShieldPlus, Wallet } from "lucide-react";
import { ActionForm } from "@/components/action-form";
import { Badge, Card, Empty, Field, PageHeader, Section, Stats } from "@/components/ui";
import { addClaim, updateClaim } from "@/lib/actions";
import { requireProfile } from "@/lib/supabase/server";
import { day, one, pkr } from "@/lib/utils";

const stages = ["received", "sent_to_company", "repaired", "replaced", "rejected", "returned"];
const step: Record<string, number> = { received: 1, sent_to_company: 2, repaired: 3, replaced: 3, rejected: 3, returned: 4 };

export default async function Warranty() {
  const { supabase, profile } = await requireProfile();
  const { data, error } = await supabase.from("warranty_claims").select("id, problem, stage, notes, cost, received_on, sale_items(description, serial, sales(invoice_no, sold_at))").order("received_on", { ascending: false }).order("id").limit(200);
  if (error) throw error;
  const count = (...s: string[]) => data.filter((c) => s.includes(c.stage)).length;
  const box = "h-10 min-w-0 rounded-xl border border-line bg-card px-3 text-sm outline-none focus:border-gold";
  return (
    <div className="space-y-5">
      <PageHeader title="Warranty claims" sub="Warranty starts on the sale date and follows the product sold" icon={<ShieldCheck />} />
      <Stats items={[
        { label: "Received", value: count("received"), icon: <Clock /> },
        { label: "With company", value: count("sent_to_company"), icon: <Send />, tone: "blue" },
        { label: "Resolved", value: count("repaired", "replaced", "returned"), icon: <CheckCircle2 />, tone: "green" },
        { label: "Claim costs", value: pkr(data.reduce((t, c) => t + Number(c.cost), 0)), icon: <Wallet />, tone: "violet" },
      ]} />
      <Section title="Register a claim" sub="Use the serial number, or the invoice number if the product has no serial" icon={<ShieldPlus />}>
        <ActionForm action={addClaim} submit="Register claim" className="grid gap-3 sm:grid-cols-3"><Field name="serial" label="Serial or invoice number" required /><Field name="model" label="Model (if the bill has several products)" /><Field name="problem" label="Problem" required /></ActionForm>
      </Section>
      {!data.length && <Card className="p-0"><Empty text="No warranty claims." /></Card>}
      <div className="grid gap-4 lg:grid-cols-2">
        {data.map((c) => {
          const item = one(c.sale_items as unknown as { description: string; serial: string; sales: { invoice_no: string; sold_at: string } });
          const sale = one(item?.sales);
          return (
            <Card key={c.id} className="space-y-4 p-5">
              <div className="flex items-start justify-between gap-3">
                <div><p className="font-semibold">{item?.description}</p><p className="text-xs text-muted">{item?.serial && `S/N ${item.serial} · `}{sale?.invoice_no} · sold {sale && day(sale.sold_at)}</p></div>
                <Badge tone={c.stage === "rejected" ? "red" : step[c.stage] > 2 ? "green" : "gold"}>{c.stage.replaceAll("_", " ")}</Badge>
              </div>
              <p className="rounded-xl bg-bg p-3 text-sm"><span className="block text-xs text-muted">Problem, received {day(c.received_on)}</span>{c.problem}</p>
              <ol className="grid grid-cols-4 gap-1 text-center text-[11px] text-muted">
                {["Received", "With company", "Decided", "Returned"].map((l, i) => <li key={l} className={i < step[c.stage] ? "font-semibold text-gold" : ""}><span className={`mb-1 block h-1.5 rounded-full ${i < step[c.stage] ? "bg-gold" : "bg-line"}`} />{l}</li>)}
              </ol>
              {profile.role !== "salesman" && (
                <form key={`${c.stage}|${c.cost}|${c.notes}`} action={updateClaim} className="grid grid-cols-2 gap-2 sm:grid-cols-[1fr_6rem_1fr_auto]">
                  <input type="hidden" name="id" value={c.id} />
                  <select name="stage" defaultValue={c.stage} aria-label="Stage" className={box}>{stages.map((s) => <option key={s} value={s}>{s.replaceAll("_", " ")}</option>)}</select>
                  <input name="cost" type="number" min="0" defaultValue={c.cost} aria-label="Cost" className={box} />
                  <input name="notes" defaultValue={c.notes ?? ""} placeholder="Notes" aria-label="Notes" className={box} />
                  <button className="h-10 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-fg">Save</button>
                </form>
              )}
            </Card>
          );
        })}
      </div>
    </div>
  );
}
