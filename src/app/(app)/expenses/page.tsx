import { ActionForm } from "@/components/action-form";
import { Card, Field, PageHeader, Select, Table } from "@/components/ui";
import { addExpense, saveCashDay } from "@/lib/actions";
import { requireProfile } from "@/lib/supabase/server";
import { day, isoDay, pkr } from "@/lib/utils";

export default async function Expenses() {
  const { supabase } = await requireProfile(["admin", "manager"]);
  const today = isoDay();
  const [list, cash, sales, days] = await Promise.all([
    supabase.from("expenses").select("*").order("spent_on", { ascending: false }).limit(100),
    supabase.from("cash_days").select("*").eq("day", today).maybeSingle(),
    supabase.from("sales").select("sale_payments(method, amount)").gte("sold_at", `${today}T00:00:00+05:00`),
    supabase.from("cash_days").select("*").order("day", { ascending: false }).limit(10),
  ]);
  if (list.error) throw list.error;
  const supplierCash = await supabase.from("supplier_payments").select("amount").eq("method", "cash").eq("paid_on", today);
  const total = (a: { amount: number }[]) => a.reduce((t, r) => t + Number(r.amount), 0);
  const cashSales = total((sales.data ?? []).flatMap((s) => s.sale_payments).filter((p) => p.method === "cash"));
  const cashOut = total(list.data.filter((e) => e.spent_on === today && e.method === "cash")) + total(supplierCash.data ?? []);
  const expected = Number(cash.data?.opening ?? 0) + cashSales - cashOut;
  const counted = cash.data?.counted;
  return (
    <div className="space-y-5">
      <PageHeader title="Expenses and daily cash" sub={day(new Date())} />
      <div className="grid gap-4 sm:grid-cols-4">
        {[["Cash sales today", cashSales], ["Cash paid out", cashOut], ["Expected in hand", expected], ["Difference", counted == null ? null : Number(counted) - expected]].map(([l, v]) => (
          <Card key={String(l)} className="p-5"><p className="text-xs font-semibold uppercase tracking-wider text-muted">{l}</p><p className="mt-2 text-2xl font-semibold tabular-nums">{v == null ? "Not counted" : pkr(Number(v))}</p></Card>
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card><h2 className="mb-3 font-semibold">Cash opening and closing</h2><ActionForm action={saveCashDay} submit="Save cash day" className="grid gap-3 sm:grid-cols-2">
          <Field name="day" label="Date" type="date" defaultValue={today} required /><Field name="opening" label="Opening cash" type="number" min="0" defaultValue={cash.data?.opening ?? ""} required />
          <Field name="counted" label="Counted at closing" type="number" min="0" defaultValue={counted ?? ""} /><Field name="note" label="Note" defaultValue={cash.data?.note ?? ""} /></ActionForm></Card>
        <Card><h2 className="mb-3 font-semibold">Add expense</h2><ActionForm action={addExpense} submit="Add expense" className="grid gap-3 sm:grid-cols-2">
          <Select name="category" label="Category" options={[["rent", "Rent"], ["salaries", "Salaries"], ["bills", "Bills"], ["transport", "Transport"], ["other", "Other"]]} />
          <Field name="amount" label="Amount" type="number" min="1" required /><Select name="method" label="Paid by" options={[["cash", "Cash"], ["bank", "Bank"], ["card", "Card"], ["wallet", "Wallet"]]} />
          <Field name="spent_on" label="Date" type="date" defaultValue={today} required /><Field name="note" label="Note" /></ActionForm></Card>
      </div>
      <Table head={["Date", "Category", "Paid by", "Note", "Amount"]} empty={!list.data.length}>{list.data.map((e) => <tr key={e.id}><td>{day(e.spent_on)}</td><td className="capitalize">{e.category}</td><td className="capitalize">{e.method}</td><td className="text-muted">{e.note}</td><td className="tabular-nums">{pkr(Number(e.amount))}</td></tr>)}</Table>
      <Table head={["Cash day", "Opening", "Counted"]} empty={!days.data?.length}>{days.data?.map((d) => <tr key={d.day}><td>{day(d.day)}</td><td>{pkr(Number(d.opening))}</td><td>{d.counted == null ? "—" : pkr(Number(d.counted))}</td></tr>)}</Table>
    </div>
  );
}
