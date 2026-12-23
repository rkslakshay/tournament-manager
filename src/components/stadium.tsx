import type { CSSProperties } from "react";

/** Where cameras go off in the stands. */
const FLASHES = [
  [905, 380],
  [1322, 330],
  [640, 470],
  [1108, 440],
  [388, 362],
  [1238, 452],
  [796, 360],
] as const;

/**
 * The ground the home page opens on: stands, floodlights and a pitch. Drawn, so it is sharp at any
 * size and weighs next to nothing. By day in light mode, by night in dark mode.
 */
export function Stadium({ className = "" }: { className?: string }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 1440 720"
      preserveAspectRatio="xMidYMax slice"
      className={`stadium pointer-events-none absolute inset-0 h-full w-full ${className}`}
    >
      <defs>
        <linearGradient id="st-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--sky-top)" />
          <stop offset="0.62" stopColor="var(--sky-low)" />
        </linearGradient>
        <linearGradient id="st-beam" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff3d0" stopOpacity="0.42" />
          <stop offset="1" stopColor="#fff3d0" stopOpacity="0" />
        </linearGradient>
        <radialGradient id="st-glow">
          <stop offset="0" stopColor="#fff6dc" stopOpacity="0.9" />
          <stop offset="1" stopColor="#fff6dc" stopOpacity="0" />
        </radialGradient>
        <pattern id="st-crowd" width="54" height="26" patternUnits="userSpaceOnUse">
          <g fill="var(--crowd)">
            <circle cx="4" cy="5" r="2.1" />
            <circle cx="16" cy="6" r="2.1" />
            <circle cx="37" cy="4" r="2.1" />
            <circle cx="48" cy="6" r="2.1" />
            <circle cx="10" cy="17" r="2.1" />
            <circle cx="31" cy="18" r="2.1" />
            <circle cx="43" cy="17" r="2.1" />
          </g>
          <circle cx="27" cy="6" r="2.1" fill="var(--crowd-lit)" />
          <circle cx="21" cy="18" r="2.1" fill="var(--crowd-lit)" opacity="0.6" />
        </pattern>
        <clipPath id="st-pitch">
          <path d="M0 512Q720 470 1440 512V720H0Z" />
        </clipPath>
      </defs>

      <rect width="1440" height="720" fill="url(#st-sky)" />

      {/* Masts stand behind the roof. */}
      {[212, 1228].map((x) => (
        <g key={x} className="far" style={{ "--by": "110px" } as CSSProperties}>
          <path d={`M${x} 118V330`} stroke="var(--steel)" strokeWidth="7" />
          <rect x={x - 52} y="66" width="104" height="60" rx="5" fill="var(--steel)" />
          {[0, 1, 2].flatMap((row) =>
            [0, 1, 2, 3, 4].map((col) => (
              <circle
                key={`${row}-${col}`}
                cx={x - 40 + col * 20}
                cy={78 + row * 18}
                r="6"
                fill="var(--lamp)"
              />
            )),
          )}
        </g>
      ))}

      {/* Upper tier, lower tier, and the roof over both. */}
      <g className="far" style={{ "--by": "60px" } as CSSProperties}>
        <path d="M0 246Q720 356 1440 246V372Q720 462 0 372Z" fill="var(--stand)" />
        <path d="M0 246Q720 356 1440 246V372Q720 462 0 372Z" fill="url(#st-crowd)" />
        <path d="M0 388Q720 478 1440 388V520Q720 500 0 520Z" fill="var(--stand-low)" />
        <path d="M0 388Q720 478 1440 388V520Q720 500 0 520Z" fill="url(#st-crowd)" />
        <path d="M0 372Q720 462 1440 372V389Q720 479 0 389Z" fill="var(--rail)" />
        <path d="M0 206Q720 332 1440 206V246Q720 356 0 246Z" fill="var(--roof)" />
        <path d="M0 246Q720 356 1440 246" fill="none" stroke="#d4af62" strokeWidth="2.5" />
        {FLASHES.map(([x, y], i) => (
          <path
            key={x}
            d={`M${x} ${y - 13}l3 10 10 3-10 3-3 10-3-10-10-3 10-3Z`}
            fill="#fff"
            className="stadium-flash"
            style={{ "--i": i } as CSSProperties}
          />
        ))}
      </g>

      <g clipPath="url(#st-pitch)">
        <rect y="460" width="1440" height="260" fill="var(--pitch)" />
        {/* Mown stripes that meet at one point far behind the ground. */}
        {[-9, -7, -5, -3, -1, 1, 3, 5, 7].map((i) => (
          <path
            key={i}
            d={`M${720 + i * 74} 470L${720 + (i + 1) * 74} 470L${720 + (i + 1) * 190} 720L${720 + i * 190} 720Z`}
            fill="var(--stripe)"
          />
        ))}
        <g fill="none" stroke="var(--chalk)" strokeWidth="3.5">
          <path pathLength={1} className="animate-draw" d="M-20 536Q720 494 1460 536" />
          <path pathLength={1} className="animate-draw" d="M720 515V720" />
          <ellipse
            pathLength={1}
            className="animate-draw"
            style={{ "--i": 8 } as CSSProperties}
            cx="720"
            cy="640"
            rx="250"
            ry="62"
          />
          <path d="M1130 526L1290 720M1318 531L1500 640" />
          <path d="M310 526L150 720M122 531L-60 640" />
        </g>
      </g>

      <g className="stadium-lights">
        {[212, 1228].map((x) => (
          <g key={x} style={{ transformOrigin: `${x}px 96px` }}>
            <path
              d={
                x < 720 ? "M160 96L264 96L1080 720L300 720Z" : "M1176 96L1280 96L1140 720L360 720Z"
              }
              fill="url(#st-beam)"
            />
            <ellipse cx={x} cy="96" rx="170" ry="120" fill="url(#st-glow)" />
          </g>
        ))}
      </g>
    </svg>
  );
}
