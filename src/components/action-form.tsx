"use client";
import { useActionState } from "react";
import { Button } from "@/components/ui";

export type Result = { error?: string; ok?: string } | null;

export function ActionForm({ action, submit, className, children }: {
  action: (prev: Result, form: FormData) => Promise<Result>; submit: string; className?: string; children: React.ReactNode;
}) {
  const [state, run, pending] = useActionState(action, null);
  return (
    <form action={run} className={className}>
      {children}
      <div className="col-span-full flex items-center gap-3">
        <Button disabled={pending}>{pending ? "Saving…" : submit}</Button>
        {state?.error && <p role="alert" className="text-sm text-danger">{state.error}</p>}
        {state?.ok && <p className="text-sm font-semibold text-gold">{state.ok}</p>}
      </div>
    </form>
  );
}
