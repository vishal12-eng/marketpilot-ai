"use client";

import { useState } from "react";
import Link from "next/link";
import { MarketPilotLogo } from "@/components/brand/logo";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<string | null>(null);
  const [devResetUrl, setDevResetUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setStatus(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Request failed.");
        return;
      }
      setStatus(data.message);
      if (data.devResetUrl) setDevResetUrl(data.devResetUrl);
    } catch {
      setError("Network error.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F5F8EF] flex flex-col justify-between px-4 py-8">
      <div className="mx-auto w-full max-w-md flex items-center justify-between">
        <MarketPilotLogo />
        <Link href="/login" className="text-sm font-medium text-[#08482D] hover:underline">
          Back to login
        </Link>
      </div>

      <main className="mx-auto w-full max-w-md my-10 rounded-[26px] border border-[#DCE5D5] bg-white p-7 sm:p-9">
        <h1 className="font-display text-2xl font-bold text-[#101410]">
          Reset your password
        </h1>
        <p className="mt-1.5 text-sm text-[#5E5E61]">
          Enter your email address and we will issue a secure password reset link.
        </p>

        {error && (
          <div className="mt-4 rounded-xl bg-[#C75C55]/10 px-4 py-3 text-sm text-[#C75C55]">
            {error}
          </div>
        )}
        {status && (
          <div className="mt-4 rounded-xl bg-[#EDF3E5] px-4 py-3 text-sm text-[#08482D] space-y-2">
            <p>{status}</p>
            {devResetUrl && (
              <Link
                href={devResetUrl}
                className="inline-block font-semibold underline"
              >
                Open local reset link
              </Link>
            )}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="w-full rounded-xl border border-[#DCE5D5] bg-[#F5F8EF]/50 px-3.5 py-2.5 text-sm"
          />
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-full bg-[#08482D] py-3 text-sm font-semibold text-white hover:bg-[#063822] disabled:opacity-60"
          >
            {loading ? "Sending..." : "Send Reset Link"}
          </button>
        </form>
      </main>
      <div />
    </div>
  );
}
