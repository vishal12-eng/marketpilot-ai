"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { AuthUser } from "@/types/domain";

export function SettingsClient({
  user,
  initialNotifications,
  initialIntegrations,
}: {
  user: AuthUser;
  initialNotifications: Array<Record<string, unknown>>;
  initialIntegrations: Array<Record<string, unknown>>;
}) {
  const router = useRouter();
  const [fullName, setFullName] = useState(user.fullName);
  const [username, setUsername] = useState(user.username || "");
  const [country, setCountry] = useState(user.country);
  const [experienceLevel, setExperienceLevel] = useState(user.experienceLevel);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [notifications, setNotifications] = useState(initialNotifications);
  const [verifyUrl, setVerifyUrl] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setStatusMsg(null);
    const res = await fetch("/api/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fullName,
        username: username || undefined,
        country,
        experienceLevel,
        preferredPlatforms: user.preferredPlatforms,
        interests: user.interests,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Update failed.");
      return;
    }
    setStatusMsg("Profile settings saved.");
    router.refresh();
  }

  async function changePassword(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setStatusMsg(null);
    const res = await fetch("/api/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "password",
        currentPassword,
        newPassword,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Password update failed.");
      return;
    }
    setCurrentPassword("");
    setNewPassword("");
    setStatusMsg("Password updated.");
  }

  async function requestVerification() {
    const res = await fetch("/api/auth/verify-email", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ resend: true }),
    });
    const data = await res.json();
    if (data.verificationUrl) setVerifyUrl(data.verificationUrl);
    else setStatusMsg(data.message || "Verification link generated.");
  }

  async function markAllRead() {
    await fetch("/api/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "mark_notifications_read" }),
    });
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: 1 })));
  }

  async function handleDeleteAccount() {
    if (!window.confirm("Permanently delete your MarketPilot AI account and all saved data?")) {
      return;
    }
    const res = await fetch("/api/settings", { method: "DELETE" });
    if (res.ok) {
      router.push("/");
      router.refresh();
    }
  }

  return (
    <div className="space-y-6">
      {statusMsg && (
        <div className="rounded-xl bg-[#DAE7C7] px-4 py-3 text-xs font-semibold text-[#08482D]">
          {statusMsg}
        </div>
      )}
      {error && (
        <div className="rounded-xl bg-[#C75C55]/10 px-4 py-3 text-xs font-semibold text-[#C75C55]">
          {error}
        </div>
      )}

      {/* Profile */}
      <form
        onSubmit={saveProfile}
        className="rounded-[24px] border border-[#DCE5D5] bg-white p-6 space-y-4"
      >
        <h2 className="font-display text-lg font-bold text-[#101410]">
          Profile &amp; Account
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold mb-1">Full name</label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full rounded-xl border border-[#DCE5D5] bg-[#F5F8EF]/50 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Username</label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full rounded-xl border border-[#DCE5D5] bg-[#F5F8EF]/50 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Country</label>
            <input
              type="text"
              value={country}
              onChange={(e) => setCountry(e.target.value)}
              className="w-full rounded-xl border border-[#DCE5D5] bg-[#F5F8EF]/50 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Experience level</label>
            <select
              value={experienceLevel}
              onChange={(e) =>
                setExperienceLevel(e.target.value as AuthUser["experienceLevel"])
              }
              className="w-full rounded-xl border border-[#DCE5D5] bg-[#F5F8EF]/50 px-3 py-2 text-sm"
            >
              <option value="Beginner">Beginner</option>
              <option value="Intermediate">Intermediate</option>
              <option value="Advanced">Advanced</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <div className="text-xs text-[#5E5E61]">
            Email: <strong>{user.email}</strong> •{" "}
            {user.emailVerified ? (
              <span className="text-[#2D8A57] font-semibold">Verified</span>
            ) : (
              <button
                type="button"
                onClick={requestVerification}
                className="font-semibold text-[#08482D] underline"
              >
                Verify Email
              </button>
            )}
            {verifyUrl && (
              <Link
                href={verifyUrl}
                className="ml-2 inline-flex items-center rounded-full bg-[#DAE7C7] px-3 py-1 text-xs font-semibold text-[#08482D] hover:bg-[#08482D] hover:text-white transition-colors"
              >
                Complete verification →
              </Link>
            )}
          </div>

          <button
            type="submit"
            className="rounded-full bg-[#08482D] px-5 py-2 text-xs font-semibold text-white"
          >
            Save Profile
          </button>
        </div>
      </form>

      {/* Security */}
      <form
        onSubmit={changePassword}
        className="rounded-[24px] border border-[#DCE5D5] bg-white p-6 space-y-4"
      >
        <h2 className="font-display text-lg font-bold text-[#101410]">Security</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <input
            type="password"
            required
            placeholder="Current password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            className="rounded-xl border border-[#DCE5D5] bg-[#F5F8EF]/50 px-3 py-2 text-sm"
          />
          <input
            type="password"
            required
            minLength={8}
            placeholder="New password (min 8 chars)"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            className="rounded-xl border border-[#DCE5D5] bg-[#F5F8EF]/50 px-3 py-2 text-sm"
          />
        </div>
        <button
          type="submit"
          className="rounded-full border border-[#08482D] px-5 py-2 text-xs font-semibold text-[#08482D]"
        >
          Update Password
        </button>
      </form>

      {/* Connected Platforms & Notifications */}
      <div className="grid gap-6 md:grid-cols-2">
        <div className="rounded-[24px] border border-[#DCE5D5] bg-white p-6 space-y-3">
          <h2 className="font-display text-lg font-bold text-[#101410]">
            Connected Platforms
          </h2>
          {initialIntegrations.length === 0 ? (
            <p className="text-xs text-[#5E5E61]">
              Sync Polymarket or Kalshi in Market Explorer to check live connection status.
            </p>
          ) : (
            initialIntegrations.map((i) => (
              <div
                key={String(i.id)}
                className="flex items-center justify-between rounded-xl bg-[#F5F8EF] px-3 py-2 text-xs"
              >
                <span className="capitalize font-semibold">{String(i.provider)}</span>
                <span
                  className={
                    i.status === "connected" ? "text-[#2D8A57]" : "text-[#5E5E61]"
                  }
                >
                  {String(i.status)}
                </span>
              </div>
            ))
          )}
        </div>

        <div className="rounded-[24px] border border-[#DCE5D5] bg-white p-6 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-[#101410]">
              Notifications
            </h2>
            <button
              type="button"
              onClick={markAllRead}
              className="text-xs font-semibold text-[#08482D] hover:underline"
            >
              Mark all read
            </button>
          </div>
          {notifications.length === 0 ? (
            <p className="text-xs text-[#5E5E61]">No notifications yet.</p>
          ) : (
            <div className="space-y-2 max-h-48 overflow-y-auto">
              {notifications.map((n) => (
                <div
                  key={String(n.id)}
                  className="rounded-xl border border-[#DCE5D5] bg-[#F5F8EF]/60 p-2.5 text-xs"
                >
                  <p className="font-semibold text-[#101410]">{String(n.title)}</p>
                  <p className="text-[#5E5E61]">{String(n.body)}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Data Management */}
      <div className="rounded-[24px] border border-[#C75C55]/30 bg-white p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-bold text-[#C75C55]">
            Data Management
          </h2>
          <p className="text-xs text-[#5E5E61]">
            Permanently delete your account, saved markets, analyses, and simulated
            portfolio.
          </p>
        </div>
        <button
          type="button"
          onClick={handleDeleteAccount}
          className="rounded-full bg-[#C75C55] px-5 py-2 text-xs font-semibold text-white"
        >
          Delete Account
        </button>
      </div>
    </div>
  );
}
