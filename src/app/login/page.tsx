import { LoginForm } from "./form";

const notices: Record<string, string> = {
  idle: "You were signed out after 30 minutes without activity.",
  disabled: "This account is not active. Contact your admin.",
};

export default async function Login({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  return (
    <main className="grid min-h-screen lg:grid-cols-2">
      <section className="hidden flex-col justify-between bg-navy p-14 text-white lg:flex">
        <p className="text-sm font-semibold tracking-[0.3em] text-gold">ALI ELECTRONICS</p>
        <div>
          <h1 className="max-w-md text-4xl font-semibold leading-tight">Electronics and home appliances, managed with care.</h1>
          <div className="mt-6 h-px w-24 bg-gold" />
        </div>
        <p className="text-sm text-white/60">Staff access only</p>
      </section>
      <section className="flex items-center justify-center p-6">
        <div className="w-full max-w-sm">
          <p className="mb-8 text-sm font-semibold tracking-[0.3em] text-gold lg:hidden">ALI ELECTRONICS</p>
          <h2 className="text-2xl font-semibold">Sign in to Ali Electronics</h2>
          <p className="mb-8 mt-1 text-sm text-muted">Accounts are created by your admin.</p>
          {error && notices[error] && <p className="mb-4 text-sm text-danger">{notices[error]}</p>}
          <LoginForm />
        </div>
      </section>
    </main>
  );
}
