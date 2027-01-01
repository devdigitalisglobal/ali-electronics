"use client";
import { startTransition, useActionState, useState, useTransition } from "react";
import { Check, Copy, KeyRound } from "lucide-react";
import { Badge, Button, Card, Field, Person, Select } from "@/components/ui";
import { addStaff, resetPassword, setActive, type StaffResult } from "./actions";

export type Member = { id: string; full_name: string; email: string; role: string; active: boolean; must_change_password: boolean; lastSeen: string | null };
export const roleName = (r: string) => (r === "manager" ? "Branch manager" : r === "salesman" ? "Staff" : r);

function Outcome({ result }: { result: StaffResult }) {
  const [copied, setCopied] = useState(false);
  if (!result) return null;
  if (result.error) return <p role="alert" className="text-sm text-danger">{result.error}</p>;
  const { login } = result;
  return (
    <div role="status" className="rise space-y-3 rounded-2xl border border-gold/40 bg-gold/10 p-4 text-sm">
      <p className="font-semibold text-gold">{result.ok}</p>
      {login && <>
        <dl className="grid gap-2 rounded-xl bg-card p-3"><div><dt className="text-xs text-muted">Email</dt><dd className="break-all font-semibold">{login.email}</dd></div><div><dt className="text-xs text-muted">Temporary password</dt><dd className="break-all font-mono text-base font-bold">{login.password}</dd></div></dl>
        <p className="text-muted">Give these to them now. The password is shown only once, and they must choose their own at the first sign in.</p>
        <Button type="button" className="h-10" onClick={async () => { await navigator.clipboard.writeText(`Email: ${login.email}\nTemporary password: ${login.password}\nSign in: ${location.origin}/login`); setCopied(true); }}>{copied ? <Check className="size-4" /> : <Copy className="size-4" />}{copied ? "Copied" : "Copy login"}</Button>
      </>}
    </div>
  );
}

export function AddStaff({ ready }: { ready: boolean }) {
  const [result, run, pending] = useActionState(addStaff, null);
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); const data = new FormData(e.currentTarget); startTransition(() => run(data)); }}>
      <fieldset disabled={!ready || pending} className="grid gap-3 disabled:opacity-60">
        <Field name="name" label="Full name" autoComplete="off" required />
        <Field name="email" label="Email they will sign in with" type="email" autoComplete="off" required />
        <Select name="role" label="Role" options={[["manager", "Branch manager"], ["salesman", "Staff (salesman)"]]} />
        <Button className="w-full">{pending ? "Creating…" : "Create login"}</Button>
      </fieldset>
      <Outcome key={result?.login?.password} result={result} />
    </form>
  );
}

export function StaffCard({ member: m, ready }: { member: Member; ready: boolean }) {
  const [result, setResult] = useState<StaffResult>(null);
  const [asking, setAsking] = useState(false);
  const [pending, start] = useTransition();
  const act = (f: () => Promise<StaffResult>) => { setAsking(false); setResult(null); start(async () => setResult(await f())); };
  const small = "inline-flex h-9 items-center gap-2 rounded-lg border border-line px-3 text-sm font-medium transition hover:border-gold disabled:opacity-50";
  return (
    <Card className="space-y-4 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <Person name={m.full_name} sub={<span className="break-all">{m.email}</span>} />
        <span className="flex flex-wrap gap-1.5"><Badge tone={m.role === "admin" ? "gold" : m.role === "manager" ? "blue" : "violet"}>{roleName(m.role)}</Badge><Badge tone={!m.active ? "red" : m.must_change_password ? "muted" : "green"}>{!m.active ? "Switched off" : m.must_change_password ? "Has not set a password" : "Active"}</Badge></span>
      </div>
      <p className="text-xs text-muted">{m.lastSeen ? `Last signed in ${m.lastSeen}` : "Never signed in"}</p>
      {m.role !== "admin" && (asking ? (
        <div className="flex flex-wrap items-center gap-2 text-sm"><span className="mr-auto">The old password stops working. Reset it?</span>
          <button type="button" className={small} onClick={() => act(() => resetPassword(m.id))}>Yes, reset</button><button type="button" className={small} onClick={() => setAsking(false)}>Cancel</button></div>
      ) : (
        <div className="flex flex-wrap gap-2">
          <button type="button" className={small} disabled={pending || !ready} onClick={() => setAsking(true)}><KeyRound className="size-4 text-gold" />Reset password</button>
          <button type="button" className={`${small} ${m.active ? "text-danger" : ""}`} disabled={pending} onClick={() => act(() => setActive(m.id, !m.active))}>{m.active ? "Switch off login" : "Switch on login"}</button>
        </div>
      ))}
      <Outcome key={result?.login?.password} result={result} />
    </Card>
  );
}
