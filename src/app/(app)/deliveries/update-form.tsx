"use client";
import { startTransition, useActionState, useState } from "react";
import { Button, Field, Select } from "@/components/ui";
import { updateDelivery } from "@/lib/actions";
import { localTime } from "@/lib/utils";
import type { Delivery } from "./card";

const statuses: [string, string][] = [["pending", "Pending"], ["out_for_delivery", "Out for delivery"], ["delivered", "Delivered"], ["installed", "Installed"], ["cancelled", "Cancelled"]];

/** Times start at "now" when a step is reached and can be changed before or after saving. */
export function UpdateForm({ d }: { d: Delivery }) {
  const saved = { assigned: localTime(d.assigned_at), out: localTime(d.out_at), delivered: localTime(d.delivered_at) };
  const [status, setStatus] = useState(d.status);
  const [driver, setDriver] = useState(d.assigned_to ?? "");
  const [times, setTimes] = useState(saved);
  const [state, run, pending] = useActionState(updateDelivery, null);
  const isOut = (s: string) => s === "out_for_delivery" || s === "delivered" || s === "installed";
  const isDone = (s: string) => s === "delivered" || s === "installed";

  function changeStatus(next: string) {
    const now = localTime(new Date());
    setStatus(next);
    setTimes({ ...times,
      out: next === d.status ? saved.out : next === "out_for_delivery" ? now : times.out,
      delivered: next === d.status || isDone(d.status) ? saved.delivered : isDone(next) ? now : "" });
  }
  function changeDriver(name: string) {
    setDriver(name);
    // Never later than a step that already happened, so typing the driver last still saves.
    const earliest = [localTime(new Date()), times.out, times.delivered].filter(Boolean).sort()[0];
    setTimes({ ...times, assigned: name.trim() === (d.assigned_to ?? "") ? saved.assigned : earliest });
  }
  const time = (key: keyof typeof times, name: string, label: string) =>
    <Field label={label} name={name} type="datetime-local" value={times[key]} onChange={(e) => setTimes({ ...times, [key]: e.target.value })} />;
  return (
    <form className="grid gap-3 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); const data = new FormData(e.currentTarget); startTransition(() => run(data)); }}>
      <input type="hidden" name="id" value={d.id} />
      <Select label="Status" name="status" value={status} onChange={(e) => changeStatus(e.target.value)} options={statuses} />
      <Field label="Driver name" name="assigned_to" value={driver} autoComplete="off" onChange={(e) => changeDriver(e.target.value)} />
      {driver.trim() && time("assigned", "assigned_at", "Assigned to driver on")}
      {isOut(status) && time("out", "out_at", "Out for delivery on")}
      {isDone(status) && time("delivered", "delivered_at", "Delivered on")}
      <div className="col-span-full flex items-center gap-3"><Button disabled={pending}>{pending ? "Saving…" : "Save delivery"}</Button>
        {state?.error && <p role="alert" className="text-sm text-danger">{state.error}</p>}</div>
    </form>
  );
}
