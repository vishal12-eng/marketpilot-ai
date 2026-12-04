"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { MarketPilotLogo } from "@/components/brand/logo";

function ResetPasswordForm() {
  const router = useRouter();
  const params = useSearchParams();
  const token = params.get("token") || "";

  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to reset password.");
        return;
      }
      setDone(true);
      setTimeout(() => router.push("/login"), 1200);
    } catch {
      setError("Network error.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="mx-auto w-full max-w-md my-10 rounded-[26px] border border-[#DCE5D5] bg-white p-7 sm:p-9">
      <h1 className="font-display text-2xl font-bold text-[#101410]">
        Choose a new password
      </h1>
      {error && (
        <div className="mt-4 rounded-xl bg-[#C75C55]/10 px-4 py-3 text-sm text-[#C75C55]">
          {error}
        </div>
      )}
      {done ? (
        <div className="mt-4 rounded-xl bg-[#EDF3E5] px-4 py-3 text-sm text-[#08482D]">
          Password updated. Redirecting to login...
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <input
            type="password"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="New password (min 8 chars)"
            className="w-full rounded-xl border border-[#DCE5D5] bg-[#F5F8EF]/50 px-3.5 py-2.5 text-sm"
          />
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-full bg-[#08482D] py-3 text-sm font-semibold text-white hover:bg-[#063822]"
          >
            {loading ? "Updating..." : "Reset Password"}
          </button>
        </form>
      )}
    </main>
  );
}

export default function ResetPasswordPage() {
  return (
    <div className="min-h-screen bg-[#F5F8EF] flex flex-col justify-between px-4 py-8">
      <div className="mx-auto w-full max-w-md flex items-center justify-between">
        <MarketPilotLogo />
        <Link href="/login" className="text-sm font-medium text-[#08482D] hover:underline">
          Log in
        </Link>
      </div>
      <Suspense fallback={<div className="text-center text-sm">Loading...</div>}>
        <ResetPasswordForm />
      </Suspense>
      <div />
    </div>
  );
}
