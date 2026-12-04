"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { MarketPilotLogo } from "@/components/brand/logo";
import type { AuthUser, ExperienceLevel } from "@/types/domain";

const EXPERIENCE_LEVELS: ExperienceLevel[] = ["Beginner", "Intermediate", "Advanced"];
const PLATFORMS = ["Polymarket", "Kalshi"] as const;
const INTERESTS = [
  "Politics",
  "Economics",
  "Technology",
  "Sports",
  "Finance",
  "Science",
  "Other",
] as const;

export function OnboardingWizard({ user }: { user: AuthUser }) {
  const router = useRouter();
  const [fullName, setFullName] = useState(user.fullName || "");
  const [username, setUsername] = useState(
    user.username || user.email.split("@")[0].replace(/[^a-zA-Z0-9_]/g, "_")
  );
  const [country, setCountry] = useState(user.country || "United States");
  const [experienceLevel, setExperienceLevel] = useState<ExperienceLevel>(
    user.experienceLevel || "Beginner"
  );
  const [preferredPlatforms, setPreferredPlatforms] = useState<string[]>(
    user.preferredPlatforms.length ? user.preferredPlatforms : ["Polymarket", "Kalshi"]
  );
  const [interests, setInterests] = useState<string[]>(
    user.interests.length ? user.interests : ["Economics", "Technology"]
  );
  const [focus, setFocus] = useState<"balanced" | "conservative" | "data-heavy">("balanced");
  const [requireHighConfidence, setRequireHighConfidence] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  function toggleArray(list: string[], value: string, setter: (v: string[]) => void) {
    if (list.includes(value)) {
      if (list.length === 1) return;
      setter(list.filter((i) => i !== value));
    } else {
      setter([...list, value]);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const res = await fetch("/api/onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName,
          username,
          country,
          experienceLevel,
          preferredPlatforms,
          interests,
          researchPreferences: {
            focus,
            emailDigest: true,
            requireHighConfidence,
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to save onboarding details.");
        return;
      }
      router.push("/dashboard");
      router.refresh();
    } catch {
      setError("Network error while saving profile.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F5F8EF] px-4 py-8 sm:py-12">
      <div className="mx-auto max-w-2xl">
        <div className="flex items-center justify-between mb-8">
          <MarketPilotLogo />
          <span className="rounded-full bg-[#DAE7C7] px-3 py-1 text-xs font-semibold text-[#08482D]">
            Research Profile Setup
          </span>
        </div>

        <form
          onSubmit={handleSubmit}
          className="rounded-[28px] border border-[#DCE5D5] bg-white p-7 sm:p-10 space-y-7"
        >
          <div>
            <h1 className="font-display text-3xl font-bold tracking-tight text-[#101410]">
              Tailor your intelligence workspace
            </h1>
            <p className="mt-1.5 text-sm text-[#5E5E61]">
              Tell MarketPilot AI which prediction platforms, categories, and risk
              guardrails you prefer.
            </p>
          </div>

          {error && (
            <div className="rounded-xl bg-[#C75C55]/10 px-4 py-3 text-sm text-[#C75C55]">
              {error}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-[#172019] mb-1.5">
                Full name
              </label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full rounded-xl border border-[#DCE5D5] bg-[#F5F8EF]/50 px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#172019] mb-1.5">
                Username
              </label>
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full rounded-xl border border-[#DCE5D5] bg-[#F5F8EF]/50 px-3.5 py-2.5 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#172019] mb-1.5">
              Country
            </label>
            <input
              type="text"
              required
              value={country}
              onChange={(e) => setCountry(e.target.value)}
              className="w-full rounded-xl border border-[#DCE5D5] bg-[#F5F8EF]/50 px-3.5 py-2.5 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#172019] mb-2">
              Experience level
            </label>
            <div className="grid grid-cols-3 gap-2.5">
              {EXPERIENCE_LEVELS.map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setExperienceLevel(lvl)}
                  className={`rounded-xl border px-3 py-2.5 text-sm font-medium transition-colors ${
                    experienceLevel === lvl
                      ? "border-[#08482D] bg-[#08482D] text-white"
                      : "border-[#DCE5D5] bg-[#F5F8EF] text-[#101410] hover:bg-[#EDF3E5]"
                  }`}
                >
                  {lvl}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#172019] mb-2">
              Preferred market platforms
            </label>
            <div className="flex flex-wrap gap-2.5">
              {PLATFORMS.map((p) => {
                const active = preferredPlatforms.includes(p);
                return (
                  <button
                    key={p}
                    type="button"
                    onClick={() => toggleArray(preferredPlatforms, p, setPreferredPlatforms)}
                    className={`rounded-full border px-4 py-2 text-sm font-medium transition-colors ${
                      active
                        ? "border-[#08482D] bg-[#DAE7C7] text-[#08482D]"
                        : "border-[#DCE5D5] bg-white text-[#5E5E61]"
                    }`}
                  >
                    {p}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#172019] mb-2">
              Main research interests
            </label>
            <div className="flex flex-wrap gap-2">
              {INTERESTS.map((topic) => {
                const active = interests.includes(topic);
                return (
                  <button
                    key={topic}
                    type="button"
                    onClick={() => toggleArray(interests, topic, setInterests)}
                    className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                      active
                        ? "border-[#08482D] bg-[#08482D] text-white"
                        : "border-[#DCE5D5] bg-[#F5F8EF] text-[#5E5E61]"
                    }`}
                  >
                    {topic}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="rounded-2xl bg-[#F5F8EF] border border-[#DCE5D5] p-4 space-y-3">
            <p className="text-xs font-semibold text-[#172019]">Research preferences</p>
            <div className="grid sm:grid-cols-3 gap-2">
              {(["balanced", "conservative", "data-heavy"] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setFocus(mode)}
                  className={`rounded-xl border px-3 py-2 text-xs font-semibold capitalize ${
                    focus === mode
                      ? "border-[#08482D] bg-white text-[#08482D]"
                      : "border-[#DCE5D5] bg-transparent text-[#5E5E61]"
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>
            <label className="flex items-center gap-2.5 text-xs text-[#5E5E61] cursor-pointer">
              <input
                type="checkbox"
                checked={requireHighConfidence}
                onChange={(e) => setRequireHighConfidence(e.target.checked)}
                className="accent-[#08482D]"
              />
              Default to PASS when supporting sources are thin or resolution rules are ambiguous
            </label>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-full bg-[#08482D] py-3.5 text-sm font-semibold text-white hover:bg-[#063822] disabled:opacity-60 transition-colors"
          >
            {saving ? "Saving workspace..." : "Complete Setup & Enter Dashboard"}
          </button>
        </form>
      </div>
    </div>
  );
}
