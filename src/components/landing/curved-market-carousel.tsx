"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import type { DemoCarouselCard } from "@/types/domain";

interface CurvedMarketCarouselProps {
  cards: DemoCarouselCard[];
}

function buildSparklinePath(points: number[], width = 128, height = 34): string {
  if (points.length < 2) return "";
  const min = Math.min(...points) - 4;
  const max = Math.max(...points) + 4;
  const span = Math.max(1, max - min);

  return points
    .map((pt, idx) => {
      const x = (idx / (points.length - 1)) * width;
      const y = height - ((pt - min) / span) * height;
      return `${idx === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
}

export function CurvedMarketCarousel({ cards }: CurvedMarketCarouselProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const cardRefs = useRef<Array<HTMLDivElement | null>>([]);
  const offsetRef = useRef<number>(0);
  const velocityRef = useRef<number>(-0.55); // automatic right-to-left movement
  const draggingRef = useRef<boolean>(false);
  const lastXRef = useRef<number>(0);
  const didDragRef = useRef<boolean>(false);
  const [isDragging, setIsDragging] = useState(false);

  useEffect(() => {
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reducedMotion) {
      velocityRef.current = 0;
    }

    let rafId = 0;
    const baseSpeed = reducedMotion ? 0 : -0.52;

    const tick = () => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const isMobile = vw < 768;

      // Exact Reelmark 1440x1080 cylinder reference scale
      const u = isMobile
        ? Math.max(vw / 780, 0.48)
        : Math.min(vw / 1440, vh / 1080);

      const pitch = 196 * u;
      const totalSpan = cards.length * pitch;
      const containerW = containerRef.current?.clientWidth ?? vw;
      const containerH = containerRef.current?.clientHeight ?? (isMobile ? 250 : 410);

      if (!draggingRef.current) {
        offsetRef.current += velocityRef.current;
        // Smooth deceleration back toward steady cruise speed
        velocityRef.current += (baseSpeed - velocityRef.current) * 0.045;
      }

      // Seamless loop wrap
      if (offsetRef.current <= -totalSpan) {
        offsetRef.current += totalSpan;
      } else if (offsetRef.current >= totalSpan) {
        offsetRef.current -= totalSpan;
      }

      const centerReferenceX = 720 * u;
      const shiftToContainerCenter = containerW / 2 - centerReferenceX;

      for (let i = 0; i < cards.length; i++) {
        const el = cardRefs.current[i];
        if (!el) continue;

        // Wrap each card index around the visible cylinder center
        let t = ((i * pitch + offsetRef.current) % totalSpan + totalSpan) % totalSpan;
        if (t > totalSpan / 2) t -= totalSpan;

        // Outward horizontal curve: x = 720 + t * (1 + 0.083 * (t / 706)^2)
        const tUnits = t / Math.max(u, 0.001);
        const curvedUnits = tUnits * (1 + 0.083 * Math.pow(tUnits / 706, 2));
        const xRef = 720 * u + curvedUnits * u;

        // Normalized distance d = abs(x - 720u) / 706u
        const d = Math.abs(xRef - centerReferenceX) / (706 * u);
        const q = Math.min(d, 1.45);

        // Width: (170 + 48 * d^2)u
        const cardW = (170 + 48 * d * d) * u * (isMobile ? 1.18 : 1);
        // Vertical edge height: (280 + 92 * q^2.6)u
        const rawH = (280 + 92 * Math.pow(q, 2.6)) * u * (isMobile ? 0.88 : 1);
        const cardH = Math.min(rawH, isMobile ? 236 : 400);

        // Vertical center: (687 - 12 * d^2)u mapped inside carousel stage
        const yDelta = -12 * d * d * u;
        const centerY = containerH * 0.52 + yDelta;
        const screenX = xRef + shiftToContainerCenter;

        // Subtle cylinder lean & depth
        const rotateDeg = Math.max(-13, Math.min(13, (tUnits / 706) * 11));
        const zIndex = Math.round(100 - d * 40);
        const opacity = d > 1.38 ? Math.max(0, 1 - (d - 1.38) * 3.5) : 1;

        el.style.width = `${cardW.toFixed(2)}px`;
        el.style.height = `${cardH.toFixed(2)}px`;
        el.style.transform = `translate3d(${(screenX - cardW / 2).toFixed(2)}px, ${(
          centerY -
          cardH / 2
        ).toFixed(2)}px, 0) rotate(${rotateDeg.toFixed(2)}deg)`;
        el.style.zIndex = String(zIndex);
        el.style.opacity = opacity.toFixed(3);
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [cards.length]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    draggingRef.current = true;
    didDragRef.current = false;
    lastXRef.current = e.clientX;
    setIsDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    const dx = e.clientX - lastXRef.current;
    if (Math.abs(dx) > 3) didDragRef.current = true;
    lastXRef.current = e.clientX;
    offsetRef.current += dx;
    velocityRef.current = dx * 0.85;
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    setIsDragging(false);
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore release errors
    }
  };

  return (
    <div className="relative w-full select-none">
      <div
        ref={containerRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        role="region"
        aria-label="Demonstration prediction market carousel"
        className={`relative mx-auto h-[250px] md:h-[390px] w-full overflow-hidden touch-pan-y ${
          isDragging ? "cursor-grabbing" : "cursor-grab"
        }`}
      >
        {cards.map((card, idx) => {
          const sparkPath = buildSparklinePath(card.trendPoints);
          const isReady = card.aiSignal === "AI Signal Ready";

          return (
            <div
              key={card.id}
              ref={(el) => {
                cardRefs.current[idx] = el;
              }}
              className="absolute top-0 left-0 will-change-transform rounded-[22px] border border-[#DCE5D5] bg-white p-3.5 md:p-4 flex flex-col justify-between shadow-[0_8px_24px_-12px_rgba(8,72,45,0.12)]"
            >
              {/* Top pills */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-1.5">
                  <span className="inline-flex items-center rounded-full bg-[#EDF3E5] px-2 py-0.5 text-[10px] font-medium text-[#08482D]">
                    {card.category}
                  </span>
                  <span className="inline-flex items-center rounded-full bg-[#F5F8EF] border border-[#DCE5D5] px-2 py-0.5 text-[9px] font-medium text-[#5E5E61]">
                    Demo Preview
                  </span>
                </div>

                <h3 className="font-display text-[12px] md:text-[13.5px] font-bold leading-snug text-[#101410] line-clamp-3">
                  {card.title}
                </h3>
              </div>

              {/* Sparkline */}
              <div className="my-1 rounded-xl bg-[#F5F8EF] px-2 py-1.5 border border-[#DCE5D5]/70">
                <svg
                  viewBox="0 0 128 34"
                  className="w-full h-7 overflow-visible"
                  aria-hidden="true"
                >
                  <path
                    d={sparkPath}
                    fill="none"
                    stroke="#08482D"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
                <div className="mt-1 flex items-center justify-between text-[10px]">
                  <span className="text-[#5E5E61]">Implied</span>
                  <span className="font-semibold text-[#172019]">
                    {card.impliedProbability}%
                  </span>
                </div>
              </div>

              {/* Prices + AI indicator */}
              <div className="space-y-1.5">
                <div className="grid grid-cols-2 gap-1.5 text-[10.5px]">
                  <div className="rounded-lg bg-[#EDF3E5] px-2 py-1 flex items-center justify-between gap-1">
                    <span className="font-medium text-[#08482D]">YES</span>
                    <span className="font-semibold text-[#101410] tabular-nums">
                      {Math.round(card.yesPrice * 100)}¢
                    </span>
                  </div>
                  <div className="rounded-lg bg-[#F5F8EF] border border-[#DCE5D5] px-2 py-1 flex items-center justify-between gap-1">
                    <span className="font-medium text-[#5E5E61]">NO</span>
                    <span className="font-semibold text-[#101410] tabular-nums">
                      {Math.round(card.noPrice * 100)}¢
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-1.5 text-[9.5px] leading-tight">
                  <span
                    className={`inline-flex items-center gap-1 font-medium whitespace-nowrap truncate ${
                      isReady ? "text-[#2D8A57]" : "text-[#D59B39]"
                    }`}
                  >
                    <span
                      className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                        isReady ? "bg-[#2D8A57]" : "bg-[#D59B39]"
                      }`}
                    />
                    {card.aiSignal}
                  </span>
                  <Link
                    href="/dashboard/analyzer"
                    onClick={(e) => {
                      if (didDragRef.current) e.preventDefault();
                    }}
                    className="shrink-0 whitespace-nowrap font-medium text-[#08482D] hover:underline"
                  >
                    {card.status}
                  </Link>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <p className="mt-2 text-center text-[11px] text-[#5E5E61]">
        Demonstration data for preview only — live markets from Polymarket & Kalshi are synced inside Market Explorer.
      </p>
    </div>
  );
}
