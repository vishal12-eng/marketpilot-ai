"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { MarketPilotLogo } from "@/components/brand/logo";

function VerifyContent() {
  const params = useSearchParams();
  const token = params.get("token");
  const [status, setStatus] = useState<"idle" | "verifying" | "verified" | "error">(
    token ? "verifying" : "idle"
  );
  const [message, setMessage] = useState<string>("");

  useEffect(() => {
    if (!token) return;
    fetch("/api/auth/verify-email", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
    })
      .then((r) => r.json().then((d) => ({ ok: r.ok, d })))
      .then(({ ok, d }) => {
        if (ok) {
          setStatus("verified");
          setMessage("Your email has been verified.");
        } else {
          setStatus("error");
          setMessage(d.error || "Verification link invalid.");
        }
      })
      .catch(() => {
        setStatus("error");
        setMessage("Unable to verify token.");
      });
  }, [token]);

  return (
    <main className="mx-auto w-full max-w-md my-10 rounded-[26px] border border-[#DCE5D5] bg-white p-8 text-center">
      <h1 className="font-display text-2xl font-bold text-[#101410]">
        Email Verification
      </h1>
      <p className="mt-3 text-sm text-[#5E5E61]">
        {status === "verifying" && "Verifying your token..."}
        {status === "verified" && message}
        {status === "error" && message}
        {status === "idle" &&
          "Open the verification link provided after signup or request a new link from Settings."}
      </p>
      <Link
        href="/dashboard"
        className="mt-6 inline-flex rounded-full bg-[#08482D] px-6 py-2.5 text-sm font-semibold text-white"
      >
        Go to Dashboard
      </Link>
    </main>
  );
}

export default function VerifyEmailPage() {
  return (
    <div className="min-h-screen bg-[#F5F8EF] flex flex-col justify-between px-4 py-8">
      <div className="mx-auto w-full max-w-md">
        <MarketPilotLogo />
      </div>
      <Suspense fallback={<div className="text-center text-sm">Loading...</div>}>
        <VerifyContent />
      </Suspense>
      <div />
    </div>
  );
}
