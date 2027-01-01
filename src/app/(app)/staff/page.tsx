import { Check, KeyRound, UserCog, UserPlus, X } from "lucide-react";
import { PageHeader, Section } from "@/components/ui";
import { requireProfile } from "@/lib/supabase/server";
import { dayTime } from "@/lib/utils";
import { AddStaff, StaffCard } from "./forms";

type Row = { id: string; full_name: string; email: string; role: string; active: boolean; must_change_password: boolean; last_sign_in_at: string | null };
const can = ["Sales, bills and the sales report, without profit", "Stock, and how many pieces arrived", "Deliveries, warranty claims and customers", "Selling prices, expenses and daily cash"];
const cannot = ["Suppliers and their details", "Purchase prices and stock value", "Profit and loss", "Staff logins and settings"];

export default async function Staff() {
  const { supabase } = await requireProfile(["admin"]);
  const { data, error } = await supabase.rpc("staff_list");
  if (error) throw error;
  const ready = !!process.env.SUPABASE_SECRET_KEY;
  return (
    <div className="space-y-5">
      <PageHeader title="Staff logins" sub="Give your branch manager and salesmen their own login" icon={<UserCog />} />
      {!ready && (
        <div role="alert" className="flex gap-3 rounded-2xl border border-gold/50 bg-gold/10 p-4 text-sm"><KeyRound className="size-5 shrink-0 text-gold" />
          <div><p className="font-semibold">One step is left before you can add logins</p><p className="mt-1 text-muted">In Supabase, open Project Settings, then API Keys, and copy the secret key. In Vercel, open this project, then Settings, then Environment Variables, and add it with the name SUPABASE_SECRET_KEY. Then redeploy. Never send this key to anyone.</p></div></div>
      )}
      <div className="grid items-start gap-5 xl:grid-cols-[380px_minmax(0,1fr)]">
        <div className="space-y-5">
          <Section title="Add a login" sub="They choose their own password at the first sign in" icon={<UserPlus />}><AddStaff ready={ready} /></Section>
          <Section title="What a branch manager sees" icon={<UserCog />}>
            <ul className="space-y-2 text-sm">{can.map((t) => <li key={t} className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0 text-emerald-500" />{t}</li>)}{cannot.map((t) => <li key={t} className="flex gap-2 text-muted"><X className="mt-0.5 size-4 shrink-0 text-danger" /><span><span className="sr-only">Cannot see: </span>{t}</span></li>)}</ul>
          </Section>
        </div>
        <div className="grid gap-4 lg:grid-cols-2">{(data as Row[]).map(({ last_sign_in_at, ...m }) => <StaffCard key={m.id} ready={ready} member={{ ...m, lastSeen: last_sign_in_at && dayTime(last_sign_in_at) }} />)}</div>
      </div>
    </div>
  );
}
