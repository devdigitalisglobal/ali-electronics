import { AlertTriangle, ArchiveX, Boxes, PackageMinus, PackagePlus, Wallet } from "lucide-react";
import { ActionForm } from "@/components/action-form";
import { Badge, Field, PageHeader, Section, Select, Stats, Table } from "@/components/ui";
import { receiveStock, removeUnit } from "@/lib/actions";
import { requireProfile } from "@/lib/supabase/server";
import { day, one, pkr } from "@/lib/utils";

export default async function Inventory() {
  const { supabase } = await requireProfile(["admin", "manager"]);
  const [suppliers, products, moves, out] = await Promise.all([
    supabase.from("suppliers").select("id, name").order("name"),
    supabase.from("products").select("id, name, model, min_stock, stock_levels(qty), product_costs(purchase_price)").order("name"),
    supabase.from("stock_movements").select("id, qty, kind, reason, created_at, products(name, model), serial_units(serial)").order("id", { ascending: false }).limit(100),
    supabase.from("serial_units").select("id", { count: "exact", head: true }).in("status", ["damaged", "display"]),
  ]);
  if (moves.error) throw moves.error;
  const stock = (products.data ?? []).map((p) => ({ min: p.min_stock, qty: one(p.stock_levels as unknown as { qty: number })?.qty ?? 0, cost: Number(one(p.product_costs as unknown as { purchase_price: number })?.purchase_price ?? 0) }));
  return (
    <div className="space-y-5">
      <PageHeader title="Inventory" sub="Receive stock, take units out, and see movement history" icon={<Boxes />} />
      <Stats items={[
        { label: "Units in stock", value: stock.reduce((t, p) => t + p.qty, 0), icon: <Boxes /> },
        { label: "Stock value", value: pkr(stock.reduce((t, p) => t + p.qty * p.cost, 0)), icon: <Wallet />, tone: "green", hint: "At purchase price" },
        { label: "Low stock", value: stock.filter((p) => p.qty <= p.min).length, icon: <AlertTriangle />, tone: "red" },
        { label: "Damaged or display", value: out.count ?? 0, icon: <ArchiveX />, tone: "violet" },
      ]} />
      <div className="grid gap-4 lg:grid-cols-2">
        <Section title="Receive purchase" sub="Add new units from a supplier" icon={<PackagePlus />}>
          <ActionForm action={receiveStock} submit="Add to stock" className="grid gap-3 sm:grid-cols-2">
            <Select name="supplier_id" label="Supplier" options={(suppliers.data ?? []).map((s) => [s.id, s.name])} />
            <Field name="invoice_no" label="Supplier invoice no." required />
            <Select name="product_id" label="Product" options={(products.data ?? []).map((p) => [p.id, `${p.name} (${p.model})`])} />
            <Field name="unit_cost" label="Cost per unit" type="number" min="0" required />
            <Field name="warranty" label="Company warranty (months)" type="number" min="0" defaultValue="12" />
            <label className="col-span-full text-sm font-medium">Serial numbers, one per line
              <textarea name="serials" rows={3} required className="mt-1.5 w-full rounded-lg border border-line bg-card p-3 text-sm" /></label>
          </ActionForm>
        </Section>
        <Section title="Take a unit out" sub="Damaged, display or return to supplier" icon={<PackageMinus />}>
          <ActionForm action={removeUnit} submit="Remove from stock" className="grid gap-3">
            <Field name="serial" label="Serial number" required />
            <Select name="status" label="Move to" options={[["damaged", "Damaged"], ["display", "Display item"], ["returned_to_supplier", "Returned to supplier"]]} />
            <Field name="reason" label="Reason" required />
          </ActionForm>
        </Section>
      </div>
      <Table title="Movement history" head={["Date", "Product", "Serial", "Type", "Qty", "Reason"]} empty={!moves.data.length}>
        {moves.data.map((m) => {
          const p = one(m.products as unknown as { name: string; model: string });
          return <tr key={m.id}><td>{day(m.created_at)}</td><td>{p?.name} <span className="text-muted">{p?.model}</span></td><td>{one(m.serial_units as unknown as { serial: string })?.serial}</td><td><Badge tone={m.qty < 0 ? "red" : "green"}>{m.kind.replaceAll("_", " ")}</Badge></td><td className="font-bold tabular-nums">{m.qty > 0 ? `+${m.qty}` : m.qty}</td><td className="text-muted">{m.reason}</td></tr>;
        })}
      </Table>
    </div>
  );
}
