"use client";
import { startTransition, useActionState, useState } from "react";
import { ArrowRight, Crown, Eye, EyeOff, Lock, Mail, Store, User } from "lucide-react";
import { signIn } from "./actions";

const box = "h-14 w-full rounded-xl border border-white/15 bg-white/5 pl-12 pr-12 text-base text-white outline-none transition placeholder:text-white/35 focus:border-[#d2ae5a] focus:bg-white/10 autofill:shadow-[inset_0_0_0_100px_#16233d] autofill:[-webkit-text-fill-color:#fff]";
export type LoginRole = "admin" | "manager" | "salesman";
const roles = [["admin", "Admin", Crown], ["manager", "Branch manager", Store], ["salesman", "Staff", User]] as const;

export function LoginForm({ last }: { last: LoginRole }) {
  const [error, action, pending] = useActionState(signIn, null);
  const [show, setShow] = useState(false);
  return (
    // Submitted by hand so that a refused sign in keeps the email and the choice.
    <form className="space-y-6" onSubmit={(e) => { e.preventDefault(); const data = new FormData(e.currentTarget); startTransition(() => action(data)); }}>
      <fieldset><legend className="text-base font-medium">Sign in as</legend>
        <div className="mt-1.5 grid grid-cols-3 gap-2">{roles.map(([value, label, Icon]) => (
          <label key={value} className="flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-1 py-3 text-center text-sm font-medium leading-tight text-white/70 transition hover:border-[#d2ae5a]/60 has-checked:border-[#d2ae5a] has-checked:bg-[#d2ae5a]/15 has-checked:text-[#e8cd85] has-focus-visible:outline-2 has-focus-visible:outline-[#d2ae5a]">
            <input type="radio" name="role" value={value} defaultChecked={value === last} className="sr-only" /><Icon className="size-5" />{label}</label>
        ))}</div>
      </fieldset>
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
