"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertCircle, CheckCircle2, Lock, Mail } from "lucide-react";
import { MarketPilotLogo } from "@/components/brand/logo";
import {
  GoogleMark,
  mapAuthError,
  PasswordInput,
} from "@/components/auth/auth-credentials-ui";

function LoginFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const urlError = mapAuthError(searchParams.get("error"));

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [googleAvailable, setGoogleAvailable] = useState<boolean | null>(null);

  const displayedError = error ?? urlError;

  useEffect(() => {
    fetch("/api/health")
      .then((r) => r.json())
      .then((d) => {
        setGoogleAvailable(Boolean(d?.capabilities?.googleOAuthConfigured));
      })
      .catch(() => setGoogleAvailable(false));
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const cleanedEmail = email.trim().toLowerCase();
    if (!cleanedEmail || !password) {
      setError("Please enter both your email address and password.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: cleanedEmail, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Invalid email or password.");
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
    <main className="mx-auto w-full max-w-md my-8 rounded-[26px] border border-[#DCE5D5] bg-white p-7 sm:p-9 shadow-[0_12px_36px_-18px_rgba(8,72,45,0.14)]">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#DAE7C7] px-3 py-1 text-xs font-semibold text-[#08482D]">
          <Lock className="h-3 w-3" />
          Secure Sign In
        </span>
        <span className="text-[11px] font-medium text-[#5E5E61]">
          HMAC + TLS Protected
        </span>
      </div>

      <h1 className="mt-3.5 font-display text-3xl font-bold tracking-tight text-[#101410]">
        Log in to MarketPilot AI
      </h1>
      <p className="mt-1.5 text-sm text-[#5E5E61]">
        Access your market analyses, saved contracts, and simulated portfolio.
      </p>

      {displayedError && (
        <div
          role="alert"
          className="mt-4 rounded-xl border border-[#C75C55]/35 bg-[#C75C55]/10 px-4 py-3 flex items-start gap-2.5 text-xs leading-relaxed text-[#C75C55]"
        >
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{displayedError}</span>
        </div>
      )}

      {/* Credentials Section */}
      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        <div>
          <label
            htmlFor="email"
            className="block text-xs font-semibold text-[#172019] mb-1.5"
          >
            Email address
          </label>
          <div className="relative">
            <Mail className="h-4 w-4 text-[#5E5E61] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="email"
              name="email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="analyst@example.com"
              className="w-full rounded-xl border border-[#DCE5D5] bg-[#F5F8EF]/50 pl-10 pr-3.5 py-2.5 text-sm text-[#101410] transition-colors focus:border-[#08482D] focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label
              htmlFor="password"
              className="block text-xs font-semibold text-[#172019]"
            >
              Password
            </label>
            <Link
              href="/forgot-password"
              className="text-xs font-medium text-[#08482D] hover:underline"
            >
              Forgot password?
            </Link>
          </div>
          <PasswordInput
            id="password"
            name="password"
            value={password}
            onChange={setPassword}
            autoComplete="current-password"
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
        <span>or continue with</span>
        <span className="h-px flex-1 bg-[#DCE5D5]" />
      </div>

      <a
        href="/api/auth/google?source=login"
        className="flex w-full items-center justify-center gap-2.5 rounded-full border border-[#DCE5D5] bg-[#F5F8EF] py-2.5 text-sm font-semibold text-[#101410] hover:bg-[#EDF3E5] transition-colors"
      >
        <GoogleMark />
        <span>Continue with Google</span>
      </a>

      {googleAvailable === false && (
        <p className="mt-2.5 text-center text-[11px] text-[#5E5E61]">
          Google OAuth activates automatically once{" "}
          <code className="font-mono text-[10px]">GOOGLE_CLIENT_ID</code> or Supabase
          OAuth is configured.
        </p>
      )}

      <div className="mt-6 rounded-2xl border border-[#DCE5D5] bg-[#F5F8EF]/70 px-4 py-3 flex items-center justify-between gap-2 text-xs">
        <span className="inline-flex items-center gap-1.5 text-[#172019]">
          <CheckCircle2 className="h-3.5 w-3.5 text-[#2D8A57]" />
          New to MarketPilot AI?
        </span>
        <Link href="/signup" className="font-semibold text-[#08482D] hover:underline">
          Create free account →
        </Link>
      </div>
    </main>
  );
}

export default function LoginPage() {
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

      <Suspense
        fallback={
          <div className="mx-auto w-full max-w-md my-8 rounded-[26px] border border-[#DCE5D5] bg-white p-9 text-center text-sm text-[#5E5E61]">
            Loading sign-in...
          </div>
        }
      >
        <LoginFormContent />
      </Suspense>

      <p className="text-center text-xs text-[#5E5E61]">
        Research &amp; educational intelligence only. No real-money execution.
      </p>
    </div>
  );
}
