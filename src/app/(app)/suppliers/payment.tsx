"use client";
import { useState, useTransition } from "react";
import { AlertTriangle } from "lucide-react";
import type { Result } from "@/components/action-form";
import { Button, Field, Select } from "@/components/ui";
import { addSupplierPayment } from "@/lib/actions";
import { pkr } from "@/lib/utils";

export function PaymentForm({ suppliers }: { suppliers: { id: string; name: string; owed: number }[] }) {
  const [id, setId] = useState("");
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState("cash");
  const [result, setResult] = useState<Result>(null);
  const [pending, start] = useTransition();
  const supplier = suppliers.find((s) => s.id === id);
  const owed = Math.max(0, supplier?.owed ?? 0);
  const extra = supplier ? Number(amount) - owed : 0;

  function save() {
    start(async () => {
      const form = new FormData();
      form.set("supplier_id", id); form.set("amount", amount); form.set("method", method);
      const r = await addSupplierPayment(null, form);
      setResult(r);
      if (r?.ok) setAmount("");
    });
  }
  return (
    <form className="grid gap-3 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); save(); }}>
      <Select label="Supplier" value={id} onChange={(e) => { setId(e.target.value); setResult(null); }} options={[["", "Choose supplier"], ...suppliers.map((s): [string, string] => [s.id, s.name])]} />
      <Select label="Method" value={method} onChange={(e) => setMethod(e.target.value)} options={[["cash", "Cash"], ["bank", "Bank"], ["card", "Card"], ["wallet", "Wallet"]]} />
      <Field label="Amount" type="number" min="0.01" step="0.01" required value={amount} aria-invalid={extra > 0} className={extra > 0 ? "border-danger focus:border-danger" : undefined} onChange={(e) => { setAmount(e.target.value); setResult(null); }} />
      {supplier && <div className="rounded-xl bg-bg p-3 text-sm"><p className="text-xs text-muted">You owe now</p><p className="text-lg font-bold tabular-nums">{pkr(owed)}</p>
        {extra <= 0 && Number(amount) > 0 && <p className="text-xs text-muted">{pkr(owed - Number(amount))} left after this payment</p>}</div>}
      {extra > 0 && (
        <div role="alert" className="rise col-span-full flex gap-3 rounded-2xl border border-rose-500/40 bg-rose-500/10 p-4 text-sm">
          <AlertTriangle className="size-5 shrink-0 text-danger" />
          <div><p className="font-semibold text-danger">This is {pkr(extra)} extra</p>
            <p className="mt-0.5">{owed > 0 ? `You owe ${supplier?.name} only ${pkr(owed)}. Lower the amount to save this payment.` : `You owe ${supplier?.name} nothing, so no payment is needed.`}</p></div>
        </div>
      )}
      <div className="col-span-full flex items-center gap-3">
        <Button disabled={pending || !supplier || !(Number(amount) > 0) || extra > 0}>{pending ? "Saving…" : "Record payment"}</Button>
        {result?.error && <p role="alert" className="text-sm text-danger">{result.error}</p>}
        {result?.ok && <p role="status" className="text-sm font-semibold text-gold">{result.ok}</p>}
      </div>
    </form>
  );
}
