import { ActionForm } from "@/components/action-form";
import { Card, Field, PageHeader, Select, Table } from "@/components/ui";
import { receiveStock, removeUnit } from "@/lib/actions";
import { requireProfile } from "@/lib/supabase/server";
import { day, one } from "@/lib/utils";

export default async function Inventory() {
  const { supabase } = await requireProfile(["admin", "manager"]);
  const [suppliers, products, moves] = await Promise.all([
    supabase.from("suppliers").select("id, name").order("name"),
    supabase.from("products").select("id, name, model").order("name"),
    supabase.from("stock_movements").select("id, qty, kind, reason, created_at, products(name, model), serial_units(serial)").order("id", { ascending: false }).limit(100),
  ]);
  if (moves.error) throw moves.error;
  return (
    <div className="space-y-5">
      <PageHeader title="Inventory" sub="Receive stock, take units out, and see movement history" />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card><h2 className="mb-3 font-semibold">Receive purchase</h2>
          <ActionForm action={receiveStock} submit="Add to stock" className="grid gap-3 sm:grid-cols-2">
            <Select name="supplier_id" label="Supplier" options={(suppliers.data ?? []).map((s) => [s.id, s.name])} />
            <Field name="invoice_no" label="Supplier invoice no." required />
            <Select name="product_id" label="Product" options={(products.data ?? []).map((p) => [p.id, `${p.name} (${p.model})`])} />
            <Field name="unit_cost" label="Cost per unit" type="number" min="0" required />
            <Field name="warranty" label="Company warranty (months)" type="number" min="0" defaultValue="12" />
            <label className="col-span-full text-sm font-medium">Serial numbers, one per line
              <textarea name="serials" rows={3} required className="mt-1.5 w-full rounded-lg border border-line bg-card p-3 text-sm" /></label>
          </ActionForm>
        </Card>
        <Card><h2 className="mb-3 font-semibold">Damaged, display or return to supplier</h2>
          <ActionForm action={removeUnit} submit="Remove from stock" className="grid gap-3">
            <Field name="serial" label="Serial number" required />
            <Select name="status" label="Move to" options={[["damaged", "Damaged"], ["display", "Display item"], ["returned_to_supplier", "Returned to supplier"]]} />
            <Field name="reason" label="Reason" required />
          </ActionForm>
        </Card>
      </div>
      <Table head={["Date", "Product", "Serial", "Type", "Qty", "Reason"]} empty={!moves.data.length}>
        {moves.data.map((m) => {
          const p = one(m.products as unknown as { name: string; model: string });
          return <tr key={m.id}><td>{day(m.created_at)}</td><td>{p?.name} <span className="text-muted">{p?.model}</span></td><td>{one(m.serial_units as unknown as { serial: string })?.serial}</td><td className="capitalize">{m.kind.replace("_", " ")}</td><td className={m.qty < 0 ? "text-danger" : "text-gold"}>{m.qty}</td><td className="text-muted">{m.reason}</td></tr>;
        })}
      </Table>
    </div>
  );
}
