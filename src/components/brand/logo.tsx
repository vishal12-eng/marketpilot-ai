import Link from "next/link";

export function MarketPilotLogo({
  href = "/",
  compact = false,
}: {
  href?: string;
  compact?: boolean;
}) {
  return (
    <Link
      href={href}
      className="inline-flex items-center gap-2.5 group focus:outline-none"
      aria-label="MarketPilot AI Home"
    >
      <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#08482D] text-[#F5F8EF] transition-transform duration-200 group-hover:scale-[1.03]">
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M4.5 16.5C4.5 10.5 9.2 5.5 19.5 4.5C18.5 14.8 13.5 19.5 7.5 19.5C6.2 19.5 5.2 18.6 4.5 16.5Z"
            stroke="#DAE7C7"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M7.5 16.2L11.2 12.6L13.8 14.3L17.4 9.2"
            stroke="#FFFFFF"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
      {!compact && (
        <span className="font-display text-lg font-bold tracking-tight text-[#101410]">
          MarketPilot <span className="text-[#08482D]">AI</span>
        </span>
      )}
    </Link>
  );
}
