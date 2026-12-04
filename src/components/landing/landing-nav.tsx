"use client";

import { useState } from "react";
import Link from "next/link";
import { Menu, X } from "lucide-react";
import { MarketPilotLogo } from "@/components/brand/logo";
import type { AuthUser } from "@/types/domain";

const NAV_ITEMS = [
  { label: "Markets", href: "/markets" },
  { label: "AI Analyzer", href: "/dashboard/analyzer" },
  { label: "Features", href: "/#capabilities" },
  { label: "How It Works", href: "/#how-it-works" },
  { label: "Pricing", href: "/#pricing" },
  { label: "About", href: "/#about" },
];

export function LandingNav({ user }: { user: AuthUser | null }) {
  const [open, setOpen] = useState(false);

  return (
    <header className="anim-nav-drop sticky top-0 z-40 border-b border-[#DCE5D5]/80 bg-[#F5F8EF]/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <MarketPilotLogo />

        {/* Desktop center links */}
        <nav className="hidden lg:flex items-center gap-7" aria-label="Primary">
          {NAV_ITEMS.map((item) => (
            <Link
              key={item.label}
              href={item.href}
              className="text-sm font-medium text-[#5E5E61] hover:text-[#08482D] transition-colors"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        {/* Desktop & mobile right CTAs */}
        <div className="flex items-center gap-2.5">
          {user ? (
            <Link
              href="/dashboard"
              className="rounded-full bg-[#08482D] px-4 py-2 text-sm font-medium text-white hover:bg-[#063822] transition-colors"
            >
              Dashboard
            </Link>
          ) : (
            <>
              <Link
                href="/login"
                className="hidden sm:inline-flex rounded-full px-4 py-2 text-sm font-medium text-[#101410] hover:bg-[#EDF3E5] transition-colors"
              >
                Log in
              </Link>
              <Link
                href="/signup"
                className="rounded-full bg-[#08482D] px-4 py-2 text-sm font-medium text-white hover:bg-[#063822] transition-colors"
              >
                Sign up
              </Link>
            </>
          )}

          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            className="inline-flex lg:hidden h-9 w-9 items-center justify-center rounded-full border border-[#DCE5D5] bg-white text-[#101410]"
            aria-label="Toggle navigation menu"
          >
            {open ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {open && (
        <div className="lg:hidden border-t border-[#DCE5D5] bg-[#F5F8EF] px-4 py-4 space-y-2">
          {NAV_ITEMS.map((item) => (
            <Link
              key={item.label}
              href={item.href}
              onClick={() => setOpen(false)}
              className="block rounded-xl px-3 py-2 text-sm font-medium text-[#101410] hover:bg-[#EDF3E5]"
            >
              {item.label}
            </Link>
          ))}
          {!user && (
            <Link
              href="/login"
              onClick={() => setOpen(false)}
              className="block rounded-xl px-3 py-2 text-sm font-medium text-[#08482D] hover:bg-[#EDF3E5]"
            >
              Log in
            </Link>
          )}
        </div>
      )}
    </header>
  );
}
