import { projectTreeLights, radians, tierHighlights, tierOutline, treeTiers } from "../lib/tree-surface";

const STAR_PATH = "M46 10 Q49 4 52 10 L60 27 Q61 30 65 31 L84 34 Q91 35 86 41 L72 54 Q69 57 70 61 L73 79 Q74 86 67 83 L51 74 Q48 72 45 74 L28 83 Q22 86 23 79 L26 61 Q27 57 24 54 L10 41 Q5 36 12 34 L31 31 Q35 30 37 26Z";

export function PrayerStar({ angle }: { angle: number }) {
  const turn = Math.sin(radians(angle));
  return (
    <span className="clay-tree-star" aria-hidden="true">
      <svg viewBox="0 0 98 98">
        <defs>
          <linearGradient id="star-face" x1="0" x2=".85" y1="0" y2="1">
            <stop stopColor="#fff6c8" />
            <stop offset=".52" stopColor="#f6c66e" />
            <stop offset="1" stopColor="#d49141" />
          </linearGradient>
          <linearGradient id="star-rim" x1="0" x2="1" y1="0" y2="1">
            <stop stopColor="#dda554" />
            <stop offset="1" stopColor="#965021" />
          </linearGradient>
        </defs>
        <g transform={`translate(${49 - 49 * (1 - Math.abs(turn) * .13)} 0) scale(${1 - Math.abs(turn) * .13} 1)`}>
          <path d={STAR_PATH} fill="url(#star-rim)" transform={`translate(${2 + turn * 4} 6)`} />
          <path d={STAR_PATH} fill="url(#star-face)" stroke="#edb761" strokeWidth="2" strokeLinejoin="round" />
          <path d="M21 39 34 36Q40 35 44 25L48 17" fill="none" stroke="#fff8d7" strokeWidth="4" strokeLinecap="round" opacity=".8" />
          <ellipse cx="33" cy="59" rx="5" ry="2.7" fill="#e68d71" opacity=".7" />
          <ellipse cx="64" cy="59" rx="5" ry="2.7" fill="#e68d71" opacity=".7" />
          <g fill="#6f432c">
            <ellipse cx="39.5" cy="50" rx="2.5" ry="3.5" />
            <ellipse cx="57.5" cy="50" rx="2.5" ry="3.5" />
          </g>
          <path d="M45 57q3.5 4 7 0" fill="none" stroke="#8a502e" strokeWidth="1.7" strokeLinecap="round" />
        </g>
      </svg>
      <i className="prayer-spark prayer-spark-left" />
      <i className="prayer-spark prayer-spark-right" />
      <i className="prayer-spark prayer-spark-top" />
    </span>
  );
}

export function TreeArt({ angle }: { angle: number }) {
  const heading = radians(angle);
  const shine = 32 + Math.sin(heading) * 11;
  return (
    <svg className="tree-svg tree-svg-3d" viewBox="0 0 420 560" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id="clay-trunk">
          <stop stopColor="#59382a" />
          <stop offset=".45" stopColor="#a27453" />
          <stop offset="1" stopColor="#553629" />
        </linearGradient>
        <radialGradient id="clay-green" cx={`${shine}%`} cy="24%" r="82%">
          <stop stopColor="#87ae83" />
          <stop offset=".44" stopColor="#518668" />
          <stop offset=".83" stopColor="#2e624c" />
          <stop offset="1" stopColor="#214735" />
        </radialGradient>
        <linearGradient id="clay-hem" x1="0" x2="0" y1="0" y2="1">
          <stop offset=".65" stopColor="#193a2c" stopOpacity="0" />
          <stop offset="1" stopColor="#193a2c" stopOpacity=".38" />
        </linearGradient>
        <linearGradient id="branch-sheen" x1="0" x2="0" y1="0" y2="1">
          <stop stopColor="#aed6a1" stopOpacity="0" />
          <stop offset=".6" stopColor="#aed6a1" />
          <stop offset="1" stopColor="#aed6a1" stopOpacity=".25" />
        </linearGradient>
        <filter id="clay-tier-shadow" x="-20%" y="-20%" width="140%" height="155%">
          <feDropShadow dx="0" dy="7" stdDeviation="5" floodColor="#173525" floodOpacity=".4" />
        </filter>
        <radialGradient id="fairy-halo">
          <stop stopColor="#fff5b5" stopOpacity=".9" />
          <stop offset=".34" stopColor="#ffd974" stopOpacity=".45" />
          <stop offset="1" stopColor="#ffcf64" stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse className="tree-ground-shadow" cx="210" cy="513" rx="131" ry="17" />
      <path d="M183 443Q210 431 237 443L235 511Q233 524 210 526Q187 524 185 511Z" fill="url(#clay-trunk)" />
      {treeTiers.map((tier) => {
        const outline = tierOutline(tier, heading);
        return (
          <g key={tier.start}>
            <path d={outline} fill="url(#clay-green)" stroke="#dee5bd" strokeOpacity=".22" strokeWidth="1.4" filter="url(#clay-tier-shadow)" />
            {tierHighlights(tier, heading).map((light, index) => light && <path key={index} d={light.path} fill="url(#branch-sheen)" opacity={light.opacity} />)}
            <path d={outline} fill="url(#clay-hem)" />
          </g>
        );
      })}
      {projectTreeLights(heading).map(({ index, x, y, fade, delay, scale, sparkle }) => (
        <g key={index} transform={`translate(${x} ${y}) scale(${scale})`} opacity={fade}>
          <g className="tree-fairy-light" style={{ animationDelay: `${delay}s` }}>
            <circle className="fairy-halo" r="12" fill="url(#fairy-halo)" />
            <circle className="fairy-bulb" r="2.7" fill="#fff9db" />
            {sparkle && <path className="fairy-cross" d="M0-11Q.8-1 8 0Q.8 1 0 10Q-.8 1-8 0Q-.8-1 0-11Z" fill="#fff5cc" />}
          </g>
        </g>
      ))}
    </svg>
  );
}
