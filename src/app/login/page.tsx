"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { MarketPilotLogo } from "@/components/brand/logo";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to log in.");
        return;
      }
      router.push(data.redirectTo || "/dashboard");
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F5F8EF] flex flex-col justify-between px-4 py-8">
      <div className="mx-auto w-full max-w-md flex items-center justify-between">
        <MarketPilotLogo />
        <Link
          href="/signup"
          className="text-sm font-medium text-[#08482D] hover:underline"
        >
          Create account
        </Link>
      </div>

      <main className="mx-auto w-full max-w-md my-10 rounded-[26px] border border-[#DCE5D5] bg-white p-7 sm:p-9">
        <span className="inline-block rounded-full bg-[#DAE7C7] px-3 py-1 text-xs font-semibold text-[#08482D]">
          Welcome Back
        </span>
        <h1 className="mt-3 font-display text-3xl font-bold tracking-tight text-[#101410]">
          Log in to MarketPilot AI
        </h1>
        <p className="mt-1.5 text-sm text-[#5E5E61]">
          Access your market analyses, saved contracts, and simulated portfolio.
        </p>

        {error && (
          <div className="mt-4 rounded-xl border border-[#C75C55]/30 bg-[#C75C55]/10 px-4 py-3 text-sm text-[#C75C55]">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label htmlFor="email" className="block text-xs font-semibold text-[#172019] mb-1.5">
              Email address
            </label>
            <input
              id="email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="analyst@example.com"
              className="w-full rounded-xl border border-[#DCE5D5] bg-[#F5F8EF]/50 px-3.5 py-2.5 text-sm text-[#101410] focus:border-[#08482D] focus:outline-none"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="password" className="block text-xs font-semibold text-[#172019]">
                Password
              </label>
              <Link
                href="/forgot-password"
                className="text-xs font-medium text-[#08482D] hover:underline"
              >
                Forgot password?
              </Link>
            </div>
            <input
              id="password"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-xl border border-[#DCE5D5] bg-[#F5F8EF]/50 px-3.5 py-2.5 text-sm text-[#101410] focus:border-[#08482D] focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-full bg-[#08482D] py-3 text-sm font-semibold text-white hover:bg-[#063822] disabled:opacity-60 transition-colors"
          >
            {loading ? "Signing in..." : "Log in"}
          </button>
        </form>

        <div className="my-5 flex items-center gap-3 text-xs text-[#5E5E61]">
          <span className="h-px flex-1 bg-[#DCE5D5]" />
          <span>or</span>
          <span className="h-px flex-1 bg-[#DCE5D5]" />
        </div>

        <a
          href="/api/auth/google"
          className="flex w-full items-center justify-center gap-2 rounded-full border border-[#DCE5D5] bg-[#F5F8EF] py-2.5 text-sm font-semibold text-[#101410] hover:bg-[#EDF3E5] transition-colors"
        >
          Continue with Google
        </a>
      </main>

      <p className="text-center text-xs text-[#5E5E61]">
        Research & educational intelligence only. No real-money execution.
      </p>
    </div>
  );
}
