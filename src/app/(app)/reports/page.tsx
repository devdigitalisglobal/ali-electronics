import { Button, Card, Field, PageHeader, Table, linkButton } from "@/components/ui";
import { pkr } from "@/lib/utils";
import { report } from "./data";

export default async function Reports({ searchParams }: { searchParams: Promise<{ from?: string; to?: string }> }) {
  const p = await searchParams;
  const { from, to, rows, totals } = await report(p.from, p.to);
  return (
    <div className="space-y-5">
      <PageHeader title="Sales, profit and tax report" sub={`${from} to ${to}`}><a className={linkButton} href={`/reports/export?from=${from}&to=${to}`}>Export for Excel (CSV)</a></PageHeader>
      <form className="no-print flex flex-wrap items-end gap-3"><Field label="From" type="date" name="from" defaultValue={from} /><Field label="To" type="date" name="to" defaultValue={to} /><Button>Apply</Button></form>
      <div className="grid gap-4 sm:grid-cols-3 xl:grid-cols-6">
        {([["Sales", totals.total], ["Sales tax", totals.tax], ["Discounts", totals.discount], ["Gross profit", totals.gross], ["Expenses", totals.expenses], ["Net profit", totals.net]] as const).map(([l, v]) => (
          <Card key={l} className="p-4"><p className="text-xs uppercase tracking-wider text-muted">{l}</p><p className="mt-2 text-lg font-semibold tabular-nums">{pkr(v)}</p></Card>
        ))}
      </div>
      <Table head={["Invoice", "Date", "Customer", "Excl. tax", "Tax", "Total", "Profit"]} empty={!rows.length}>
        {rows.map((r) => <tr key={r.invoice}><td>{r.invoice}</td><td>{r.date}</td><td>{r.customer}</td><td>{pkr(r.taxable)}</td><td>{pkr(r.tax)}</td><td className="font-medium">{pkr(r.total)}</td><td className="text-gold">{pkr(r.profit)}</td></tr>)}
      </Table>
    </div>
  );
}
