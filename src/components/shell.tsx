"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useTheme } from "next-themes";
import { BarChart3, Boxes, ChevronLeft, ChevronRight, LayoutDashboard, LogOut, Moon, Package, ReceiptText, Search, Settings, ShieldCheck, ShoppingCart, Truck, UserCog, Users, Wallet, Warehouse } from "lucide-react";
import { signOut } from "@/app/login/actions";
import { cn } from "@/lib/utils";

const all = ["admin", "manager", "salesman"], staff = ["admin", "manager"];
const links = [
  ["/dashboard", "Dashboard", LayoutDashboard, all], ["/pos", "New sale", ShoppingCart, all], ["/sales", "Invoices", ReceiptText, all],
  ["/products", "Products", Package, all], ["/inventory", "Inventory", Boxes, staff], ["/suppliers", "Suppliers", Warehouse, ["admin"]],
  ["/customers", "Customers", Users, all], ["/deliveries", "Deliveries", Truck, all], ["/warranty", "Warranty", ShieldCheck, all],
  ["/expenses", "Expenses & cash", Wallet, staff], ["/reports", "Reports", BarChart3, staff], ["/staff", "Staff logins", UserCog, ["admin"]], ["/settings", "Settings", Settings, ["admin"]],
] as const;

export function Shell({ name, role, children }: { name: string; role: string; children: React.ReactNode }) {
  const path = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const { resolvedTheme, setTheme } = useTheme();
  // A collapsed sidebar opens over the page while the mouse is on it.
  const [peek, setPeek] = useState(false);
  const narrow = collapsed && !peek;
  const search = useRef<HTMLInputElement>(null);
  // Pressing "/" anywhere outside a text box jumps to the search bar.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "/" || (e.target as HTMLElement).closest("input, textarea, select")) return;
      e.preventDefault();
      search.current?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  // Narrow sidebar (collapsed, or on a phone): the name sits under its icon.
  const item = narrow ? "flex-col justify-center gap-1 px-1 py-2 [@media(max-height:850px)]:gap-0 [@media(max-height:850px)]:py-0.5" : "flex-col justify-center gap-1 px-1 py-2 md:h-10 md:flex-row md:justify-start md:gap-3 md:px-3 md:py-0";
  const label = narrow ? "text-center text-[10px] leading-tight" : "text-center text-[10px] leading-tight md:text-left md:text-sm";
  return (
    <div className="flex min-h-screen">
      <div className={cn("no-print w-[5.5rem] shrink-0 transition-all duration-200", !collapsed && "md:w-64")}>
        <aside onPointerEnter={(e) => e.pointerType === "mouse" && collapsed && setPeek(true)} onPointerLeave={() => setPeek(false)}
          className={cn("sticky top-0 z-30 flex h-screen flex-col overflow-hidden bg-gradient-to-b from-navy to-[#0d2348] text-white transition-all duration-200 dark:to-[#0a1530]", narrow ? "w-[5.5rem]" : "w-[5.5rem] md:w-64", peek && "shadow-2xl")}>
          <div className={cn("flex shrink-0 items-center justify-center gap-1 py-4 [@media(max-height:850px)]:py-2", narrow ? "flex-col" : "flex-col md:flex-row md:px-3")}>
            <Link href="/dashboard" title="Go to dashboard" className="flex min-w-0 items-center gap-3 transition hover:opacity-80">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-[#e8cd85] to-[#b8933f] text-sm font-bold text-[#0b1d3a]">AE</span>
              <span className={cn("hidden whitespace-nowrap text-sm font-semibold tracking-[0.12em]", !narrow && "md:inline")}>ALI ELECTRONICS</span>
            </Link>
            <button type="button" aria-label={collapsed ? "Keep sidebar open" : "Collapse sidebar"} title={collapsed ? "Keep sidebar open" : "Collapse sidebar"}
              onClick={() => { setCollapsed(!collapsed); setPeek(false); }}
              className={cn("hidden size-7 shrink-0 place-items-center rounded-lg text-white/60 transition hover:bg-white/10 hover:text-gold md:grid", !narrow && "md:ml-auto")}>
              {collapsed ? <ChevronRight className="size-5" /> : <ChevronLeft className="size-5" />}
            </button>
          </div>
        <nav className="flex-1 space-y-1 overflow-y-auto px-2 [scrollbar-width:none] [@media(max-height:850px)]:space-y-0">
          {links.filter((l) => (l[3] as readonly string[]).includes(role)).map(([href, text, Icon]) => (
            <Link key={href} href={href} title={text}
              className={cn("flex items-center rounded-xl border-l-2 transition", item, path.startsWith(href) ? "border-gold bg-white/10 text-gold" : "border-transparent text-white/70 hover:bg-white/5 hover:text-white")}>
              <Icon className="size-[18px] shrink-0" /><span className={label}>{text.replace(" & cash", "")}</span>
            </Link>
          ))}
        </nav>
        <form action={signOut} className="p-2 [@media(max-height:850px)]:py-1">
          <button className={cn("flex w-full items-center rounded-xl text-white/70 hover:bg-white/5 hover:text-white", item)} title="Sign out"><LogOut className="size-[18px]" /><span className={label}>Sign out</span></button>
        </form>
        </aside>
      </div>
      <div className="min-w-0 flex-1">
        <header className="no-print sticky top-0 z-10 grid h-[4.5rem] grid-cols-[minmax(0,1fr)_auto] items-center gap-3 md:grid-cols-[minmax(0,1fr)_minmax(0,40rem)_minmax(max-content,1fr)] border-b border-line bg-card/85 px-4 backdrop-blur">
          <div className="hidden md:block" />
          <form action="/products" role="search" className="group flex h-12 w-full min-w-0 items-center gap-2 rounded-2xl border border-line bg-card p-1.5 shadow-[0_8px_24px_-16px_rgb(0_0_0/.5)] transition focus-within:border-gold focus-within:ring-4 focus-within:ring-gold/15">
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-[#0b1d3a] to-[#1b4173] text-[#e2c478]"><Search className="size-4" /></span>
            <input ref={search} name="q" type="search" aria-label="Search products" placeholder="Search products, models or scan a barcode" className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted" />
            <kbd className="hidden rounded-md border border-line px-2 py-0.5 text-xs text-muted group-focus-within:hidden lg:inline">/</kbd>
            <button className="hidden h-9 rounded-xl bg-gradient-to-r from-[#e2c478] to-[#b8933f] px-5 text-sm font-semibold text-[#0b1d3a] transition hover:brightness-110 sm:block">Search</button>
          </form>
          <div className="flex items-center justify-end gap-3">
          <button aria-label="Toggle dark mode" className="rounded-full border border-line p-2" onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}><Moon className="size-4" /></button>
          <span className="grid size-9 place-items-center rounded-full bg-gold/20 text-sm font-semibold text-gold">{name.charAt(0)}</span>
          <div className="hidden text-right sm:block"><p className="text-sm font-medium leading-tight">{name}</p><p className="text-xs capitalize text-muted">{role === "manager" ? "Branch manager" : role}</p></div>
          </div>
        </header>
        <main className="mx-auto max-w-[1400px] p-4 md:p-8">{children}</main>
      </div>
    </div>
  );
}
