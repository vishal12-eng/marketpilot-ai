import Link from "next/link";
import { MarketPilotLogo } from "@/components/brand/logo";

export default function NotFoundPage() {
  return (
    <div className="min-h-screen bg-[#F5F8EF] flex flex-col items-center justify-center px-4 text-center">
      <MarketPilotLogo />
      <h1 className="mt-6 font-display text-4xl font-bold text-[#101410]">
        Page not found
      </h1>
      <p className="mt-2 text-sm text-[#5E5E61]">
        The requested market or workspace view could not be located.
      </p>
      <Link
        href="/"
        className="mt-6 rounded-full bg-[#08482D] px-6 py-2.5 text-sm font-semibold text-white"
      >
        Return Home
      </Link>
    </div>
  );
}
