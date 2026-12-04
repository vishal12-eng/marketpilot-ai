"use client";

import { useState } from "react";
import Link from "next/link";
import { RefreshCw, ShieldCheck } from "lucide-react";

interface AdminUserRow {
  id: string;
  email: string;
  role: string;
  isSuspended: boolean;
  emailVerified: boolean;
  fullName: string;
  plan: string;
  subscriptionStatus: string;
  createdAt: string;
}

export function AdminClient({
  totals,
  initialUsers,
  auditLogs,
  usageRecords,
  health,
}: {
  totals: { users: number; analyses: number; markets: number; aiRequests24h: number };
  initialUsers: AdminUserRow[];
  auditLogs: Array<Record<string, unknown>>;
  usageRecords: Array<Record<string, unknown>>;
  health: {
    database: string;
    aiConfigured: boolean;
    aiMode: string | null;
    aiModel: string;
    stripeConfigured: boolean;
  };
}) {
  const [users, setUsers] = useState(initialUsers);
  const [syncMsg, setSyncMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function toggleSuspend(u: AdminUserRow) {
    setBusy(true);
    try {
      const next = !u.isSuspended;
      const res = await fetch("/api/admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "update_user",
          targetUserId: u.id,
          isSuspended: next,
        }),
      });
      if (res.ok) {
        setUsers((prev) =>
          prev.map((x) => (x.id === u.id ? { ...x, isSuspended: next } : x))
        );
      }
    } finally {
      setBusy(false);
    }
  }

  async function changePlan(u: AdminUserRow, plan: "free" | "pro" | "premium") {
    setBusy(true);
    try {
      const res = await fetch("/api/admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "update_user",
          targetUserId: u.id,
          plan,
        }),
      });
      if (res.ok) {
        setUsers((prev) => prev.map((x) => (x.id === u.id ? { ...x, plan } : x)));
      }
    } finally {
      setBusy(false);
    }
  }

  async function syncProviders() {
    setBusy(true);
    setSyncMsg(null);
    try {
      const res = await fetch("/api/admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "sync_providers" }),
      });
      const data = await res.json();
      if (res.ok && data.syncResult) {
        setSyncMsg(
          `Synced ${data.syncResult.syncedCount} market(s) (Polymarket: ${data.syncResult.polymarket.connected ? "OK" : "Disconnected"}, Kalshi: ${data.syncResult.kalshi.connected ? "OK" : "Disconnected"}).`
        );
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-[#08482D]" />
          <span className="text-xs font-semibold text-[#08482D]">
            Protected Admin Console
          </span>
        </div>

        <div className="flex gap-2.5">
          <button
            type="button"
            onClick={syncProviders}
            disabled={busy}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#08482D] px-4 py-2 text-xs font-semibold text-white"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${busy ? "animate-spin" : ""}`} />
            Check Provider Health
          </button>
          <Link
            href="/dashboard"
            className="rounded-full border border-[#DCE5D5] bg-white px-4 py-2 text-xs font-semibold"
          >
            Back to Workspace
          </Link>
        </div>
      </div>

      {syncMsg && (
        <div className="rounded-xl bg-[#EDF3E5] px-4 py-3 text-xs text-[#08482D]">
          {syncMsg}
        </div>
      )}

      {/* System Health & Totals */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-[#DCE5D5] bg-white p-5">
          <p className="text-xs text-[#5E5E61]">Registered Users</p>
          <p className="mt-1 font-display text-3xl font-bold">{totals.users}</p>
        </div>
        <div className="rounded-2xl border border-[#DCE5D5] bg-white p-5">
          <p className="text-xs text-[#5E5E61]">Total AI Analyses</p>
          <p className="mt-1 font-display text-3xl font-bold">{totals.analyses}</p>
        </div>
        <div className="rounded-2xl border border-[#DCE5D5] bg-white p-5">
          <p className="text-xs text-[#5E5E61]">Synced Markets</p>
          <p className="mt-1 font-display text-3xl font-bold">{totals.markets}</p>
        </div>
        <div className="rounded-2xl border border-[#DCE5D5] bg-white p-5">
          <p className="text-xs text-[#5E5E61]">AI Requests (24h)</p>
          <p className="mt-1 font-display text-3xl font-bold">{totals.aiRequests24h}</p>
        </div>
      </div>

      <div className="rounded-2xl border border-[#DCE5D5] bg-white p-5 flex flex-wrap gap-4 text-xs">
        <span>
          Database: <strong className="uppercase">{health.database}</strong>
        </span>
        <span>
          AI Provider:{" "}
          <strong>
            {health.aiConfigured ? `${health.aiMode} (${health.aiModel})` : "Unconfigured"}
          </strong>
        </span>
        <span>
          Stripe:{" "}
          <strong>{health.stripeConfigured ? "Configured" : "Disabled"}</strong>
        </span>
      </div>

      {/* User Management */}
      <div className="rounded-[24px] border border-[#DCE5D5] bg-white p-6 overflow-x-auto">
        <h2 className="font-display text-lg font-bold mb-4">User &amp; Plan Management</h2>
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-[#DCE5D5] text-[#5E5E61]">
              <th className="py-2 pr-4">Email</th>
              <th className="py-2 pr-4">Role</th>
              <th className="py-2 pr-4">Plan</th>
              <th className="py-2 pr-4">Status</th>
              <th className="py-2">Actions</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id} className="border-b border-[#DCE5D5]/60">
                <td className="py-3 pr-4 font-medium">{u.email}</td>
                <td className="py-3 pr-4 capitalize">{u.role}</td>
                <td className="py-3 pr-4">
                  <select
                    value={u.plan}
                    onChange={(e) =>
                      changePlan(u, e.target.value as "free" | "pro" | "premium")
                    }
                    className="rounded-lg border border-[#DCE5D5] bg-[#F5F8EF] px-2 py-1 text-xs"
                  >
                    <option value="free">free</option>
                    <option value="pro">pro</option>
                    <option value="premium">premium</option>
                  </select>
                </td>
                <td className="py-3 pr-4">
                  {u.isSuspended ? (
                    <span className="text-[#C75C55] font-semibold">Suspended</span>
                  ) : (
                    <span className="text-[#2D8A57] font-semibold">Active</span>
                  )}
                </td>
                <td className="py-3">
                  {u.role !== "admin" && (
                    <button
                      type="button"
                      onClick={() => toggleSuspend(u)}
                      disabled={busy}
                      className="rounded-full border border-[#DCE5D5] px-3 py-1 text-[11px] font-semibold hover:bg-[#EDF3E5]"
                    >
                      {u.isSuspended ? "Unsuspend" : "Suspend"}
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Audit Logs & AI Request Telemetry */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-[24px] border border-[#DCE5D5] bg-white p-6 space-y-3">
          <h2 className="font-display text-lg font-bold">Audit Logs</h2>
          <div className="max-h-72 overflow-y-auto space-y-2 text-xs">
            {auditLogs.map((log) => (
              <div
                key={String(log.id)}
                className="rounded-xl bg-[#F5F8EF] px-3 py-2 flex items-center justify-between gap-2"
              >
                <span className="font-semibold text-[#08482D]">
                  {String(log.action)}
                </span>
                <span className="text-[#5E5E61]" suppressHydrationWarning>
                  {String(log.created_at).replace("T", " ").slice(0, 19)} UTC
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-[24px] border border-[#DCE5D5] bg-white p-6 space-y-3">
          <h2 className="font-display text-lg font-bold">AI &amp; Usage Telemetry</h2>
          <div className="max-h-72 overflow-y-auto space-y-2 text-xs">
            {usageRecords.length === 0 ? (
              <p className="text-[#5E5E61]">No AI requests logged yet.</p>
            ) : (
              usageRecords.map((u) => (
                <div
                  key={String(u.id)}
                  className="rounded-xl bg-[#F5F8EF] px-3 py-2 flex items-center justify-between gap-2"
                >
                  <span>
                    <strong>{String(u.action_type)}</strong> • {String(u.status)}
                  </span>
                  <span className="text-[#5E5E61]">
                    {String(u.latency_ms)}ms
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
