"use client";
import { useActionState, useState } from "react";
import { ArrowRight, Eye, EyeOff, Lock, Mail } from "lucide-react";
import { signIn } from "./actions";

const box = "h-14 w-full rounded-xl border border-white/15 bg-white/5 pl-12 pr-12 text-base text-white outline-none transition placeholder:text-white/35 focus:border-[#d2ae5a] focus:bg-white/10";

export function LoginForm() {
  const [error, action, pending] = useActionState(signIn, null);
  const [show, setShow] = useState(false);
  return (
    <form action={action} className="space-y-6">
      <label className="block text-base font-medium">Email
        <span className="relative mt-1.5 block"><Mail className="absolute left-4 top-[18px] size-5 text-[#d2ae5a]" /><input className={box} name="email" type="email" autoComplete="username" placeholder="you@example.com" required /></span>
      </label>
      <label className="block text-base font-medium">Password
        <span className="relative mt-1.5 block"><Lock className="absolute left-4 top-[18px] size-5 text-[#d2ae5a]" /><input className={box} name="password" type={show ? "text" : "password"} autoComplete="current-password" placeholder="Your password" required />
          <button type="button" aria-label={show ? "Hide password" : "Show password"} onClick={() => setShow(!show)} className="absolute right-4 top-5 text-white/50">{show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}</button>
        </span>
      </label>
      {error && <p role="alert" className="rounded-lg bg-rose-500/15 p-3 text-sm text-rose-200">{error}</p>}
      <button disabled={pending} className="flex h-14 w-full text-base items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#e2c478] to-[#b8933f] font-semibold text-[#0b1d3a] transition hover:brightness-110 disabled:opacity-60">
        {pending ? "Signing in…" : <>Sign in <ArrowRight className="size-4" /></>}
      </button>
    </form>
  );
}
