"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertCircle, CheckCircle2, Mail, ShieldCheck, User } from "lucide-react";
import { MarketPilotLogo } from "@/components/brand/logo";
import {
  GoogleMark,
  mapAuthError,
  PasswordInput,
} from "@/components/auth/auth-credentials-ui";

function getPasswordStrength(pw: string): {
  score: number;
  label: string;
  color: string;
} {
  if (!pw) return { score: 0, label: "", color: "bg-[#DCE5D5]" };
  let score = 0;
  if (pw.length >= 8) score += 1;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score += 1;
  if (/\d/.test(pw)) score += 1;
  if (/[^A-Za-z0-9]/.test(pw)) score += 1;

  if (score <= 1) return { score: 1, label: "Weak", color: "bg-[#C75C55]" };
  if (score === 2) return { score: 2, label: "Fair", color: "bg-[#D59B39]" };
  if (score === 3) return { score: 3, label: "Good", color: "bg-[#2D8A57]" };
  return { score: 4, label: "Strong", color: "bg-[#08482D]" };
}

function SignupFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const urlError = mapAuthError(searchParams.get("error"));

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [googleAvailable, setGoogleAvailable] = useState<boolean | null>(null);

  const strength = getPasswordStrength(password);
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
    setNotice(null);

    if (fullName.trim().length < 2) {
      setError("Full name must be at least 2 characters.");
      return;
    }
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (confirmPassword && password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: fullName.trim(),
          email: email.trim().toLowerCase(),
          password,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to create account.");
        return;
      }
      if (data.requiresEmailConfirmation) {
        setNotice(
          "Account created! Please check your email inbox to confirm your address before continuing."
        );
        return;
      }
      router.push(data.redirectTo || "/onboarding");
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
          <ShieldCheck className="h-3.5 w-3.5" />
          Start Researching
        </span>
        <span className="text-[11px] font-medium text-[#5E5E61]">
          Free tier • No card required
        </span>
      </div>

      <h1 className="mt-3.5 font-display text-3xl font-bold tracking-tight text-[#101410]">
        Create your account
      </h1>
      <p className="mt-1.5 text-sm text-[#5E5E61]">
        Analyze markets with AI vision, live market feeds, and paper trading.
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

      {notice && (
        <div className="mt-4 rounded-xl border border-[#2D8A57]/30 bg-[#EDF3E5] px-4 py-3 flex items-start gap-2.5 text-xs text-[#08482D]">
          <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{notice}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        <div>
          <label
            htmlFor="fullName"
            className="block text-xs font-semibold text-[#172019] mb-1.5"
          >
            Full name
          </label>
          <div className="relative">
            <User className="h-4 w-4 text-[#5E5E61] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="fullName"
              name="fullName"
              type="text"
              required
              minLength={2}
              autoComplete="name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Alex Mercer"
              className="w-full rounded-xl border border-[#DCE5D5] bg-[#F5F8EF]/50 pl-10 pr-3.5 py-2.5 text-sm text-[#101410] transition-colors focus:border-[#08482D] focus:bg-white focus:outline-none"
            />
          </div>
        </div>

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
              placeholder="alex@example.com"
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
              Password (min 8 characters)
            </label>
            {strength.label && (
              <span className="text-[11px] font-semibold text-[#5E5E61]">
                {strength.label}
              </span>
            )}
          </div>
          <PasswordInput
            id="password"
            name="password"
            value={password}
            onChange={setPassword}
            minLength={8}
            autoComplete="new-password"
          />
          {password.length > 0 && (
            <div className="mt-2 grid grid-cols-4 gap-1.5">
              {[1, 2, 3, 4].map((step) => (
                <div
                  key={step}
                  className={`h-1 rounded-full transition-colors ${
                    strength.score >= step ? strength.color : "bg-[#DCE5D5]"
                  }`}
                />
              ))}
            </div>
          )}
        </div>

        <div>
          <label
            htmlFor="confirmPassword"
            className="block text-xs font-semibold text-[#172019] mb-1.5"
          >
            Confirm password (optional)
          </label>
          <PasswordInput
            id="confirmPassword"
            name="confirmPassword"
            value={confirmPassword}
            onChange={setConfirmPassword}
            required={false}
            autoComplete="new-password"
            placeholder="Re-enter password"
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-full bg-[#08482D] py-3 text-sm font-semibold text-white hover:bg-[#063822] disabled:opacity-60 transition-colors"
        >
          {loading ? "Creating account..." : "Create Account"}
        </button>
      </form>

      <div className="my-5 flex items-center gap-3 text-xs text-[#5E5E61]">
        <span className="h-px flex-1 bg-[#DCE5D5]" />
        <span>or continue with</span>
        <span className="h-px flex-1 bg-[#DCE5D5]" />
      </div>

      <a
        href="/api/auth/google?source=signup"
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
    </main>
  );
}

export default function SignupPage() {
  return (
    <div className="min-h-screen bg-[#F5F8EF] flex flex-col justify-between px-4 py-8">
      <div className="mx-auto w-full max-w-md flex items-center justify-between">
        <MarketPilotLogo />
        <Link
          href="/login"
          className="text-sm font-medium text-[#08482D] hover:underline"
        >
          Log in
        </Link>
      </div>

      <Suspense
        fallback={
          <div className="mx-auto w-full max-w-md my-8 rounded-[26px] border border-[#DCE5D5] bg-white p-9 text-center text-sm text-[#5E5E61]">
            Loading signup...
          </div>
        }
      >
        <SignupFormContent />
      </Suspense>

      <p className="text-center text-xs text-[#5E5E61]">
        Already have an account?{" "}
        <Link href="/login" className="font-semibold text-[#08482D] hover:underline">
          Log in
        </Link>
      </p>
    </div>
  );
}
