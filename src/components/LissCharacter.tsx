/** Liss — personagem original desenhada em SVG (cada parte do corpo anima separada). */
export type LissPose = "idle" | "walk" | "run" | "wave" | "dance" | "sit" | "sleep" | "happy" | "point" | "look" | "stretch" | "attack" | "attack2" | "hurt" | "dead" | "cast" | "shoot" | "shoot2" | "eat";

import { GearArmor, GearAmulet, GearBoot, GearGlove, GearHelm, type GearLook } from "@/game/ItemArt";

export type Look = { gear?: GearLook; o1?: string; o2?: string; head?: string; back?: string; hc1?: string; hc2?: string; bc1?: string; bc2?: string; aura?: string; skinId?: string };

export function LissCharacter({ pose, talking, blush, weapon, wr = 0, look }: { pose: LissPose; talking: boolean; blush?: boolean; weapon?: string | null; wr?: number; look?: Look }) {
  const clothId = `lCloth-${(look?.o1 ?? "base").replace("#", "")}`;
  return (
    <svg viewBox="0 0 100 150" className={`liss pose-${pose} ${talking ? "is-talking" : ""} ${blush ? "is-blush" : ""}`} aria-hidden>
      <defs>
        <linearGradient id="lHair" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ffc6e1" />
          <stop offset="100%" stopColor="#ff7fbc" />
        </linearGradient>
        <linearGradient id="lHairBack" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ff9fcf" />
          <stop offset="100%" stopColor="#d9558f" />
        </linearGradient>
        <radialGradient id="lLens" cx="35%" cy="30%" r="80%">
          <stop offset="0%" stopColor="#6a2a4b" />
          <stop offset="100%" stopColor="#150810" />
        </radialGradient>
        <linearGradient id={clothId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={look?.o1 ?? "#3a3340"} />
          <stop offset="100%" stopColor={look?.o2 ?? "#1f1b23"} />
        </linearGradient>
      </defs>

      <ellipse className="l-shadow" cx="50" cy="146" rx="20" ry="3.5" fill="#000" opacity=".35" />

      <g className="l-all">
        <BackAcc look={look} />
        {/* ---------- pernas (calça cargo + tênis) ---------- */}
        <g className="l-leg l-leg-l">
          <path d="M38 104 L48 104 L47 132 L37 132 Z" fill={`url(#${clothId})`} stroke="#120f14" strokeWidth="1" />
          <rect x="36.5" y="114" width="6" height="8" rx="1" fill="#2b2630" stroke="#ff7fbc" strokeWidth=".8" />
          <path d="M37 130 h10 v3 h-10z" fill="#ff7fbc" />
          <path d="M33 134 q0 -4 6 -4 h7 q4 0 4 4 v3 h-17z" fill="#1d1a20" stroke="#0e0c10" strokeWidth=".8" />
          <path d="M33 137 h17 v3 q0 2 -2 2 h-13 q-2 0 -2 -2z" fill="#ff8fc4" />
          <path d="M34 132.5 q3 -1 5 0" stroke="#fff" strokeWidth="1" fill="none" opacity=".8" />
          <GearBoot r={look?.gear?.boots} x={33} />
        </g>
        <g className="l-leg l-leg-r">
          <path d="M52 104 L62 104 L63 132 L53 132 Z" fill={`url(#${clothId})`} stroke="#120f14" strokeWidth="1" />
          <rect x="58" y="110" width="6.5" height="9" rx="1" fill="#2b2630" stroke="#ff7fbc" strokeWidth=".8" />
          <path d="M53 130 h10 v3 h-10z" fill="#ff7fbc" />
          <path d="M50 134 q0 -4 6 -4 h7 q4 0 4 4 v3 h-17z" fill="#1d1a20" stroke="#0e0c10" strokeWidth=".8" />
          <path d="M50 137 h17 v3 q0 2 -2 2 h-13 q-2 0 -2 -2z" fill="#ff8fc4" />
          <path d="M61 132.5 q3 -1 5 0" stroke="#fff" strokeWidth="1" fill="none" opacity=".8" />
          <GearBoot r={look?.gear?.boots} x={50} />
        </g>

        {/* ---------- tronco ---------- */}
        <g className="l-torso">
          {/* cós e alça rosa */}
          <path d="M36 98 h28 v8 h-28z" fill="#24202a" />
          <rect x="47" y="98" width="4" height="16" rx="1" fill="#ff7fbc" />
          <rect x="46" y="111" width="6" height="3" rx=".8" fill="none" stroke="#c9c3cf" strokeWidth=".9" />
          {/* moletom */}
          <path d="M32 74 Q50 66 68 74 L71 100 Q50 105 29 100 Z" fill={`url(#${clothId})`} stroke="#120f14" strokeWidth="1.2" />
          <path d="M43 70 Q50 74 57 70 L56 66 Q50 68 44 66 Z" fill="#2b2630" />
          {/* gatinho no peito */}
          <g transform="translate(55 82)" stroke="#ff7fbc" strokeWidth=".9" fill="none">
            <path d="M-4 1 L-4 -3 L-2 -1 L2 -1 L4 -3 L4 1 Q4 4 0 4 Q-4 4 -4 1 Z" />
            <circle cx="-1.4" cy="0.6" r=".4" fill="#ff7fbc" stroke="none" />
            <circle cx="1.4" cy="0.6" r=".4" fill="#ff7fbc" stroke="none" />
          </g>
          {/* colar */}
          <path d="M44 70 Q50 79 56 70" stroke="#e8c26b" strokeWidth="1" fill="none" strokeDasharray="1.2 1" />
          <rect x="48.6" y="76" width="2.8" height="2.4" rx=".4" fill="#e8c26b" />
          <GearArmor r={look?.gear?.armor} />
          <GearAmulet r={look?.gear?.amulet} />
        </g>

        {/* ---------- braços ---------- */}
        <g className="l-arm l-arm-l">
          <path d="M34 76 Q25 86 28 96" stroke="#2c2731" strokeWidth="8" strokeLinecap="round" fill="none" />
          <path d="M34 76 Q25 86 28 96" stroke="#120f14" strokeWidth="8.8" strokeLinecap="round" fill="none" opacity=".25" />
          <circle cx="28" cy="98" r="3.6" fill="#ffe3d6" stroke="#d9a593" strokeWidth=".6" />
          <GearGlove r={look?.gear?.gloves} cx={28} cy={98} />
        </g>
        <g className="l-arm l-arm-r">
          <path d="M66 76 Q75 86 72 96" stroke="#2c2731" strokeWidth="8" strokeLinecap="round" fill="none" />
          <path d="M66 76 Q75 86 72 96" stroke="#120f14" strokeWidth="8.8" strokeLinecap="round" fill="none" opacity=".25" />
          {weapon && <Sword color={weapon} r={wr} pose={pose} />}
          <circle cx="72" cy="98" r="4.1" fill="#ffe3d6" stroke="#d9a593" strokeWidth=".6" />
          <path d="M69 96.6 h6 M69 98.6 h6 M69.5 100.6 h5" stroke="#d9a593" strokeWidth=".55" />
          <GearGlove r={look?.gear?.gloves} cx={72} cy={98} />
        </g>

        {/* ---------- cabeça ---------- */}
        <g className="l-head">
          <g className="l-bun l-bun-l">
            <circle cx="27" cy="16" r="11" fill="url(#lHairBack)" stroke="#b8467a" strokeWidth=".8" />
            <path d="M20 13 Q27 7 34 13" stroke="#ffd7ea" strokeWidth="1.6" fill="none" opacity=".75" />
          </g>
          <g className="l-bun l-bun-r">
            <circle cx="73" cy="16" r="11" fill="url(#lHairBack)" stroke="#b8467a" strokeWidth=".8" />
            <path d="M66 13 Q73 7 80 13" stroke="#ffd7ea" strokeWidth="1.6" fill="none" opacity=".75" />
          </g>
          {/* cabelo de trás (chanel) */}
          <path d="M20 40 Q20 14 50 13 Q80 14 80 40 L81 64 Q74 69 68 64 L32 64 Q26 69 19 64 Z" fill="url(#lHairBack)" stroke="#b8467a" strokeWidth=".8" />
          {/* rosto */}
          <ellipse cx="50" cy="44" rx="22" ry="21" fill="#ffe8de" />
          {/* franja reta */}
          <path d="M27 40 Q26 18 50 18 Q74 18 73 40 L73 42 L27 42 Z" fill="url(#lHair)" />
          <path d="M27 42 L73 42" stroke="#e46aa5" strokeWidth=".8" />
          <path d="M36 24 Q50 19 64 24" stroke="#fff" strokeWidth="2" fill="none" opacity=".5" strokeLinecap="round" />
          {/* mechas laterais */}
          <path d="M27 40 Q25 54 29 62 L33 62 Q30 52 31 42 Z" fill="url(#lHair)" />
          <path d="M73 40 Q75 54 71 62 L67 62 Q70 52 69 42 Z" fill="url(#lHair)" />
          {/* óculos */}
          <g className="l-glasses">
            <circle cx="41" cy="47" r="7.6" fill="url(#lLens)" stroke="#ff5fae" strokeWidth="2.1" />
            <circle cx="59" cy="47" r="7.6" fill="url(#lLens)" stroke="#ff5fae" strokeWidth="2.1" />
            <path d="M48.6 46 Q50 44.8 51.4 46" stroke="#ff5fae" strokeWidth="1.8" fill="none" />
            <g className="l-glint">
              <path d="M37 43.5 L40 42" stroke="#fff" strokeWidth="1.5" strokeLinecap="round" opacity=".85" />
              <path d="M55 43.5 L58 42" stroke="#fff" strokeWidth="1.5" strokeLinecap="round" opacity=".85" />
            </g>
          </g>
          <ellipse className="l-blush" cx="34" cy="56" rx="3.6" ry="2" fill="#ff8fbd" opacity=".45" />
          <ellipse className="l-blush" cx="66" cy="56" rx="3.6" ry="2" fill="#ff8fbd" opacity=".45" />
          <path className="l-mouth l-mouth-closed" d="M47.5 58.5 Q50 60.5 52.5 58.5" stroke="#b9486f" strokeWidth="1.4" fill="none" strokeLinecap="round" />
          <ellipse className="l-mouth l-mouth-open" cx="50" cy="59.5" rx="2.4" ry="2" fill="#b9486f" />
          <path className="l-mouth l-mouth-smile" d="M46 57.5 Q50 62.5 54 57.5 Z" fill="#b9486f" />
          {/* brinco de flor */}
          <g transform="translate(73 55)">
            <circle r="2.4" fill="#f3d9a4" stroke="#b98a3a" strokeWidth=".5" />
            <circle r=".9" fill="#d79c3c" />
          </g>
          {!look?.head && <GearHelm r={look?.gear?.helm} y={22} />}
          <HeadAcc look={look} y={6} />
        </g>
      </g>

      {/* efeitos */}
      <g className="l-fx l-hearts">
        <path d="M14 30 c-2.5 -3.5 -8 -1 -5 3.5 l5 5 l5 -5 c3 -4.5 -2.5 -7 -5 -3.5z" fill="#ff7ac6" />
        <path d="M88 22 c-2 -3 -6 -1 -4 2.8 l4 4 l4 -4 c2 -3.8 -2 -5.8 -4 -2.8z" fill="#ffa6d6" />
      </g>
      <g className="l-fx l-zzz" fill="#c4cbff" fontWeight="800" fontFamily="sans-serif">
        <text x="74" y="16" fontSize="9">z</text>
        <text x="80" y="9" fontSize="11">z</text>
        <text x="87" y="1" fontSize="13">Z</text>
      </g>
      <g className="l-fx l-notes" fill="#ff9fd3" fontWeight="800" fontFamily="sans-serif">
        <text x="6" y="22" fontSize="14">♪</text>
        <text x="84" y="34" fontSize="12">♫</text>
      </g>
      <g className="l-fx l-alert">
        <text x="80" y="10" fontSize="16" fontWeight="900" fill="#ffd34d" fontFamily="sans-serif">!</text>
      </g>
    </svg>
  );
}

/* ---------- arma da Liss (empunhada: o punho fica dentro da mão) ---------- */
/** ângulo da arma em cada ação: em guarda (parado), no ombro (andando), erguida (atacando) */
export function weaponAngle(pose: LissPose, heavy = false) {
  if (pose === "walk" || pose === "run") return heavy ? -42 : -28;
  if (pose === "attack" || pose === "attack2" || pose === "cast" || pose === "point" || pose === "shoot" || pose === "shoot2") return heavy ? 30 : 38;
  if (pose === "happy" || pose === "dance" || pose === "wave" || pose === "stretch") return -8;
  return heavy ? 152 : 122; // parado / dano / caído: arma baixa, em guarda
}

function Sword({ color, r, pose }: { color: string; r: number; pose: LissPose }) {
  const len = 28 + r * 2.5;
  return (
    <g className={`l-weapon wr${r}`} transform={`translate(72 98) rotate(${weaponAngle(pose)})`} style={{ ["--wc" as string]: color }}>
      <rect x="-1.5" y="-2" width="3" height="9" rx="1" fill="#4a2a1a" />
      <circle cx="0" cy="7.5" r="1.8" fill={r >= 3 ? color : "#e8c26b"} />
      <path d={`M-7 -3 Q0 -6 7 -3 L6 -1.2 Q0 -3.5 -6 -1.2 Z`} fill="#e8c26b" stroke="#8a6a2a" strokeWidth=".5" />
      <path d={`M-2.8 -3.5 L-2.8 ${-len} L0 ${-len - 6} L2.8 ${-len} L2.8 -3.5 Z`} fill="#eef2f7" stroke={color} strokeWidth="1.4" />
      <path d={`M0 -6 L0 ${-len - 2}`} stroke={color} strokeWidth="1" opacity=".85" />
      {r >= 3 && <path className="l-spark" d={`M0 ${-len - 10} l1.2 2.4 l2.6 .6 l-2 1.6 l.6 2.6 l-2.4 -1.4 l-2.4 1.4 l.6 -2.6 l-2 -1.6 l2.6 -.6z`} fill={color} />}
    </g>
  );
}

/* ---------- acessórios (cabeça e costas), usados por todos os heróis ---------- */
export function HeadAcc({ look, y = 6 }: { look?: Look; y?: number }) {
  const h = look?.head;
  if (!h) return null;
  const c1 = look?.hc1 ?? "#ffcf3d", c2 = look?.hc2 ?? "#ff5fae";
  switch (h) {
    case "h-gato":
      return (
        <g transform={`translate(0 ${y})`}>
          <path d="M28 18 L32 -2 L44 12 Z M72 18 L68 -2 L56 12 Z" fill={c1} stroke="#000" strokeWidth=".8" />
          <path d="M31 13 L33 3 L39 11 Z M69 13 L67 3 L61 11 Z" fill={c2} />
        </g>
      );
    case "h-flor":
      return (
        <g transform={`translate(0 ${y})`}>
          {[30, 40, 50, 60, 70].map((x, i) => (
            <g key={x} transform={`translate(${x} ${10 - Math.abs(i - 2) * -1.5})`}>
              {[0, 72, 144, 216, 288].map((a) => <ellipse key={a} cx="0" cy="-2.6" rx="1.8" ry="2.6" fill={i % 2 ? c2 : c1} transform={`rotate(${a})`} />)}
              <circle r="1.4" fill="#fff3a0" />
            </g>
          ))}
        </g>
      );
    case "h-faixa":
      return (
        <g transform={`translate(0 ${y - 8})`}>
          <path d="M26 28 Q50 20 74 28 L74 34 Q50 26 26 34 Z" fill={c1} stroke="#000" strokeWidth=".6" />
          <rect x="44" y="24" width="12" height="7" rx="1" fill={c2} stroke="#000" strokeWidth=".5" />
          <path d="M26 31 Q16 34 12 44 M26 32 Q18 38 18 48" stroke={c1} strokeWidth="3" fill="none" strokeLinecap="round" />
        </g>
      );
    case "h-chifre":
      return (
        <g transform={`translate(0 ${y})`}>
          <path d="M34 16 Q26 6 30 -6 Q36 6 40 14 Z M66 16 Q74 6 70 -6 Q64 6 60 14 Z" fill={c1} stroke="#6a5a4a" strokeWidth=".8" />
          <path d="M31 2 Q34 6 37 8 M69 2 Q66 6 63 8" stroke={c2} strokeWidth="1.2" fill="none" />
        </g>
      );
    case "h-coroa":
      return (
        <g transform={`translate(0 ${y})`}>
          <path d="M36 14 L36 2 L42 8 L50 -2 L58 8 L64 2 L64 14 Z" fill={c1} stroke="#8a5a10" strokeWidth="1" />
          <circle cx="50" cy="7" r="2" fill={c2} /><circle cx="41" cy="11" r="1.3" fill="#60a5fa" /><circle cx="59" cy="11" r="1.3" fill="#4ade80" />
        </g>
      );
    case "h-aureola":
      return (
        <g transform={`translate(0 ${y})`} className="l-halo">
          <ellipse cx="50" cy="-4" rx="16" ry="4.5" fill="none" stroke={c1} strokeWidth="3" />
          <ellipse cx="50" cy="-4" rx="16" ry="4.5" fill="none" stroke={c2} strokeWidth="1" opacity=".9" />
        </g>
      );
  }
  return null;
}

export function BackAcc({ look }: { look?: Look }) {
  const b = look?.back;
  if (!b) return null;
  const c1 = look?.bc1 ?? "#c4302a", c2 = look?.bc2 ?? "#7a1a10";
  switch (b) {
    case "b-capa":
      return <path className="l-cape" d="M34 74 Q50 70 66 74 Q72 110 76 132 Q50 138 24 132 Q28 110 34 74 Z" fill={c1} stroke={c2} strokeWidth="1.4" />;
    case "b-fada":
      return (
        <g className="l-wings" opacity=".85">
          <path d="M44 84 Q20 56 8 70 Q10 90 44 90 Z M44 90 Q22 100 18 116 Q36 114 46 94 Z" fill={c1} stroke={c2} strokeWidth="1" />
          <path d="M56 84 Q80 56 92 70 Q90 90 56 90 Z M56 90 Q78 100 82 116 Q64 114 54 94 Z" fill={c1} stroke={c2} strokeWidth="1" />
        </g>
      );
    case "b-morcego":
      return (
        <g className="l-wings">
          <path d="M44 82 Q24 60 4 66 Q12 72 10 80 Q18 78 20 86 Q28 82 30 90 Q38 86 44 90 Z" fill={c1} stroke={c2} strokeWidth="1.2" />
          <path d="M56 82 Q76 60 96 66 Q88 72 90 80 Q82 78 80 86 Q72 82 70 90 Q62 86 56 90 Z" fill={c1} stroke={c2} strokeWidth="1.2" />
        </g>
      );
    case "b-anjo":
      return (
        <g className="l-wings">
          {[0, 1, 2].map((i) => (
            <g key={i}>
              <path d={`M46 ${84 + i * 4} Q${22 - i * 4} ${58 + i * 10} ${6 + i * 4} ${66 + i * 12} Q${24} ${88 + i * 6} 46 ${92 + i * 4} Z`} fill={c1} stroke={c2} strokeWidth=".8" />
              <path d={`M54 ${84 + i * 4} Q${78 + i * 4} ${58 + i * 10} ${94 - i * 4} ${66 + i * 12} Q${76} ${88 + i * 6} 54 ${92 + i * 4} Z`} fill={c1} stroke={c2} strokeWidth=".8" />
            </g>
          ))}
        </g>
      );
  }
  return null;
}
