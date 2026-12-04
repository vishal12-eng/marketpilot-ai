"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bookmark,
  Bot,
  Camera,
  Compass,
  CreditCard,
  History,
  LayoutDashboard,
  LineChart,
  LogOut,
  Menu,
  Settings,
  ShieldCheck,
  X,
} from "lucide-react";
import { MarketPilotLogo } from "@/components/brand/logo";
import type { AuthUser } from "@/types/domain";

const SIDEBAR_ITEMS = [
  { label: "Overview", href: "/dashboard", icon: LayoutDashboard },
  { label: "AI Analyzer", href: "/dashboard/analyzer", icon: Camera },
  { label: "Explore Markets", href: "/markets", icon: Compass },
  { label: "Saved Markets", href: "/dashboard/saved", icon: Bookmark },
  { label: "Analysis History", href: "/dashboard/history", icon: History },
  { label: "Paper Trading", href: "/dashboard/paper-trading", icon: LineChart },
  { label: "AI Coach", href: "/dashboard/coach", icon: Bot },
  { label: "Subscription", href: "/dashboard/subscription", icon: CreditCard },
  { label: "Settings", href: "/dashboard/settings", icon: Settings },
];

export function DashboardShell({
  user,
  children,
}: {
  user: AuthUser;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
    router.refresh();
  }

  const navContent = (
    <div className="flex h-full flex-col justify-between p-4">
      <div>
        <div className="px-2 pb-5">
          <MarketPilotLogo href="/dashboard" />
        </div>

        <nav className="space-y-1" aria-label="Dashboard Navigation">
          {SIDEBAR_ITEMS.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/dashboard"
                ? pathname === "/dashboard"
                : pathname.startsWith(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                  active
                    ? "bg-[#08482D] text-white"
                    : "text-[#172019] hover:bg-[#EDF3E5]"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}

          {user.role === "admin" && (
            <Link
              href="/admin"
              onClick={() => setMobileOpen(false)}
              className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                pathname.startsWith("/admin")
                  ? "bg-[#08482D] text-white"
                  : "text-[#08482D] hover:bg-[#DAE7C7]/60"
              }`}
            >
              <ShieldCheck className="h-4 w-4 shrink-0" />
              <span>Admin Panel</span>
            </Link>
          )}
        </nav>
      </div>

      <div className="border-t border-[#DCE5D5] pt-4 space-y-3">
        <div className="rounded-xl bg-[#EDF3E5] px-3 py-2.5">
          <p className="text-xs font-semibold text-[#172019] truncate">
            {user.fullName || user.email}
          </p>
          <p className="text-[11px] text-[#5E5E61] capitalize">
            {user.plan} plan • {user.experienceLevel}
          </p>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-[#5E5E61] hover:bg-[#EDF3E5] hover:text-[#101410] transition-colors"
        >
          <LogOut className="h-4 w-4" />
          <span>Log out</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F5F8EF] text-[#172019] flex flex-col lg:flex-row">
      {/* Mobile Header */}
      <div className="lg:hidden flex items-center justify-between border-b border-[#DCE5D5] bg-[#F5F8EF] px-4 py-3 sticky top-0 z-30">
        <MarketPilotLogo href="/dashboard" />
        <button
          type="button"
          onClick={() => setMobileOpen((v) => !v)}
          className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#DCE5D5] bg-white"
          aria-label="Toggle dashboard sidebar"
        >
          {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-40 flex">
          <div className="w-64 bg-white border-r border-[#DCE5D5] h-full overflow-y-auto">
            {navContent}
          </div>
          <div
            className="flex-1 bg-black/20"
            onClick={() => setMobileOpen(false)}
          />
        </div>
      )}

      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 border-r border-[#DCE5D5] bg-white/80 sticky top-0 h-screen overflow-y-auto">
        {navContent}
      </aside>

      {/* Main Content */}
      <main className="flex-1 min-w-0 px-4 py-6 sm:px-8 sm:py-8">
        <div className="mx-auto max-w-6xl">{children}</div>
      </main>
    </div>
  );
}
