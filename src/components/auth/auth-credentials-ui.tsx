"use client";

import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";

export function mapAuthError(code: string | null): string | null {
  if (!code) return null;
  switch (code) {
    case "google_oauth_unconfigured":
    case "google_oauth_requires_supabase":
      return "Google sign-in is not configured on this server yet. Set GOOGLE_CLIENT_ID & GOOGLE_CLIENT_SECRET (or Supabase OAuth) in environment variables, or use email & password below.";
    case "oauth_state_mismatch":
      return "Google sign-in security check expired. Please try again.";
    case "oauth_exchange_failed":
    case "oauth_profile_failed":
    case "oauth_failed":
      return "Google authentication could not be completed. Please try again or use email & password.";
    case "oauth_email_missing":
      return "Google did not return an email address for this account.";
    case "callback_invalid":
      return "Invalid authentication callback parameters.";
    default:
      return decodeURIComponent(code);
  }
}

export function GoogleMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.3 0 6.08-1.09 8.105-2.96l-3.88-3.05c-1.09.74-2.49 1.18-4.225 1.18-3.25 0-6.01-2.19-7-5.14H1.01v3.13C3.03 21.18 7.19 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5 14.03c-.25-.74-.39-1.53-.39-2.34s.14-1.6.39-2.34V6.22H1.01A11.98 11.98 0 0 0 0 11.69c0 1.94.46 3.77 1.01 5.47L5 14.03Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.8 0 3.41.62 4.68 1.83l3.51-3.51C18.07 1.19 15.3 0 12 0 7.19 0 3.03 2.82 1.01 6.91l3.99 3.13c.99-2.95 3.75-5.29 7-5.29Z"
      />
    </svg>
  );
}

export function PasswordInput({
  id,
  name,
  value,
  onChange,
  placeholder,
  autoComplete,
  minLength,
  required = true,
}: {
  id: string;
  name: string;
  value: string;
  onChange: (val: string) => void;
  placeholder?: string;
  autoComplete: string;
  minLength?: number;
  required?: boolean;
}) {
  const [visible, setVisible] = useState(false);

  return (
    <div className="relative">
      <input
        id={id}
        name={name}
        type={visible ? "text" : "password"}
        required={required}
        minLength={minLength}
        autoComplete={autoComplete}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder || "••••••••"}
        className="w-full rounded-xl border border-[#DCE5D5] bg-[#F5F8EF]/50 pl-3.5 pr-11 py-2.5 text-sm text-[#101410] transition-colors focus:border-[#08482D] focus:bg-white focus:outline-none"
      />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? "Hide password" : "Show password"}
        className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-[#5E5E61] hover:bg-[#EDF3E5] hover:text-[#08482D] transition-colors"
      >
        {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
    </div>
  );
}
