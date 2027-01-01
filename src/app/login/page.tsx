import { Boxes, ReceiptText, ShieldCheck } from "lucide-react";
import { ProductArt } from "@/components/product-art";
import { cookies } from "next/headers";
import { LoginForm, type LoginRole } from "./form";

const Brand = () => (
  <div className="flex items-center gap-3">
    <span className="grid size-12 place-items-center rounded-2xl bg-gradient-to-br from-[#e8cd85] to-[#b8933f] text-lg font-bold text-[#0b1d3a]">AE</span>
    <span className="text-sm font-semibold tracking-[0.3em]">ALI ELECTRONICS</span>
  </div>
);

const notices: Record<string, string> = {
  idle: "You were signed out after 30 minutes without activity.",
  disabled: "This account is not active. Contact your admin.",
};

export default async function Login({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  // The choice made last time on this device.
  const saved = (await cookies()).get("ae_role")?.value;
  const last: LoginRole = saved === "manager" || saved === "salesman" ? saved : "admin";
  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#061126] text-white">
      <div className="pointer-events-none absolute -left-32 -top-40 size-[34rem] rounded-full bg-[#1d4a8f]/40 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-48 right-0 size-[30rem] rounded-full bg-[#d2ae5a]/20 blur-3xl" />
      <div className="relative grid w-full max-w-[1360px] items-center gap-10 p-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,36rem)] lg:p-10">
      <section className="hidden flex-col gap-10 lg:flex">
        <Brand />
        <div className="rise">
          <h1 className="max-w-2xl text-5xl xl:text-6xl font-bold leading-[1.1] tracking-tight">Electronics and home appliances, <span className="bg-gradient-to-r from-[#e8cd85] to-[#b8933f] bg-clip-text text-transparent">managed with care.</span></h1>
          <div className="mt-10 grid max-w-2xl grid-cols-4 gap-3">
            {["Refrigerator", "Air Conditioner", "Washing Machine", "LED TV"].map((c) => (
              <div key={c} className="rounded-2xl border border-white/10 bg-white/5 p-2 backdrop-blur"><ProductArt category={c} brand="" className="h-24 rounded-xl" /><p className="pb-1 text-center text-[11px] text-white/60">{c}</p></div>
            ))}
          </div>
          <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-white/70">
            {[[ReceiptText, "Sales and bills"], [Boxes, "Stock by serial number"], [ShieldCheck, "Warranty tracking"]].map(([Icon, text]) => {
              const I = Icon as typeof Boxes;
              return <li key={text as string} className="flex items-center gap-2"><I className="size-4 text-[#d2ae5a]" />{text as string}</li>;
            })}
          </ul>
        </div>
        <p className="text-sm text-white/40">Staff access only</p>
      </section>
      <section className="flex justify-center">
        <div className="rise w-full max-w-xl rounded-3xl border border-white/10 bg-white/[0.06] p-8 shadow-2xl backdrop-blur-xl sm:p-12">
          <div className="mb-8 lg:hidden"><Brand /></div>
          <h2 className="text-4xl font-semibold">Welcome back</h2>
          <p className="mb-8 mt-3 text-white/60">Sign in to Ali Electronics. Accounts are created by your admin.</p>
          {error && notices[error] && <p className="mb-4 rounded-lg bg-rose-500/15 p-3 text-sm text-rose-200">{notices[error]}</p>}
          <LoginForm last={last} />
        </div>
      </section>
      </div>
    </main>
  );
}
