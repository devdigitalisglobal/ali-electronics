import { ArrowDownLeft, ArrowUpRight, Banknote, PieChart as PieIcon, ReceiptText, Scale, Wallet } from "lucide-react";
import { ActionForm } from "@/components/action-form";
import { Badge, Empty, Field, PageHeader, Section, Select, Stats, Table } from "@/components/ui";
import { addExpense, saveCashDay } from "@/lib/actions";
import { Donut, palette } from "@/components/charts";
import { requireProfile } from "@/lib/supabase/server";
import { day, isoDay, pkr } from "@/lib/utils";

export default async function Expenses() {
  const { supabase, profile } = await requireProfile(["admin", "manager"]);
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
  const month = list.data.filter((e) => e.spent_on.slice(0, 7) === today.slice(0, 7));
  const byCategory = [...new Set(month.map((e) => e.category as string))].map((c) => ({ label: c, sales: total(month.filter((e) => e.category === c)) }));
  const monthTotal = total(month);
  return (
    <div className="space-y-5">
      <PageHeader title="Expenses and daily cash" sub={day(new Date())} icon={<Wallet />} />
      <Stats items={[
        { label: "Cash sales today", value: pkr(cashSales), icon: <ArrowDownLeft />, tone: "green" },
        { label: "Cash paid out", value: pkr(cashOut), icon: <ArrowUpRight />, tone: "red", hint: profile.role === "admin" ? undefined : "Expenses only, not payments made by the admin" },
        { label: "Expected in hand", value: pkr(expected), icon: <Banknote /> },
        { label: "Difference", value: counted == null ? "Not counted" : pkr(Number(counted) - expected), icon: <Scale />, tone: "blue" },
      ]} />
      <div className="grid gap-4 xl:grid-cols-3">
        <Section title="Cash opening and closing" icon={<Banknote />}><ActionForm action={saveCashDay} submit="Save cash day" className="grid gap-3 sm:grid-cols-2">
          <Field name="day" label="Date" type="date" defaultValue={today} required /><Field name="opening" label="Opening cash" type="number" min="0" defaultValue={cash.data?.opening ?? ""} required />
          <Field name="counted" label="Counted at closing" type="number" min="0" defaultValue={counted ?? ""} /><Field name="note" label="Note" defaultValue={cash.data?.note ?? ""} /></ActionForm></Section>
        <Section title="Add expense" icon={<ReceiptText />}><ActionForm action={addExpense} submit="Add expense" className="grid gap-3 sm:grid-cols-2">
          <Select name="category" label="Category" options={[["rent", "Rent"], ["salaries", "Salaries"], ["bills", "Bills"], ["transport", "Transport"], ["other", "Other"]]} />
          <Field name="amount" label="Amount" type="number" min="1" required /><Select name="method" label="Paid by" options={[["cash", "Cash"], ["bank", "Bank"], ["card", "Card"], ["wallet", "Wallet"]]} />
          <Field name="spent_on" label="Date" type="date" defaultValue={today} required /><Field name="note" label="Note" /></ActionForm></Section>
        <Section title="This month" sub={pkr(monthTotal)} icon={<PieIcon />}>
          {!month.length ? <Empty text="No expenses this month." /> : <><Donut data={byCategory} />
            <ul className="mt-3 space-y-2 text-sm">{byCategory.map((c, i) => <li key={c.label} className="flex items-center gap-2 capitalize"><span className="size-2.5 rounded-full" style={{ background: palette[i % palette.length] }} />{c.label}<span className="ml-auto tabular-nums">{pkr(c.sales)}</span></li>)}</ul></>}
        </Section>
      </div>
      <Table title="Expenses" head={["Date", "Category", "Paid by", "Note", "Amount"]} empty={!list.data.length}>{list.data.map((e) => <tr key={e.id}><td>{day(e.spent_on)}</td><td><Badge>{e.category}</Badge></td><td><Badge tone="blue">{e.method}</Badge></td><td className="text-muted">{e.note}</td><td className="font-bold tabular-nums">{pkr(Number(e.amount))}</td></tr>)}</Table>
      <Table title="Cash days" head={["Cash day", "Opening", "Counted", "Note"]} empty={!days.data?.length}>{days.data?.map((d) => <tr key={d.day}><td>{day(d.day)}</td><td>{pkr(Number(d.opening))}</td><td>{d.counted == null ? <Badge tone="muted">Open</Badge> : pkr(Number(d.counted))}</td><td className="text-muted">{d.note}</td></tr>)}</Table>
    </div>
  );
}
