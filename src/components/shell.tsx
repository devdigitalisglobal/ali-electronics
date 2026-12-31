"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { useTheme } from "next-themes";
import { LayoutDashboard, LogOut, Menu, Moon, Package, Search } from "lucide-react";
import { signOut } from "@/app/login/actions";
import { cn } from "@/lib/utils";

const links = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/products", label: "Products", icon: Package },
];

export function Shell({ name, role, children }: { name: string; role: string; children: React.ReactNode }) {
  const path = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const { resolvedTheme, setTheme } = useTheme();
  return (
    <div className="flex min-h-screen">
      <aside className={cn("flex shrink-0 flex-col bg-navy text-white transition-all", collapsed ? "w-16" : "w-16 md:w-60")}>
        <div className="flex h-16 items-center justify-center px-3 text-sm font-semibold tracking-[0.2em] text-gold">
          <span className={cn(collapsed ? "" : "md:hidden")}>AE</span>
          {!collapsed && <span className="hidden md:inline">ALI ELECTRONICS</span>}
        </div>
        <nav className="flex-1 space-y-1 px-2">
          {links.map(({ href, label, icon: Icon }) => (
            <Link key={href} href={href} title={label}
              className={cn("flex h-11 items-center gap-3 rounded-lg px-3 text-sm transition", path === href ? "bg-white/10 text-gold" : "text-white/70 hover:bg-white/5")}>
              <Icon className="size-5 shrink-0" />
              {!collapsed && <span className="hidden md:inline">{label}</span>}
            </Link>
          ))}
        </nav>
        <form action={signOut} className="p-2">
          <button className="flex h-11 w-full items-center gap-3 rounded-lg px-3 text-sm text-white/70 hover:bg-white/5" title="Sign out">
            <LogOut className="size-5" />{!collapsed && <span className="hidden md:inline">Sign out</span>}
          </button>
        </form>
      </aside>
      <div className="min-w-0 flex-1">
        <header className="flex h-16 items-center gap-3 border-b border-line bg-card px-4">
          <button aria-label="Toggle sidebar" className="hidden md:block" onClick={() => setCollapsed(!collapsed)}><Menu className="size-5" /></button>
          <form action="/products" className="relative max-w-md flex-1">
            <Search className="absolute left-3 top-3 size-4 text-muted" />
            <input name="q" aria-label="Search products" placeholder="Search products or scan a barcode" className="h-10 w-full rounded-lg border border-line bg-bg pl-9 pr-3 text-sm outline-none focus:border-gold" />
          </form>
          <button aria-label="Toggle dark mode" className="ml-auto" onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}><Moon className="size-5" /></button>
          <div className="hidden text-right sm:block">
            <p className="text-sm font-medium leading-tight">{name}</p>
            <p className="text-xs capitalize text-muted">{role}</p>
          </div>
        </header>
        <main className="p-4 md:p-8">{children}</main>
      </div>
    </div>
  );
}
