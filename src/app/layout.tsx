import type { Metadata } from "next";
import { Caveat, Inter, Inter_Tight } from "next/font/google";
import { getSiteUrl } from "@/lib/env";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-inter",
  display: "swap",
});

const interTight = Inter_Tight({
  subsets: ["latin"],
  weight: ["700"],
  variable: "--font-inter-tight",
  display: "swap",
});

const caveat = Caveat({
  subsets: ["latin"],
  weight: ["600"],
  variable: "--font-caveat",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(getSiteUrl()),
  title: {
    default: "MarketPilot AI — Understand Markets. Discover the Signals.",
    template: "%s | MarketPilot AI",
  },
  description:
    "Analyze prediction markets with AI-powered intelligence, real market data and evidence-based probability insights.",
  openGraph: {
    type: "website",
    siteName: "MarketPilot AI",
    title: "MarketPilot AI — Understand Markets. Discover the Signals.",
    description:
      "AI-powered prediction market research, screenshot vision extraction, live market data, and risk-first probability reports.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${interTight.variable} ${caveat.variable}`}
    >
      <body className="min-h-screen bg-[#F5F8EF] text-[#101410] font-sans antialiased selection:bg-[#DAE7C7] selection:text-[#08482D]">
        {children}
      </body>
    </html>
  );
}
