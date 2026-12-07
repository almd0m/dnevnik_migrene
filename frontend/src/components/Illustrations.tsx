// Illustrations from the design: isobars, the "N" (low pressure) mark, mountains
// around Podgorica, the moon and the barometer. Colours come from CSS classes
// (f-* = fill, s-* = stroke) so they follow the CSS variables; animations are the
// a-* classes and stop under prefers-reduced-motion.

export function Logo({ size = 30 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 30 30" aria-hidden="true">
      <circle cx="15" cy="15" r="14" className="f-surface" />
      <path
        d="M4 13c4-3 7 2 11-1s7-2 11 1M4 18c4-3 7 2 11-1s7-2 11 1"
        fill="none"
        className="s-accent"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

function Stars({ points }: { points: [number, number, number, number][] }) {
  return (
    <>
      {points.map(([cx, cy, r, delay]) => (
        <circle
          key={`${cx}-${cy}`}
          cx={cx}
          cy={cy}
          r={r}
          className="f-text a-twinkle"
          style={{ animationDelay: `${delay}s` }}
        />
      ))}
    </>
  );
}

function LowMark({ x, y, r }: { x: number; y: number; r: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <circle r={r} className="f-bg s-accent" strokeOpacity=".7" strokeWidth="1.5" />
      <text y={r * 0.36} textAnchor="middle" className="f-accent svg-head" fontWeight="700" fontSize={r}>
        N
      </text>
    </g>
  );
}

/** Welcome screen (mobile): night sky, moon, isobars, clouds, mountains. */
export function NightSceneMobile() {
  return (
    <svg className="night-scene night-scene-mobile m-only" viewBox="0 0 390 380" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <circle cx="296" cy="92" r="52" className="f-accent a-breathe-soft" opacity=".10" />
      <circle cx="296" cy="92" r="24" className="f-text" opacity=".92" />
      <circle cx="307" cy="84" r="21" className="f-bg" />
      <Stars points={[[48, 56, 1.6, 0], [120, 30, 1.2, 1.1], [190, 74, 1.4, 0.5], [232, 28, 1, 2], [356, 168, 1.3, 1.6], [84, 120, 1, 2.6]]} />
      <path d="M-10 150 C 60 120, 120 190, 200 160 S 330 120, 400 150" fill="none" className="s-accent a-flow" strokeOpacity=".35" strokeWidth="1.4" />
      <path d="M-10 186 C 70 160, 130 226, 210 196 S 330 160, 400 190" fill="none" className="s-accent a-flow" strokeOpacity=".25" strokeWidth="1.4" style={{ animationDuration: "28s" }} />
      <path d="M-10 222 C 80 200, 140 262, 220 232 S 330 200, 400 230" fill="none" className="s-accent a-flow" strokeOpacity=".16" strokeWidth="1.4" style={{ animationDuration: "34s" }} />
      <LowMark x={150} y={178} r={17} />
      <g className="a-drift" opacity=".9">
        <ellipse cx="70" cy="104" rx="46" ry="12" className="f-surface-2" />
        <ellipse cx="92" cy="96" rx="26" ry="12" className="f-surface-2" />
      </g>
      <g className="a-drift" style={{ animationDuration: "22s", animationDelay: "-6s" }} opacity=".75">
        <ellipse cx="320" cy="214" rx="54" ry="11" className="f-surface-2" />
        <ellipse cx="300" cy="206" rx="28" ry="11" className="f-surface-2" />
      </g>
      <path d="M0 300 L 60 252 L 104 282 L 168 226 L 222 274 L 270 240 L 330 288 L 390 250 L 390 380 L 0 380 Z" className="f-surface" />
      <path d="M0 330 L 48 304 L 110 326 L 176 290 L 240 322 L 300 296 L 390 330 L 390 380 L 0 380 Z" className="f-mountain" />
      <path d="M0 360 C 90 344, 200 372, 390 352 L 390 380 L 0 380 Z" className="f-bg" />
    </svg>
  );
}

/** Welcome screen (desktop): the same scene in a framed panel. */
export function NightSceneDesktop() {
  return (
    <svg className="night-scene" viewBox="0 0 600 440" aria-hidden="true">
      <circle cx="470" cy="110" r="70" className="f-accent a-breathe-soft" opacity=".1" />
      <circle cx="470" cy="110" r="32" className="f-text" opacity=".92" />
      <circle cx="484" cy="99" r="28" className="f-panel" />
      <Stars points={[[70, 60, 1.8, 0], [180, 40, 1.3, 1.1], [300, 80, 1.5, 0.5], [360, 30, 1.1, 2], [560, 210, 1.4, 1.6], [120, 140, 1.1, 2.6]]} />
      <path d="M-10 180 C 100 140, 190 240, 310 200 S 500 140, 610 180" fill="none" className="s-accent a-flow" strokeOpacity=".35" strokeWidth="1.5" />
      <path d="M-10 226 C 110 190, 200 286, 320 246 S 500 190, 610 226" fill="none" className="s-accent a-flow" strokeOpacity=".24" strokeWidth="1.5" style={{ animationDuration: "30s" }} />
      <path d="M-10 272 C 120 240, 210 330, 330 292 S 500 240, 610 272" fill="none" className="s-accent a-flow" strokeOpacity=".14" strokeWidth="1.5" style={{ animationDuration: "36s" }} />
      <LowMark x={232} y={222} r={22} />
      <g className="a-drift" opacity=".9">
        <ellipse cx="110" cy="110" rx="64" ry="15" className="f-surface-2" />
        <ellipse cx="140" cy="100" rx="34" ry="15" className="f-surface-2" />
      </g>
      <g className="a-drift" style={{ animationDuration: "24s", animationDelay: "-6s" }} opacity=".75">
        <ellipse cx="480" cy="260" rx="70" ry="13" className="f-surface-2" />
        <ellipse cx="456" cy="250" rx="36" ry="13" className="f-surface-2" />
      </g>
      <path d="M0 360 L 80 300 L 150 336 L 240 270 L 320 326 L 400 286 L 480 340 L 600 296 L 600 440 L 0 440 Z" className="f-surface" />
      <path d="M0 400 L 70 368 L 160 394 L 260 350 L 360 388 L 450 360 L 600 400 L 600 440 L 0 440 Z" className="f-mountain" />
    </svg>
  );
}

/** Flowing isobars behind headers (login, onboarding). */
export function IsobarsBackdrop({ className = "" }: { className?: string }) {
  return (
    <svg className={`isobars-backdrop ${className}`} viewBox="0 0 390 200" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <path d="M-10 70 C 80 40, 150 110, 230 80 S 340 40, 400 70" fill="none" className="s-accent a-flow" strokeOpacity=".18" strokeWidth="1.4" />
      <path d="M-10 104 C 90 76, 160 144, 240 114 S 340 80, 400 108" fill="none" className="s-accent a-flow" strokeOpacity=".1" strokeWidth="1.4" style={{ animationDuration: "30s" }} />
    </svg>
  );
}

/** Tall panel on the left of the desktop login / register screens. */
export function AsideScene() {
  return (
    <svg className="aside-scene" viewBox="0 0 640 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <path d="M-10 300 C 120 250, 230 370, 360 320 S 560 250, 650 300" fill="none" className="s-accent a-flow" strokeOpacity=".3" strokeWidth="1.5" />
      <path d="M-10 350 C 130 300, 240 420, 370 370 S 560 300, 650 350" fill="none" className="s-accent a-flow" strokeOpacity=".2" strokeWidth="1.5" style={{ animationDuration: "30s" }} />
      <path d="M-10 400 C 140 350, 250 470, 380 420 S 560 350, 650 400" fill="none" className="s-accent a-flow" strokeOpacity=".12" strokeWidth="1.5" style={{ animationDuration: "36s" }} />
      <g className="a-drift">
        <ellipse cx="160" cy="200" rx="80" ry="16" className="f-surface-2" />
        <ellipse cx="196" cy="188" rx="40" ry="16" className="f-surface-2" />
      </g>
      <path d="M0 760 L 90 690 L 170 730 L 270 650 L 360 716 L 450 670 L 540 730 L 640 680 L 640 900 L 0 900 Z" className="f-surface" />
      <path d="M0 820 L 80 786 L 180 812 L 290 770 L 400 806 L 500 780 L 640 820 L 640 900 L 0 900 Z" className="f-mountain" />
    </svg>
  );
}

/** Barometer with a needle that sweeps in (login). */
export function Barometer({ label = "hPa" }: { label?: string }) {
  return (
    <svg className="barometer" viewBox="0 0 120 120" role="img" aria-label="Barometar">
      <circle cx="60" cy="60" r="52" className="f-surface s-line" strokeWidth="2" />
      <path d="M22 78 A 42 42 0 1 1 98 78" fill="none" className="s-line" strokeWidth="6" strokeLinecap="round" />
      <path d="M22 78 A 42 42 0 0 1 40 26" fill="none" className="s-accent" strokeOpacity=".8" strokeWidth="6" strokeLinecap="round" />
      <text x="60" y="94" textAnchor="middle" className="svg-head f-muted" fontSize="11">
        {label}
      </text>
      <g className="a-needle">
        <path d="M60 60 L60 22" className="s-text" strokeWidth="3" strokeLinecap="round" />
      </g>
      <circle cx="60" cy="60" r="6" className="f-accent" />
    </svg>
  );
}

/** Location card: isobar "map" with a pulsing pin and the chosen name. */
export function MapScene({ name }: { name: string | null }) {
  return (
    <svg className="map-scene" viewBox="0 0 560 300" preserveAspectRatio="xMidYMid slice" role="img" aria-label={name ? `Karta: ${name}` : "Karta"}>
      <path d="M-10 50 C 100 20, 200 100, 320 70 S 500 20, 570 54" fill="none" className="s-line a-flow" strokeWidth="1.5" />
      <path d="M-10 110 C 110 80, 210 160, 330 130 S 500 80, 570 114" fill="none" className="s-line a-flow" strokeWidth="1.5" />
      <path d="M-10 170 C 120 140, 220 220, 340 190 S 500 140, 570 174" fill="none" className="s-line a-flow" strokeWidth="1.5" />
      <path d="M-10 230 C 130 200, 230 280, 350 250 S 500 200, 570 234" fill="none" className="s-line a-flow" strokeWidth="1.5" />
      <path d="M0 300 L 70 220 L 140 260 L 220 190 L 290 250 L 370 200 L 450 260 L 560 210 L 560 300 Z" className="f-mountain" />
      {name && (
        <>
          <circle cx="280" cy="150" r="22" className="f-accent a-ping" opacity=".35" />
          <g className="a-bob">
            <path d="M280 156 C 280 156, 260 132, 260 116 a20 20 0 0 1 40 0 C 300 132, 280 156, 280 156 Z" className="f-accent" />
            <circle cx="280" cy="116" r="7" className="f-bg" />
          </g>
          <text x="280" y="192" textAnchor="middle" className="svg-head f-text" fontWeight="600" fontSize="18">
            {name}
          </text>
        </>
      )}
    </svg>
  );
}

/** Background of the risk card: isobars, a drifting cloud and mountains. */
export function RiskBackdrop() {
  return (
    <svg className="risk-backdrop" viewBox="0 0 700 300" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <path d="M-10 70 C 120 30, 220 120, 360 80 S 600 30, 710 70" fill="none" className="s-accent a-flow" strokeOpacity=".12" strokeWidth="1.4" />
      <path d="M-10 110 C 130 70, 230 160, 370 120 S 600 70, 710 110" fill="none" className="s-accent a-flow" strokeOpacity=".08" strokeWidth="1.4" style={{ animationDuration: "34s" }} />
      <g className="a-drift">
        <ellipse cx="560" cy="50" rx="56" ry="11" className="f-surface-2" />
        <ellipse cx="536" cy="42" rx="28" ry="11" className="f-surface-2" />
      </g>
      <path d="M0 270 L 80 230 L 150 256 L 240 210 L 320 248 L 400 216 L 480 256 L 560 220 L 640 250 L 700 230 L 700 300 L 0 300 Z" className="f-mountain" />
    </svg>
  );
}

/** Risk ring: fill = probability (0-1); null = general estimate, no fill. */
export function RiskRing({ probability, tone, text }: { probability: number | null; tone: string; text: string }) {
  const offset = probability === null ? 1 : 1 - Math.min(1, Math.max(0, probability));
  return (
    <svg className={`risk-ring tone-${tone}`} viewBox="0 0 128 128" role="img" aria-label={`Rizik danas ${text}`}>
      <circle cx="64" cy="64" r="58" className="ring-glow a-breathe" opacity=".35" />
      <circle cx="64" cy="64" r="50" className="f-bg" />
      <circle cx="64" cy="64" r="44" fill="none" className="s-line" strokeWidth="9" />
      {probability !== null && (
        <circle
          cx="64"
          cy="64"
          r="44"
          fill="none"
          className="ring-value a-ring"
          strokeWidth="9"
          strokeLinecap="round"
          pathLength={1}
          strokeDasharray="1"
          strokeDashoffset={offset}
          transform="rotate(-90 64 64)"
        />
      )}
      <text x="64" y="72" textAnchor="middle" className="svg-head f-text" fontWeight="600" fontSize={text.length > 4 ? 20 : 28}>
        {text}
      </text>
    </svg>
  );
}

/** Mrak režim breathing circle. */
export function BreathCircle({ top, sub }: { top: string; sub: string }) {
  return (
    <svg className="breath-circle" viewBox="0 0 240 240" role="img" aria-label="Krug za disanje">
      <circle cx="120" cy="120" r="110" className="f-night-1 a-breath" />
      <circle cx="120" cy="120" r="74" className="f-night-2 a-breath" style={{ animationDelay: ".3s" }} />
      <text x="120" y="116" textAnchor="middle" className="svg-head f-night-text" fontSize="18">
        {top}
      </text>
      <text x="120" y="140" textAnchor="middle" className="f-night-muted" fontSize="13">
        {sub}
      </text>
    </svg>
  );
}
