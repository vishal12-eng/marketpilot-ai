export function HandwrittenAnnotations() {
  return (
    <div
      className="pointer-events-none absolute inset-0 hidden lg:block max-w-6xl mx-auto"
      aria-hidden="true"
    >
      {/* Top-left annotation */}
      <div className="absolute left-6 top-24 -rotate-6">
        <p className="anim-note-fade font-hand text-2xl font-semibold text-[#08482D]">
          Find your next signal
        </p>
        <svg
          width="92"
          height="54"
          viewBox="0 0 92 54"
          fill="none"
          className="ml-8 mt-1"
        >
          <path
            d="M8 6 C 28 24, 52 26, 78 44"
            stroke="#08482D"
            strokeWidth="2"
            strokeLinecap="round"
            pathLength={1}
            className="anim-svg-draw"
          />
          <path
            d="M68 44 L 80 45 L 76 34"
            stroke="#08482D"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            pathLength={1}
            className="anim-svg-draw"
          />
        </svg>
      </div>

      {/* Top-right annotation */}
      <div className="absolute right-8 top-28 rotate-3 text-right">
        <p className="anim-note-fade font-hand text-2xl font-semibold text-[#08482D]">
          AI-powered insights
        </p>
        <svg
          width="88"
          height="52"
          viewBox="0 0 88 52"
          fill="none"
          className="mr-8 ml-auto mt-1"
        >
          <path
            d="M78 6 C 56 20, 34 26, 12 44"
            stroke="#08482D"
            strokeWidth="2"
            strokeLinecap="round"
            pathLength={1}
            className="anim-svg-draw"
          />
          <path
            d="M22 44 L 10 45 L 14 33"
            stroke="#08482D"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            pathLength={1}
            className="anim-svg-draw"
          />
        </svg>
      </div>

      {/* Bottom-left annotation near carousel */}
      <div className="absolute left-12 bottom-10 -rotate-3">
        <svg
          width="74"
          height="42"
          viewBox="0 0 74 42"
          fill="none"
          className="ml-12 mb-0.5"
        >
          <path
            d="M10 34 C 24 18, 44 12, 64 8"
            stroke="#08482D"
            strokeWidth="2"
            strokeLinecap="round"
            pathLength={1}
            className="anim-svg-draw"
          />
          <path
            d="M56 4 L 66 8 L 59 16"
            stroke="#08482D"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            pathLength={1}
            className="anim-svg-draw"
          />
        </svg>
        <p className="anim-note-fade font-hand text-2xl font-semibold text-[#08482D]">
          Know the probability
        </p>
      </div>

      {/* Bottom-right annotation near carousel */}
      <div className="absolute right-10 bottom-10 rotate-2 text-right">
        <svg
          width="76"
          height="44"
          viewBox="0 0 76 44"
          fill="none"
          className="mr-12 ml-auto mb-0.5"
        >
          <path
            d="M64 34 C 48 16, 30 12, 10 8"
            stroke="#08482D"
            strokeWidth="2"
            strokeLinecap="round"
            pathLength={1}
            className="anim-svg-draw"
          />
          <path
            d="M19 4 L 9 8 L 16 16"
            stroke="#08482D"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            pathLength={1}
            className="anim-svg-draw"
          />
        </svg>
        <p className="anim-note-fade font-hand text-2xl font-semibold text-[#08482D]">
          Research before deciding
        </p>
      </div>
    </div>
  );
}
