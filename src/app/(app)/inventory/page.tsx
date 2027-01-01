import { AlertTriangle, ArchiveX, Boxes, PackageCheck, PackageMinus, PackagePlus, Wallet } from "lucide-react";
import { Badge, PageHeader, Section, Stats, Table } from "@/components/ui";
import { fetchAll, requireProfile } from "@/lib/supabase/server";
import { day, isoDay, one, pkr } from "@/lib/utils";
import { ReceivePurchase } from "./receive";
import { StockList } from "./stock-list";
import { TakeOut } from "./take-out";

type Named = { name: string };
type Arrival = { arrived_on: string; product_id: string; name: string; model: string; pieces: number; in_stock: number };
export default async function Inventory() {
  const { supabase, profile } = await requireProfile(["admin", "manager"]);
  // The database gives a manager no suppliers, purchases or costs, so those parts are left out.
  const admin = profile.role === "admin";
  const [suppliers, rows, moves, out, bought, arrived] = await Promise.all([
    supabase.from("suppliers").select("id, name").order("name"),
    fetchAll((from, to) => supabase.from("products").select("id, name, model, sku, barcode, active, min_stock, brands(name), categories(name), stock_levels(qty), product_costs(purchase_price)").order("name").order("id").range(from, to)),
    supabase.from("stock_movements").select("id, qty, kind, reason, ref_id, created_at, product_id, products(name, model), serial_units(serial, purchase_items(purchases(suppliers(name))))").order("id", { ascending: false }).limit(100),
    supabase.from("serial_units").select("id", { count: "exact", head: true }).in("status", ["damaged", "display"]),
    supabase.from("purchases").select("id, invoice_no, purchased_on, total, suppliers(name), purchase_items(qty, products(name, model))").order("purchased_on", { ascending: false }).limit(30),
    admin ? { data: [], error: null } : supabase.rpc("stock_arrivals"),
  ]);
  for (const r of [suppliers, moves, out, bought, arrived]) if (r.error) throw r.error;
  const products = rows.map((p) => ({
    id: p.id, name: p.name, model: p.model, sku: p.sku, barcode: p.barcode, active: p.active, min: p.min_stock,
    brand: one(p.brands as unknown as Named)?.name ?? "", category: one(p.categories as unknown as Named)?.name ?? "",
    qty: one(p.stock_levels as unknown as { qty: number })?.qty ?? 0, cost: admin ? Number(one(p.product_costs as unknown as { purchase_price: number })?.purchase_price ?? 0) : null,
  }));
  const arrivals = arrived.data as Arrival[], month = isoDay().slice(0, 7);
  // Movements of units without a serial point at their purchase instead.
  const refs = [...new Set((moves.data ?? []).filter((m) => m.ref_id && m.kind !== "sale").map((m) => m.ref_id as string))];
  const from = refs.length ? await supabase.from("purchases").select("id, suppliers(name)").in("id", refs) : { data: [], error: null };
  if (from.error) throw from.error;
  const supplierOf = new Map(from.data.map((p) => [p.id, one(p.suppliers as unknown as Named)?.name]));
  const left = new Map(products.map((p) => [p.id, p.qty]));
  const arrivalsTable = !admin && (
    <Table title="Stock arrivals" head={["Arrived on", "Product", "Pieces arrived", "Still in stock"]} empty={!arrivals.length}>
      {arrivals.slice(0, 40).map((a) => <tr key={a.arrived_on + a.product_id}><td className="whitespace-nowrap">{day(a.arrived_on)}</td><td className="font-medium">{a.name} <span className="font-normal text-muted">{a.model}</span></td><td><Badge tone="green">{`+${a.pieces}`}</Badge></td><td className="font-bold tabular-nums">{a.in_stock}</td></tr>)}
    </Table>
  );
  return (
    <div className="space-y-5">
      <PageHeader title="Inventory" sub={admin ? "Receive stock, take units out, and see where every unit came from" : "See what stock arrived, how many pieces, and take units out"} icon={<Boxes />} />
      <Stats items={[
        { label: "Units in stock", value: products.reduce((t, p) => t + p.qty, 0), icon: <Boxes /> },
        admin ? { label: "Stock value", value: pkr(products.reduce((t, p) => t + p.qty * (p.cost ?? 0), 0)), icon: <Wallet />, tone: "green", hint: "At purchase price" }
          : { label: "Arrived this month", value: arrivals.filter((a) => a.arrived_on.startsWith(month)).reduce((t, a) => t + a.pieces, 0), icon: <PackageCheck />, tone: "green", hint: "Pieces received" },
        { label: "Low stock", value: products.filter((p) => p.qty <= p.min).length, icon: <AlertTriangle />, tone: "red" },
        { label: "Damaged or display", value: out.count ?? 0, icon: <ArchiveX />, tone: "violet" },
      ]} />
      <div className={`grid items-start gap-4 ${admin ? "xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]" : "xl:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]"}`}>
        {/* The product lists open over the cards, so these two must not clip. */}
        {admin && <Section title="Receive purchase" sub="One supplier, as many products and units as you ordered" icon={<PackagePlus />} className="overflow-visible">
          <ReceivePurchase suppliers={(suppliers.data ?? []).map((s) => [s.id, s.name])} products={products.filter((p) => p.active)} today={isoDay()} />
        </Section>}
        <Section title="Take units out" sub={admin ? "Damaged, display or return to supplier" : "Damaged or display items"} icon={<PackageMinus />} className="overflow-visible"><TakeOut products={products} admin={admin} /></Section>
        {arrivalsTable}
      </div>
      <StockList products={products.filter((p) => p.active || p.qty > 0)} />
      {admin && <Table title="Recent purchases" head={["Date", "Supplier", "Invoice", "Products", "Units", "Total"]} empty={!bought.data?.length}>
        {bought.data?.map((b) => {
          const items = b.purchase_items as unknown as { qty: number; products: { name: string; model: string } }[];
          return (
            <tr key={b.id}><td className="whitespace-nowrap">{day(b.purchased_on)}</td><td className="font-medium">{one(b.suppliers as unknown as Named)?.name}</td><td>{b.invoice_no}</td>
              <td>{items.slice(0, 3).map((i, n) => <span key={n} className="block">{one(i.products)?.name} <span className="text-muted">× {i.qty}</span></span>)}{items.length > 3 && <span className="text-xs text-muted">and {items.length - 3} more</span>}</td>
              <td className="font-bold tabular-nums">{items.reduce((t, i) => t + i.qty, 0)}</td><td className="whitespace-nowrap tabular-nums">{pkr(Number(b.total))}</td></tr>
          );
        })}
      </Table>}
      <Table title="Movement history" head={["Date", "Product", ...(admin ? ["Supplier"] : []), "Serial", "Type", "Units moved", "Stock now", "Reason"]} empty={!moves.data?.length}>
        {moves.data?.map((m) => {
          const p = one(m.products as unknown as { name: string; model: string });
          const u = one(m.serial_units as unknown as { serial: string | null; purchase_items: { purchases: { suppliers: Named } } });
          return <tr key={m.id}><td className="whitespace-nowrap">{day(m.created_at)}</td><td>{p?.name} <span className="text-muted">{p?.model}</span></td>{admin && <td>{one(one(one(u?.purchase_items)?.purchases)?.suppliers)?.name ?? supplierOf.get(m.ref_id ?? "")}</td>}<td>{u?.serial}</td><td><Badge tone={m.qty < 0 ? "red" : "green"}>{m.kind.replaceAll("_", " ")}</Badge></td><td className="whitespace-nowrap font-bold tabular-nums">{Math.abs(m.qty)} {m.qty > 0 ? "in" : "out"}</td><td>{left.get(m.product_id) ? <span className="font-bold tabular-nums">{left.get(m.product_id)}</span> : <Badge tone="red">0 · Out of stock</Badge>}</td><td className="text-muted">{m.reason}</td></tr>;
        })}
      </Table>
    </div>
  );
}
