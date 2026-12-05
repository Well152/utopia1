/** Uta em corpo inteiro (chibi), desenhada em SVG para poder animar cada parte. */
export type UtaPose = "idle" | "walk" | "wave" | "play" | "sit" | "fall" | "happy";

export function UtaCharacter({ pose, talking }: { pose: UtaPose; talking: boolean }) {
  return (
    <svg viewBox="0 0 120 170" className={`uta-svg pose-${pose} ${talking ? "is-talking" : ""}`} aria-hidden>
      <defs>
        <linearGradient id="utaHair" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ffc2df" />
          <stop offset="100%" stopColor="#ff86bf" />
        </linearGradient>
        <linearGradient id="utaHairDark" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ff9fcf" />
          <stop offset="100%" stopColor="#e9609f" />
        </linearGradient>
        <radialGradient id="utaLens" cx="35%" cy="30%" r="80%">
          <stop offset="0%" stopColor="#5a2340" />
          <stop offset="100%" stopColor="#14070e" />
        </radialGradient>
        <linearGradient id="utaSweater" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#3a3a46" />
          <stop offset="100%" stopColor="#202028" />
        </linearGradient>
      </defs>

      {/* sombra no chão */}
      <ellipse className="uta-shadow" cx="60" cy="164" rx="26" ry="4.5" fill="#000" opacity=".35" />

      <g className="uta-body">
        {/* pernas */}
        <g className="uta-leg uta-leg-l">
          <rect x="47" y="128" width="11" height="26" rx="5" fill="#2c2c36" stroke="#4a4a58" strokeWidth="1" />
          <ellipse cx="51" cy="156" rx="8" ry="4.5" fill="#ff86bf" />
          <ellipse cx="51" cy="155" rx="8" ry="3" fill="#ffd1e6" opacity=".5" />
        </g>
        <g className="uta-leg uta-leg-r">
          <rect x="62" y="128" width="11" height="26" rx="5" fill="#2c2c36" stroke="#4a4a58" strokeWidth="1" />
          <ellipse cx="69" cy="156" rx="8" ry="4.5" fill="#ff86bf" />
          <ellipse cx="69" cy="155" rx="8" ry="3" fill="#ffd1e6" opacity=".5" />
        </g>

        {/* corpo: moletom preto */}
        <path d="M36 98 Q60 86 84 98 L88 132 Q60 140 32 132 Z" fill="url(#utaSweater)" stroke="#55556a" strokeWidth="1.2" />
        <path d="M52 92 Q60 98 68 92" stroke="#3a3a44" strokeWidth="2" fill="none" />
        {/* colar dourado */}
        <path d="M50 96 Q60 108 70 96" stroke="#e8c26b" strokeWidth="1.2" fill="none" strokeDasharray="1.5 1.5" />

        {/* braço esquerdo (acena) */}
        <g className="uta-arm uta-arm-l">
          <path d="M38 100 Q28 112 34 124" stroke="#33333f" strokeWidth="10" strokeLinecap="round" fill="none" />
          <circle cx="34" cy="125" r="5" fill="#ffe1d3" />
        </g>
        {/* braço direito */}
        <g className="uta-arm uta-arm-r">
          <path d="M82 100 Q92 112 86 124" stroke="#33333f" strokeWidth="10" strokeLinecap="round" fill="none" />
          <circle cx="86" cy="125" r="5" fill="#ffe1d3" />
        </g>

        {/* videogame rosa */}
        <g className="uta-console">
          <rect x="42" y="113" width="36" height="17" rx="6" fill="#ff86bf" />
          <rect x="51" y="116" width="18" height="11" rx="2" fill="#1b0f2b" />
          <rect className="uta-screen" x="52.5" y="117.5" width="15" height="8" rx="1" fill="#8b9cff" />
          <circle cx="46.5" cy="121.5" r="2" fill="#fff" opacity=".85" />
          <circle cx="73" cy="119.5" r="1.4" fill="#fff" opacity=".85" />
          <circle cx="74.5" cy="123" r="1.4" fill="#fff" opacity=".85" />
        </g>

        {/* cabeça */}
        <g className="uta-head">
          {/* coques */}
          <g className="uta-bun uta-bun-l">
            <circle cx="33" cy="24" r="15" fill="url(#utaHairDark)" />
            <path d="M24 20 Q33 12 42 20" stroke="#ffd1e6" strokeWidth="2" fill="none" opacity=".7" />
          </g>
          <g className="uta-bun uta-bun-r">
            <circle cx="87" cy="24" r="15" fill="url(#utaHairDark)" />
            <path d="M78 20 Q87 12 96 20" stroke="#ffd1e6" strokeWidth="2" fill="none" opacity=".7" />
          </g>
          {/* cabelo de trás */}
          <path d="M22 52 Q22 22 60 20 Q98 22 98 52 L100 88 Q88 94 80 86 L40 86 Q32 94 20 88 Z" fill="url(#utaHairDark)" />
          {/* rosto */}
          <ellipse cx="60" cy="58" rx="29" ry="27" fill="#ffe7dc" />
          {/* franja */}
          <path d="M30 52 Q30 26 60 26 Q90 26 90 52 L86 50 L82 42 L78 51 L72 40 L67 51 L60 40 L54 51 L48 40 L43 51 L38 42 L34 50 Z" fill="url(#utaHair)" />
          <path d="M44 30 Q60 26 76 30" stroke="#fff" strokeWidth="2.5" fill="none" opacity=".45" strokeLinecap="round" />
          {/* óculos redondos */}
          <g className="uta-glasses">
            <circle cx="48" cy="60" r="10" fill="url(#utaLens)" stroke="#ff6fb5" strokeWidth="2.6" />
            <circle cx="72" cy="60" r="10" fill="url(#utaLens)" stroke="#ff6fb5" strokeWidth="2.6" />
            <path d="M58 59 Q60 57 62 59" stroke="#ff6fb5" strokeWidth="2.2" fill="none" />
            <path className="uta-glint" d="M43 55 L47 53" stroke="#fff" strokeWidth="2" strokeLinecap="round" opacity=".8" />
            <path className="uta-glint" d="M67 55 L71 53" stroke="#fff" strokeWidth="2" strokeLinecap="round" opacity=".8" />
          </g>
          {/* bochechas */}
          <ellipse cx="40" cy="72" rx="4.5" ry="2.5" fill="#ff9fc4" opacity=".55" />
          <ellipse cx="80" cy="72" rx="4.5" ry="2.5" fill="#ff9fc4" opacity=".55" />
          {/* boca */}
          <path className="uta-mouth-closed" d="M56 75 Q60 78 64 75" stroke="#b44a72" strokeWidth="1.8" fill="none" strokeLinecap="round" />
          <ellipse className="uta-mouth-open" cx="60" cy="76.5" rx="3" ry="2.4" fill="#b44a72" />
          {/* brinco de flor */}
          <g transform="translate(90 70)">
            <circle r="3.2" fill="#f3d9a4" />
            <circle r="1.3" fill="#d79c3c" />
          </g>
        </g>
      </g>

      {/* coraçõezinhos quando feliz */}
      <g className="uta-hearts">
        <path d="M18 40 c-3 -4 -9 -1 -6 4 l6 6 l6 -6 c3 -5 -3 -8 -6 -4z" fill="#ff7ac6" />
        <path d="M104 30 c-2 -3 -7 -1 -5 3 l5 5 l5 -5 c2 -4 -3 -6 -5 -3z" fill="#ff9fd3" />
      </g>
    </svg>
  );
}
