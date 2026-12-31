"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { useTheme } from "next-themes";
import { BarChart3, Boxes, LayoutDashboard, LogOut, Menu, Moon, Package, ReceiptText, Search, Settings, ShieldCheck, ShoppingCart, Truck, Users, Wallet, Warehouse } from "lucide-react";
import { signOut } from "@/app/login/actions";
import { cn } from "@/lib/utils";

const all = ["admin", "manager", "salesman"], staff = ["admin", "manager"];
const links = [
  ["/dashboard", "Dashboard", LayoutDashboard, all], ["/pos", "New sale", ShoppingCart, all], ["/sales", "Invoices", ReceiptText, all],
  ["/products", "Products", Package, all], ["/inventory", "Inventory", Boxes, staff], ["/suppliers", "Suppliers", Warehouse, staff],
  ["/customers", "Customers", Users, all], ["/deliveries", "Deliveries", Truck, all], ["/warranty", "Warranty", ShieldCheck, all],
  ["/expenses", "Expenses & cash", Wallet, staff], ["/reports", "Reports", BarChart3, staff], ["/settings", "Settings", Settings, ["admin"]],
] as const;

export function Shell({ name, role, children }: { name: string; role: string; children: React.ReactNode }) {
  const path = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const { resolvedTheme, setTheme } = useTheme();
  const label = collapsed ? "hidden" : "hidden md:inline";
  return (
    <div className="flex min-h-screen">
      <aside className={cn("sticky top-0 flex h-screen shrink-0 flex-col bg-gradient-to-b from-navy to-[#0d2348] text-white transition-all dark:to-[#0a1530]", collapsed ? "w-16" : "w-16 md:w-64")}>
        <div className="flex h-20 items-center gap-3 px-4">
          <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-gold text-sm font-bold text-[#0b1d3a]">AE</span>
          <span className={cn(label, "text-sm font-semibold tracking-[0.18em]")}>ALI ELECTRONICS</span>
        </div>
        <nav className="flex-1 space-y-1 overflow-y-auto px-2">
          {links.filter((l) => (l[3] as readonly string[]).includes(role)).map(([href, text, Icon]) => (
            <Link key={href} href={href} title={text}
              className={cn("flex h-10 items-center gap-3 rounded-lg border-l-2 px-3 text-sm transition", path.startsWith(href) ? "border-gold bg-white/10 text-gold" : "border-transparent text-white/70 hover:bg-white/5 hover:text-white")}>
              <Icon className="size-[18px] shrink-0" /><span className={label}>{text}</span>
            </Link>
          ))}
        </nav>
        <form action={signOut} className="p-2">
          <button className="flex h-10 w-full items-center gap-3 rounded-lg px-3 text-sm text-white/70 hover:bg-white/5" title="Sign out"><LogOut className="size-[18px]" /><span className={label}>Sign out</span></button>
        </form>
      </aside>
      <div className="min-w-0 flex-1">
        <header className="no-print sticky top-0 z-10 flex h-16 items-center gap-3 border-b border-line bg-card/85 px-4 backdrop-blur">
          <button aria-label="Toggle sidebar" className="hidden md:block" onClick={() => setCollapsed(!collapsed)}><Menu className="size-5" /></button>
          <form action="/products" className="relative max-w-md flex-1">
            <Search className="absolute left-3 top-3 size-4 text-muted" />
            <input name="q" aria-label="Search products" placeholder="Search products or scan a barcode" className="h-10 w-full rounded-full border border-line bg-bg pl-9 pr-3 text-sm outline-none focus:border-gold" />
          </form>
          <button aria-label="Toggle dark mode" className="ml-auto rounded-full border border-line p-2" onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}><Moon className="size-4" /></button>
          <span className="grid size-9 place-items-center rounded-full bg-gold/20 text-sm font-semibold text-gold">{name.charAt(0)}</span>
          <div className="hidden text-right sm:block"><p className="text-sm font-medium leading-tight">{name}</p><p className="text-xs capitalize text-muted">{role}</p></div>
        </header>
        <main className="mx-auto max-w-[1400px] p-4 md:p-8">{children}</main>
      </div>
    </div>
  );
}
