"use client";
import { useActionState } from "react";
import { Button, Card, Field } from "@/components/ui";
import { changePassword } from "./actions";

export default function ChangePassword() {
  const [error, action, pending] = useActionState(changePassword, null);
  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <Card className="w-full max-w-sm">
        <h1 className="text-xl font-semibold">Set your own password</h1>
        <p className="mb-6 mt-1 text-sm text-muted">12 or more characters with upper and lowercase letters, a number and a symbol.</p>
        <form action={action} className="space-y-4">
          <Field label="New password" name="password" type="password" autoComplete="new-password" required />
          <Field label="Repeat password" name="confirm" type="password" autoComplete="new-password" required />
          {error && <p role="alert" className="text-sm text-danger">{error}</p>}
          <Button className="w-full" disabled={pending}>{pending ? "Saving…" : "Save password"}</Button>
        </form>
      </Card>
    </main>
  );
}
