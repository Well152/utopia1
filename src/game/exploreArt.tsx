import { memo } from "react";
import { NATURE, type NatureSprite } from "./natureSprites";
import { EXPLORE_BOSS_AREA, EXPLORE_CAMP, EXPLORE_H, EXPLORE_SPOTS, EXPLORE_W } from "./adventure";

/* ------------------------------------------------------------------ */
/* Cenário desenhado da Exploração (chão, caminhos, decoração)         */
/* ------------------------------------------------------------------ */
let seed = 11;
const r = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);

type DecoKind = "tree" | "pine" | "bush" | "rock" | "flower" | "reed" | "pillar" | "crystal" | "lava" | "skull" | "deadtree" | "mushroom" | "torch";
type D = { k: DecoKind; x: number; y: number; s: number; c?: string };

/** decoração por região: cada spot tem o seu tema */
const THEME: Record<string, DecoKind[]> = {
  s1: ["flower", "bush", "mushroom", "tree"],
  s2: ["reed", "deadtree", "bush", "mushroom"],
  s3: ["pillar", "rock", "skull", "bush"],
  s4: ["crystal", "rock", "crystal"],
  s5: ["pillar", "torch", "crystal"],
  s6: ["lava", "rock", "deadtree", "skull"],
};

function build() {
  seed = 11;
  const out: D[] = [];
  // borda da floresta
  for (let i = 0; i < 230; i++) {
    const x = r() * EXPLORE_W, y = r() * EXPLORE_H;
    const zones = [...EXPLORE_SPOTS.map((z) => ({ x: z.x, y: z.y, r: z.r + 30 })), { ...EXPLORE_CAMP, r: EXPLORE_CAMP.r + 30 }, { ...EXPLORE_BOSS_AREA, r: EXPLORE_BOSS_AREA.r + 30 }, { ...LAKE, r: LAKE.rx + 40 }];
    if (zones.some((z) => Math.hypot(z.x - x, z.y - y) < z.r)) continue;
    if (onPath(x, y)) continue;
    const hot = x > 1550 && y < 700;
    const k: DecoKind = hot ? (r() < 0.5 ? "deadtree" : "rock") : r() < 0.45 ? "pine" : r() < 0.6 ? "tree" : r() < 0.5 ? "bush" : r() < 0.5 ? "rock" : "flower";
    out.push({ k, x, y, s: 0.8 + r() * 0.6 });
  }
  // dentro de cada spot (nas bordas, para não atrapalhar a luta)
  for (const sp of EXPLORE_SPOTS) {
    const th = THEME[sp.id] ?? ["rock"];
    for (let i = 0; i < 14; i++) {
      const a = r() * Math.PI * 2, d = sp.r * (0.55 + r() * 0.4);
      out.push({ k: th[Math.floor(r() * th.length)], x: sp.x + Math.cos(a) * d, y: sp.y + Math.sin(a) * d, s: 0.7 + r() * 0.5 });
    }
  }
  // covil do chefe
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2, d = EXPLORE_BOSS_AREA.r - 18;
    out.push({ k: i % 3 === 0 ? "torch" : i % 3 === 1 ? "skull" : "lava", x: EXPLORE_BOSS_AREA.x + Math.cos(a) * d, y: EXPLORE_BOSS_AREA.y + Math.sin(a) * d, s: 1 });
  }
  return out.sort((a, b) => a.y - b.y);
}
const PATHS: [number, number][][] = [
  [[EXPLORE_CAMP.x, EXPLORE_CAMP.y], [560, 1120], [980, 1250], [1400, 1050], [1900, 1000]],
  [[560, 1120], [860, 700], [1350, 430], [EXPLORE_BOSS_AREA.x, EXPLORE_BOSS_AREA.y]],
  [[1400, 1050], [1350, 430]],
];
function onPath(x: number, y: number) {
  for (const p of PATHS)
    for (let i = 0; i < p.length - 1; i++) {
      const [ax, ay] = p[i], [bx, by] = p[i + 1];
      const t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2)));
      if (Math.hypot(x - (ax + t * (bx - ax)), y - (ay + t * (by - ay))) < 55) return true;
    }
  return false;
}
export const LAKE = { x: 330, y: 340, rx: 230, ry: 140 };
const DECO = build();
const pathD = (p: [number, number][]) => p.map(([x, y], i) => `${i ? "L" : "M"}${x} ${y}`).join(" ");

/** chão inteiro (desenhado uma vez) */
export const ExploreGround = memo(function ExploreGround() {
  return (
    <svg className="xg" width={EXPLORE_W} height={EXPLORE_H} viewBox={`0 0 ${EXPLORE_W} ${EXPLORE_H}`} aria-hidden>
      <defs>
        <pattern id="xg-grass" width="60" height="60" patternUnits="userSpaceOnUse">
          <rect width="60" height="60" fill="#2f4a2a" />
          <path d="M8 14 l2 -6 l2 6 M30 40 l2 -7 l2 7 M48 20 l1.5 -5 l1.5 5 M18 50 l2 -6 l2 6" stroke="#3f6236" strokeWidth="1.4" fill="none" />
          <circle cx="40" cy="8" r="1.2" fill="#4c7a40" />
        </pattern>
        <pattern id="xg-stone" width="70" height="50" patternUnits="userSpaceOnUse">
          <rect width="70" height="50" fill="#4b4540" />
          <path d="M0 25 H70 M35 0 V25 M10 25 V50 M55 25 V50" stroke="#3a3531" strokeWidth="2" />
        </pattern>
        <pattern id="xg-lava" width="90" height="90" patternUnits="userSpaceOnUse">
          <rect width="90" height="90" fill="#3a1f19" />
          <path d="M5 30 q20 -10 35 5 t40 -5 M15 75 q15 -12 30 0 t35 -6" stroke="#ff6a2a" strokeWidth="2.5" fill="none" opacity=".75" />
        </pattern>
        <pattern id="xg-crystal" width="60" height="60" patternUnits="userSpaceOnUse">
          <rect width="60" height="60" fill="#30345a" />
          <path d="M10 40 l5 -12 l5 12z M40 20 l4 -9 l4 9z" fill="#7dd3fc" opacity=".35" />
        </pattern>
        <pattern id="xg-swamp" width="80" height="80" patternUnits="userSpaceOnUse">
          <rect width="80" height="80" fill="#2c4236" />
          <ellipse cx="25" cy="30" rx="14" ry="6" fill="#1f3a3a" />
          <ellipse cx="60" cy="62" rx="10" ry="4" fill="#1f3a3a" />
        </pattern>
        <pattern id="xg-void" width="70" height="70" patternUnits="userSpaceOnUse">
          <rect width="70" height="70" fill="#3a2550" />
          <path d="M35 10 l4 10 l10 4 l-10 4 l-4 10 l-4 -10 l-10 -4 l10 -4z" fill="#c084fc" opacity=".25" />
        </pattern>
        <radialGradient id="xg-fade">
          <stop offset=".6" stopColor="#fff" />
          <stop offset="1" stopColor="#000" />
        </radialGradient>
        <mask id="xg-soft" maskContentUnits="objectBoundingBox">
          <rect width="1" height="1" fill="url(#xg-fade)" />
        </mask>
        <radialGradient id="xg-boss">
          <stop offset="0" stopColor="#5a0d12" />
          <stop offset=".7" stopColor="#2a0608" />
          <stop offset="1" stopColor="#2a0608" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="xg-camp">
          <stop offset="0" stopColor="#8a6a40" />
          <stop offset=".75" stopColor="#6b5233" />
          <stop offset="1" stopColor="#6b5233" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width={EXPLORE_W} height={EXPLORE_H} fill="url(#xg-grass)" />
      {/* região quente (canto do chefe) */}
      <ellipse cx="2050" cy="350" rx="700" ry="520" fill="#3b2a22" opacity=".55" />
      {/* caminhos de terra */}
      {PATHS.map((p, i) => (
        <g key={i}>
          <path d={pathD(p)} stroke="#4a3a28" strokeWidth="78" fill="none" strokeLinecap="round" strokeLinejoin="round" opacity=".9" />
          <path d={pathD(p)} stroke="#6b5538" strokeWidth="58" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          <path d={pathD(p)} stroke="#7d6544" strokeWidth="6" fill="none" strokeDasharray="4 26" strokeLinecap="round" />
        </g>
      ))}
      {/* luz do sol e manchas de grama */}
      {[[700, 300, 260], [1150, 760, 220], [300, 900, 200], [1650, 1350, 260], [2250, 1300, 200], [1100, 120, 200]].map(([x, y, rr], i) => (
        <circle key={i} cx={x} cy={y} r={rr} fill="#ffe9a8" opacity=".06" />
      ))}
      {/* lago */}
      <ellipse cx={LAKE.x} cy={LAKE.y + 8} rx={LAKE.rx + 16} ry={LAKE.ry + 14} fill="#6b5538" />
      <ellipse cx={LAKE.x} cy={LAKE.y} rx={LAKE.rx} ry={LAKE.ry} fill="#1e4f7a" />
      <ellipse cx={LAKE.x - 20} cy={LAKE.y - 14} rx={LAKE.rx - 40} ry={LAKE.ry - 36} fill="#2a6fa8" />
      <g className="xg-water" stroke="#bfe6ff" strokeWidth="2" strokeLinecap="round" opacity=".5">
        <path d={`M${LAKE.x - 120} ${LAKE.y - 30} h40 M${LAKE.x + 20} ${LAKE.y + 10} h50 M${LAKE.x - 60} ${LAKE.y + 50} h30 M${LAKE.x + 90} ${LAKE.y - 50} h30`} />
      </g>
      <g fill="#3c8040">
        <ellipse cx={LAKE.x + 120} cy={LAKE.y + 40} rx="16" ry="7" /><ellipse cx={LAKE.x - 140} cy={LAKE.y + 20} rx="14" ry="6" />
        <circle cx={LAKE.x + 124} cy={LAKE.y + 38} r="3" fill="#ff8fc4" />
      </g>
      {/* bordas do mapa (penhascos) */}
      <rect width={EXPLORE_W} height="26" fill="#1c2618" />
      <rect y={EXPLORE_H - 18} width={EXPLORE_W} height="18" fill="#1c2618" />
      <rect width="18" height={EXPLORE_H} fill="#1c2618" />
      <rect x={EXPLORE_W - 18} width="18" height={EXPLORE_H} fill="#1c2618" />
      {/* chão de cada spot */}
      {EXPLORE_SPOTS.map((sp) => {
        const fill = { s1: "url(#xg-grass)", s2: "url(#xg-swamp)", s3: "url(#xg-stone)", s4: "url(#xg-crystal)", s5: "url(#xg-void)", s6: "url(#xg-lava)" }[sp.id] ?? sp.ground;
        return (
          <g key={sp.id}>
            <circle cx={sp.x} cy={sp.y} r={sp.r + 18} fill={sp.ground} opacity=".55" />
            <circle cx={sp.x} cy={sp.y} r={sp.r} fill={fill} />
            <circle cx={sp.x} cy={sp.y} r={sp.r} fill={sp.ground} opacity=".35" />
            <circle cx={sp.x} cy={sp.y} r={sp.r - 4} fill="none" stroke="#f3d98c" strokeOpacity=".22" strokeWidth="3" strokeDasharray="14 10" />
          </g>
        );
      })}
      {/* peças de cada spot */}
      <SpotPieces />
      {/* acampamento */}
      <circle cx={EXPLORE_CAMP.x} cy={EXPLORE_CAMP.y} r={EXPLORE_CAMP.r + 20} fill="url(#xg-camp)" />
      <circle cx={EXPLORE_CAMP.x} cy={EXPLORE_CAMP.y} r={EXPLORE_CAMP.r - 6} fill="none" stroke="#f3d98c" strokeOpacity=".35" strokeWidth="3" />
      {/* covil */}
      <circle cx={EXPLORE_BOSS_AREA.x} cy={EXPLORE_BOSS_AREA.y} r={EXPLORE_BOSS_AREA.r + 40} fill="url(#xg-boss)" />
      <circle cx={EXPLORE_BOSS_AREA.x} cy={EXPLORE_BOSS_AREA.y} r={EXPLORE_BOSS_AREA.r - 10} fill="none" stroke="#ff3b3b" strokeOpacity=".45" strokeWidth="4" strokeDasharray="22 12" />
      <g opacity=".5" stroke="#ff4a2a" strokeWidth="3" fill="none">
        <path d={`M${EXPLORE_BOSS_AREA.x - 160} ${EXPLORE_BOSS_AREA.y + 40} q60 -30 120 10 t110 -20`} />
        <path d={`M${EXPLORE_BOSS_AREA.x - 90} ${EXPLORE_BOSS_AREA.y + 140} q50 -20 90 6 t90 -12`} />
      </g>
    </svg>
  );
});

/** decoração com profundidade (fica atrás/na frente conforme a altura) */
/** decoração com profundidade. Com a câmera 3D, só desenha o que está perto (near) para ficar leve. */
/** qual sprite 3D (MegaKit) usar para cada tipo de decoração, conforme a região */
const NATURE_BY_THEME: Record<string, Partial<Record<DecoKind, string[]>>> = {
  vale: { tree: ["tree", "tree", "tree", "tree", "cherry"], pine: ["pine"], bush: ["bush"], rock: ["rock"], deadtree: ["deadtree"] },
  gelo: { tree: ["pine", "tree"], pine: ["pine"], bush: ["bush"], rock: ["rock"], deadtree: ["deadtree"] },
  inferno: { tree: ["deadtree"], pine: ["deadtree"], bush: ["rock"], rock: ["rock"], deadtree: ["deadtree"] },
};
function pickNature(k: DecoKind, theme: string, x: number, y: number): NatureSprite | null {
  const groups = NATURE_BY_THEME[theme]?.[k];
  if (!groups) return null;
  const h = Math.abs(Math.floor(x * 7.13 + y * 3.71));
  const list = NATURE[groups[h % groups.length]];
  return list?.length ? list[(h >> 3) % list.length] : null;
}
function NatureImg({ n }: { n: NatureSprite }) {
  return (
    <span className="xd-nat" style={{ width: n.w, height: n.ay }}>
      <i className="xd-nat-sh" style={{ width: n.w * 0.55 }} />
      <img src={`/nature/${n.f}`} alt="" draggable={false} loading="lazy" decoding="async" style={{ left: n.w / 2 - n.ax, width: n.w, height: n.h }} />
    </span>
  );
}

function DecoInner({ nx, ny, theme = "vale" }: { nx?: number; ny?: number; theme?: string }) {
  const list = nx == null || ny == null ? DECO : DECO.filter((d) => Math.abs(d.x - nx) < 1250 && d.y > ny - 1450 && d.y < ny + 650);
  return (
    <>
      {list.map((d) => (
        <span key={`${d.x}-${d.y}`} className={`xd xd-${d.k}`} style={{ left: d.x, top: d.y, ["--s" as string]: d.s }}>
          {(() => { const n = pickNature(d.k, theme, d.x, d.y); return n ? <NatureImg n={n} /> : <DecoArt k={d.k} />; })()}
        </span>
      ))}
      <Camp />
    </>
  );
}
const DecoMemo = memo(DecoInner);
export function ExploreDeco({ near, theme }: { near?: { x: number; y: number }; theme?: string }) {
  // arredonda para não redesenhar a cada passo
  return <DecoMemo theme={theme} nx={near ? Math.round(near.x / 250) * 250 : undefined} ny={near ? Math.round(near.y / 250) * 250 : undefined} />;
}

function DecoArt({ k }: { k: DecoKind }) {
  switch (k) {
    case "tree":
      return (
        <svg viewBox="0 0 60 80" width="60" height="80"><ellipse cx="30" cy="77" rx="18" ry="4" fill="#000" opacity=".3" /><rect x="26" y="48" width="8" height="28" rx="2" fill="#6b4a2e" /><circle cx="30" cy="34" r="22" fill="#2f6b34" /><circle cx="20" cy="40" r="14" fill="#3c8040" /><circle cx="40" cy="38" r="14" fill="#357a3a" /><circle cx="28" cy="24" r="12" fill="#4a9a4c" /><circle cx="24" cy="22" r="4" fill="#7cc66f" opacity=".6" /></svg>
      );
    case "pine":
      return (
        <svg viewBox="0 0 50 90" width="50" height="90"><ellipse cx="25" cy="87" rx="14" ry="3.5" fill="#000" opacity=".3" /><rect x="22" y="70" width="6" height="17" fill="#5a3d25" /><path d="M25 4 L44 40 H33 L46 62 H32 L44 76 H6 L18 62 H4 L17 40 H6Z" fill="#24543a" /><path d="M25 4 L35 24 L25 20Z M25 40 L36 56 L25 52Z" fill="#3a7a52" /></svg>
      );
    case "deadtree":
      return (
        <svg viewBox="0 0 60 80" width="60" height="80"><ellipse cx="30" cy="77" rx="14" ry="3.5" fill="#000" opacity=".3" /><path d="M28 77 V40 L16 22 M30 50 L44 30 L52 26 M29 40 L34 18" stroke="#3b2a22" strokeWidth="6" strokeLinecap="round" fill="none" /><path d="M16 22 L10 16 M44 30 L46 20" stroke="#3b2a22" strokeWidth="3" strokeLinecap="round" /></svg>
      );
    case "bush":
      return (
        <svg viewBox="0 0 50 36" width="50" height="36"><ellipse cx="25" cy="34" rx="20" ry="3" fill="#000" opacity=".3" /><circle cx="15" cy="22" r="11" fill="#2f6b34" /><circle cx="33" cy="21" r="12" fill="#3c8040" /><circle cx="24" cy="15" r="10" fill="#4a9a4c" /><circle cx="18" cy="18" r="2" fill="#ff8fc4" /><circle cx="32" cy="14" r="2" fill="#ffd34d" /></svg>
      );
    case "rock":
      return (
        <svg viewBox="0 0 50 36" width="50" height="36"><ellipse cx="25" cy="33" rx="20" ry="3" fill="#000" opacity=".3" /><path d="M6 32 L10 16 L22 8 L36 10 L45 22 L44 32Z" fill="#7a7d86" /><path d="M10 16 L22 8 L36 10 L30 18 L16 20Z" fill="#a2a6b0" /><path d="M30 18 L45 22 L44 32 L32 32Z" fill="#5f626b" /></svg>
      );
    case "flower":
      return (
        <svg viewBox="0 0 30 24" width="30" height="24"><path d="M8 22 V12 M20 22 V10 M14 22 V15" stroke="#3c8040" strokeWidth="1.6" /><circle cx="8" cy="11" r="3.4" fill="#ff8fc4" /><circle cx="20" cy="9" r="3.4" fill="#ffd34d" /><circle cx="14" cy="14" r="3" fill="#c4b5fd" /><circle cx="8" cy="11" r="1.2" fill="#fff" /><circle cx="20" cy="9" r="1.2" fill="#fff" /></svg>
      );
    case "reed":
      return (
        <svg viewBox="0 0 30 40" width="30" height="40"><path d="M8 40 Q6 20 9 6 M15 40 Q15 18 17 4 M22 40 Q24 22 21 10" stroke="#5b7a3a" strokeWidth="2" fill="none" /><rect x="7" y="5" width="4" height="10" rx="2" fill="#6b4a2e" /><rect x="15" y="3" width="4" height="10" rx="2" fill="#6b4a2e" /></svg>
      );
    case "mushroom":
      return (
        <svg viewBox="0 0 30 30" width="30" height="30"><rect x="12" y="15" width="6" height="12" rx="2" fill="#f3ead8" /><path d="M3 16 Q15 0 27 16Z" fill="#d9473f" /><circle cx="10" cy="11" r="2" fill="#fff" /><circle cx="19" cy="9" r="1.6" fill="#fff" /></svg>
      );
    case "pillar":
      return (
        <svg viewBox="0 0 40 90" width="40" height="90"><ellipse cx="20" cy="88" rx="16" ry="3" fill="#000" opacity=".35" /><rect x="6" y="80" width="28" height="8" fill="#8a8170" /><rect x="10" y="20" width="20" height="60" fill="#b0a690" /><path d="M14 20 V80 M20 20 V80 M26 20 V80" stroke="#8a8170" strokeWidth="1.5" /><path d="M5 12 H35 V20 H5Z" fill="#9a907c" /><path d="M30 34 L22 50 L28 60" stroke="#5a5348" strokeWidth="1.5" fill="none" /></svg>
      );
    case "crystal":
      return (
        <svg viewBox="0 0 40 50" width="40" height="50" className="xd-glow"><ellipse cx="20" cy="48" rx="14" ry="2.5" fill="#000" opacity=".35" /><path d="M20 2 L28 20 L24 46 H16 L12 20Z" fill="#7dd3fc" /><path d="M20 2 L28 20 L20 24Z" fill="#e0f7ff" /><path d="M8 22 L12 32 L10 46 H4 L3 32Z" fill="#a78bfa" /><path d="M32 18 L37 28 L35 46 H29 L28 28Z" fill="#60a5fa" /></svg>
      );
    case "lava":
      return (
        <svg viewBox="0 0 50 24" width="50" height="24" className="xd-glow-r"><ellipse cx="25" cy="13" rx="23" ry="9" fill="#3a1f19" /><ellipse cx="25" cy="12" rx="18" ry="6" fill="#ff6a2a" /><ellipse cx="22" cy="11" rx="9" ry="3" fill="#ffd34d" /></svg>
      );
    case "skull":
      return (
        <svg viewBox="0 0 26 22" width="26" height="22"><path d="M13 2 a9 8 0 0 1 9 8 v4 h-3 v4 h-12 v-4 h-3 v-4 a9 8 0 0 1 9 -8z" fill="#e8e2d0" /><circle cx="9" cy="10" r="2.4" fill="#2a2420" /><circle cx="17" cy="10" r="2.4" fill="#2a2420" /></svg>
      );
    case "torch":
      return (
        <svg viewBox="0 0 20 60" width="20" height="60"><rect x="8" y="18" width="4" height="40" fill="#5a3d25" /><path d="M10 2 Q18 12 10 20 Q2 12 10 2Z" fill="#ff8a2a" className="xd-flame" /><path d="M10 8 Q14 13 10 18 Q6 13 10 8Z" fill="#ffd34d" className="xd-flame" /></svg>
      );
  }
}

/** acampamento: tendas, fogueira e o mercador */
export function Camp() {
  const { x, y } = EXPLORE_CAMP;
  return (
    <>
      <span className="xd" style={{ left: x - 70, top: y - 30 }}>
        <svg viewBox="0 0 90 70" width="90" height="70"><ellipse cx="45" cy="67" rx="40" ry="4" fill="#000" opacity=".3" /><path d="M5 66 L45 6 L85 66Z" fill="#b8895a" /><path d="M45 6 L85 66 H60Z" fill="#8a6440" /><path d="M36 66 L45 36 L54 66Z" fill="#3b2a1a" /><path d="M45 6 V0" stroke="#5a3d25" strokeWidth="2" /><path d="M45 1 l10 3 l-10 3z" fill="#ff5fae" /></svg>
      </span>
      <span className="xd" style={{ left: x + 75, top: y + 10 }}>
        <svg viewBox="0 0 70 56" width="70" height="56"><ellipse cx="35" cy="53" rx="30" ry="3.5" fill="#000" opacity=".3" /><path d="M5 52 L35 6 L65 52Z" fill="#6b8ab8" /><path d="M35 6 L65 52 H47Z" fill="#4f6a94" /><path d="M28 52 L35 30 L42 52Z" fill="#2a3550" /></svg>
      </span>
      <span className="xd" style={{ left: x + 5, top: y + 40 }}>
        <svg viewBox="0 0 50 50" width="50" height="50" className="xd-glow-r"><ellipse cx="25" cy="44" rx="18" ry="4" fill="#3a2a1a" /><path d="M10 44 L40 36 M10 36 L40 44" stroke="#6b4a2e" strokeWidth="5" strokeLinecap="round" /><path d="M25 8 Q38 26 25 40 Q12 26 25 8Z" fill="#ff8a2a" className="xd-flame" /><path d="M25 20 Q31 30 25 38 Q19 30 25 20Z" fill="#ffd34d" className="xd-flame" /></svg>
      </span>
    </>
  );
}

/** posição do mercador no mapa */
export const MERCHANT = { x: EXPLORE_CAMP.x - 90, y: EXPLORE_CAMP.y + 70 };

export function MerchantArt() {
  return (
    <svg viewBox="0 0 60 90" width="60" height="90" className="xm-merchant">
      <ellipse cx="30" cy="87" rx="16" ry="3.5" fill="#000" opacity=".35" />
      <rect x="4" y="54" width="52" height="30" rx="3" fill="#8a6440" />
      <rect x="4" y="54" width="52" height="7" fill="#b8895a" />
      <circle cx="16" cy="50" r="5" fill="#ff5fae" /><rect x="26" y="44" width="8" height="11" rx="2" fill="#5ad1ff" /><circle cx="44" cy="50" r="5" fill="#ffd34d" />
      <path d="M18 44 Q30 14 42 44Z" fill="#3a5a8a" />
      <circle cx="30" cy="22" r="10" fill="#f3d2b5" />
      <path d="M19 20 Q30 2 41 20 Q30 14 19 20Z" fill="#7a3a8a" />
      <path d="M24 30 Q30 38 36 30" fill="#e8e2d0" />
      <circle cx="26" cy="22" r="1.4" fill="#222" /><circle cx="34" cy="22" r="1.4" fill="#222" />
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* Imperador do Abismo (chefe mundial) — animado                        */
/* ------------------------------------------------------------------ */
export function AbyssEmperor({ state }: { state: "idle" | "atk" | "cast" | "rage" | "dead" | "hit" }) {
  return (
    <svg viewBox="0 0 240 240" className={`xboss xboss-${state}`} aria-hidden>
      <defs>
        <radialGradient id="xb-aura"><stop offset="0" stopColor="#ff2a2a" stopOpacity=".55" /><stop offset="1" stopColor="#ff2a2a" stopOpacity="0" /></radialGradient>
        <linearGradient id="xb-body" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#3b1a4a" /><stop offset="1" stopColor="#140818" /></linearGradient>
        <linearGradient id="xb-armor" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#5a5a6a" /><stop offset="1" stopColor="#1e1e28" /></linearGradient>
        <linearGradient id="xb-gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fff1b8" /><stop offset="1" stopColor="#b8862a" /></linearGradient>
      </defs>
      <ellipse className="xb-aura" cx="120" cy="140" rx="115" ry="100" fill="url(#xb-aura)" />
      <ellipse cx="120" cy="232" rx="70" ry="9" fill="#000" opacity=".5" />
      {/* capa */}
      <path className="xb-cape" d="M64 96 Q40 170 52 226 L188 226 Q200 170 176 96Z" fill="#5a0d12" />
      <path d="M64 96 Q52 170 70 226 L84 226 Q72 160 84 100Z" fill="#7a1018" opacity=".6" />
      {/* pernas */}
      <g className="xb-legs">
        <rect x="92" y="176" width="22" height="48" rx="6" fill="url(#xb-armor)" />
        <rect x="126" y="176" width="22" height="48" rx="6" fill="url(#xb-armor)" />
        <path d="M86 220 h32 v8 h-36z M122 220 h32 l4 8 h-36z" fill="#2a2a34" />
      </g>
      {/* corpo */}
      <g className="xb-torso">
        <path d="M78 96 Q120 80 162 96 L156 182 Q120 194 84 182Z" fill="url(#xb-body)" />
        <path d="M90 104 Q120 94 150 104 L146 150 Q120 160 94 150Z" fill="url(#xb-armor)" />
        <path d="M120 106 L132 124 L120 146 L108 124Z" fill="#ff2a2a" className="xb-core" />
        <path d="M120 112 L127 124 L120 138 L113 124Z" fill="#ffd34d" className="xb-core" />
        <rect x="86" y="160" width="68" height="10" rx="3" fill="url(#xb-gold)" />
        {/* ombreiras */}
        <path d="M56 92 Q70 70 94 86 L90 110 Q66 112 56 92Z" fill="url(#xb-armor)" />
        <path d="M184 92 Q170 70 146 86 L150 110 Q174 112 184 92Z" fill="url(#xb-armor)" />
        <path d="M58 90 l-10 -16 l18 8z M182 90 l10 -16 l-18 8z" fill="url(#xb-gold)" />
      </g>
      {/* braços */}
      <g className="xb-arm-l">
        <path d="M66 104 Q46 140 54 170" stroke="#2a1236" strokeWidth="20" strokeLinecap="round" fill="none" />
        <path d="M44 166 l4 18 M52 170 l2 20 M60 168 l4 18" stroke="#e8e2d0" strokeWidth="4" strokeLinecap="round" />
      </g>
      <g className="xb-arm-r">
        <path d="M174 104 Q196 136 190 166" stroke="#2a1236" strokeWidth="20" strokeLinecap="round" fill="none" />
        {/* espada demoníaca */}
        <g className="xb-sword">
          <rect x="186" y="150" width="8" height="22" rx="2" fill="#3a2a1a" />
          <rect x="176" y="146" width="28" height="6" rx="2" fill="url(#xb-gold)" />
          <path d="M184 146 L190 40 L198 146Z" fill="#c9cfe0" />
          <path d="M190 40 L198 146 L191 146Z" fill="#8a90a6" />
          <path d="M190 60 L190 140" stroke="#ff3b3b" strokeWidth="2" className="xb-runes" />
        </g>
      </g>
      {/* cabeça */}
      <g className="xb-head">
        <path d="M96 70 Q120 40 144 70 L140 92 Q120 104 100 92Z" fill="#2a1236" />
        <path d="M98 58 Q76 40 70 14 Q92 34 104 50Z M142 58 Q164 40 170 14 Q148 34 136 50Z" fill="#e8e2d0" />
        <path d="M104 48 L110 34 L116 46 L120 30 L124 46 L130 34 L136 48Z" fill="url(#xb-gold)" />
        <circle cx="120" cy="40" r="3.5" fill="#ff2a2a" />
        <path d="M104 74 L114 70 L114 76Z M136 74 L126 70 L126 76Z" fill="#ff2a2a" className="xb-eyes" />
        <path d="M108 88 Q120 94 132 88" stroke="#ff6a2a" strokeWidth="2" fill="none" />
      </g>
      {/* partículas */}
      <g className="xb-embers" fill="#ff8a2a">
        <circle cx="40" cy="200" r="2.5" /><circle cx="200" cy="190" r="2" /><circle cx="70" cy="60" r="1.8" /><circle cx="180" cy="70" r="2.2" /><circle cx="120" cy="20" r="1.6" />
      </g>
    </svg>
  );
}

const sp = (id: string) => EXPLORE_SPOTS.find((x) => x.id === id)!;
/** cenário próprio de cada spot (desenhado no chão) */
function SpotPieces() {
  const a = sp("s1"), b = sp("s2"), c = sp("s3"), d = sp("s4"), e = sp("s5"), f = sp("s6");
  return (
    <g>
      {/* s1: anel de flores */}
      {Array.from({ length: 22 }, (_, i) => {
        const t = (i / 22) * Math.PI * 2;
        return <circle key={i} cx={a.x + Math.cos(t) * (a.r - 14)} cy={a.y + Math.sin(t) * (a.r - 14)} r="4" fill={["#ff8fc4", "#ffd34d", "#c4b5fd"][i % 3]} opacity=".85" />;
      })}
      {/* s2: poças do pântano */}
      {[[-60, -40, 50, 20], [50, 30, 60, 22], [-20, 80, 40, 14], [80, -70, 36, 12]].map(([dx, dy, rx, ry], i) => (
        <g key={i} className="xg-water">
          <ellipse cx={b.x + dx} cy={b.y + dy} rx={rx} ry={ry} fill="#1f3f3a" />
          <ellipse cx={b.x + dx - 6} cy={b.y + dy - 3} rx={rx * 0.6} ry={ry * 0.5} fill="#2f6b5a" opacity=".7" />
          <ellipse cx={b.x + dx + rx * 0.4} cy={b.y + dy} rx="7" ry="3" fill="#3c8040" />
        </g>
      ))}
      {/* s3: ruínas (círculo de pedra e muros quebrados) */}
      <circle cx={c.x} cy={c.y} r={c.r * 0.55} fill="none" stroke="#7d756a" strokeWidth="14" strokeDasharray="40 18" opacity=".7" />
      <path d={`M${c.x - 140} ${c.y - 90} h60 v14 h-24 v10 h-36z M${c.x + 70} ${c.y + 100} h70 v12 h-30 v12 h-40z`} fill="#8a8170" opacity=".9" />
      {/* s4: paredão de rocha em volta e cristal central */}
      <circle cx={d.x} cy={d.y} r={d.r - 6} fill="none" stroke="#24264a" strokeWidth="18" opacity=".8" />
      <circle cx={d.x} cy={d.y} r={d.r * 0.35} fill="#7dd3fc" opacity=".12" className="xg-pulse" />
      {/* s5: círculo de runas girando */}
      <g className="xg-rune" style={{ transformOrigin: `${e.x}px ${e.y}px` }}>
        <circle cx={e.x} cy={e.y} r={e.r * 0.6} fill="none" stroke="#c084fc" strokeWidth="3" opacity=".7" />
        <circle cx={e.x} cy={e.y} r={e.r * 0.48} fill="none" stroke="#c084fc" strokeWidth="1.5" strokeDasharray="6 8" opacity=".6" />
        {Array.from({ length: 8 }, (_, i) => {
          const t = (i / 8) * Math.PI * 2;
          return <path key={i} d={`M${e.x + Math.cos(t) * e.r * 0.54} ${e.y + Math.sin(t) * e.r * 0.54} l6 -10 l6 10 l-6 10z`} fill="#e9d5ff" opacity=".8" />;
        })}
      </g>
      {/* s6: poços de lava */}
      {[[-70, -30, 46, 20], [60, 50, 54, 22], [10, -90, 34, 14]].map(([dx, dy, rx, ry], i) => (
        <g key={i} className="xg-lava">
          <ellipse cx={f.x + dx} cy={f.y + dy} rx={rx + 6} ry={ry + 5} fill="#2a1410" />
          <ellipse cx={f.x + dx} cy={f.y + dy} rx={rx} ry={ry} fill="#ff5a1f" />
          <ellipse cx={f.x + dx - 6} cy={f.y + dy - 3} rx={rx * 0.5} ry={ry * 0.45} fill="#ffd34d" />
        </g>
      ))}
    </g>
  );
}

/** partículas no ar: vagalumes, faíscas, brilhos */
export const ExploreParticles = memo(function ExploreParticles() {
  const list: { x: number; y: number; k: string; d: number }[] = [];
  let q = 3;
  const rr = () => ((q = (q * 9301 + 49297) % 233280) / 233280);
  const near = (z: { x: number; y: number; r: number }, n: number, k: string) => {
    for (let i = 0; i < n; i++) { const t = rr() * Math.PI * 2, d = rr() * z.r; list.push({ x: z.x + Math.cos(t) * d, y: z.y + Math.sin(t) * d, k, d: rr() * 6 }); }
  };
  near(sp("s1"), 10, "fly"); near(sp("s2"), 10, "fly"); near({ x: LAKE.x, y: LAKE.y, r: 220 }, 8, "fly");
  near(sp("s4"), 10, "spark"); near(sp("s5"), 12, "rune");
  near(sp("s6"), 14, "ember"); near(EXPLORE_BOSS_AREA, 18, "ember");
  return <>{list.map((p, i) => <i key={i} className={`xpt xpt-${p.k}`} style={{ left: p.x, top: p.y, animationDelay: `-${p.d}s` }} />)}</>;
});

/** nó de coleta (erva, minério, cristal ou brasa) */
export function GatherNode({ kind, ready }: { kind: "herb" | "ore" | "crystal" | "ember"; ready: boolean }) {
  return (
    <svg viewBox="0 0 50 44" width="50" height="44" className={`xgn xgn-${kind} ${ready ? "" : "is-empty"}`} aria-hidden>
      <ellipse cx="25" cy="41" rx="18" ry="3" fill="#000" opacity=".35" />
      {kind === "herb" && (<>
        <path d="M25 40 Q14 30 10 16 Q22 22 25 40 Q28 20 40 12 Q36 30 25 40Z" fill="#22c55e" />
        <path d="M25 40 Q24 24 25 6 Q30 24 25 40Z" fill="#4ade80" />
        <circle cx="25" cy="8" r="3.5" fill="#fde047" /><circle cx="12" cy="17" r="2.5" fill="#f0abfc" /><circle cx="39" cy="13" r="2.5" fill="#f0abfc" />
      </>)}
      {kind === "ore" && (<>
        <path d="M6 40 L10 20 L22 10 L36 12 L45 26 L44 40Z" fill="#6b6f7a" />
        <path d="M10 20 L22 10 L36 12 L30 20 L16 22Z" fill="#9aa0ad" />
        <path d="M14 30 l8 -6 l6 4 M30 32 l6 -8 l5 3" stroke="#fbbf24" strokeWidth="3" strokeLinecap="round" fill="none" />
        <circle cx="22" cy="24" r="2" fill="#fde68a" /><circle cx="36" cy="25" r="2" fill="#fde68a" />
      </>)}
      {kind === "crystal" && (<>
        <path d="M25 2 L33 18 L29 40 H21 L17 18Z" fill="#a78bfa" />
        <path d="M25 2 L33 18 L25 22Z" fill="#ede9fe" />
        <path d="M10 18 L15 28 L13 40 H7 L5 28Z" fill="#7dd3fc" />
        <path d="M40 16 L45 26 L43 40 H37 L35 26Z" fill="#c084fc" />
      </>)}
      {kind === "ember" && (<>
        <path d="M6 40 Q8 26 18 24 Q24 14 32 22 Q44 24 44 40Z" fill="#3a1f19" />
        <ellipse cx="25" cy="30" rx="10" ry="5" fill="#ff5a1f" />
        <path d="M25 26 Q32 16 25 4 Q18 16 25 26Z" fill="#fb923c" className="xd-flame" />
        <path d="M25 24 Q28 18 25 12 Q22 18 25 24Z" fill="#fde047" className="xd-flame" />
      </>)}
    </svg>
  );
}

/** totem/altar do spot */
export function AltarArt({ color, active }: { color: string; active: boolean }) {
  return (
    <svg viewBox="0 0 50 80" width="50" height="80" className={`xalt ${active ? "is-on" : ""}`} aria-hidden>
      <ellipse cx="25" cy="77" rx="18" ry="3.5" fill="#000" opacity=".35" />
      <path d="M8 76 h34 l-4 -10 h-26z" fill="#6b6457" />
      <rect x="15" y="26" width="20" height="40" rx="3" fill="#8a8170" />
      <path d="M15 34 h20 M15 46 h20 M15 58 h20" stroke="#6b6457" strokeWidth="2" />
      <path d="M25 4 L35 22 L25 30 L15 22Z" fill={color} className="xalt-gem" />
      <path d="M25 4 L35 22 L25 18Z" fill="#fff" opacity=".5" />
      {active && <circle cx="25" cy="18" r="16" fill={color} opacity=".25" className="xalt-glow" />}
    </svg>
  );
}

/** alquimista do acampamento */
export const ALCHEMIST = { x: EXPLORE_CAMP.x + 95, y: EXPLORE_CAMP.y - 60 };
export function AlchemistArt() {
  return (
    <svg viewBox="0 0 60 90" width="60" height="90" aria-hidden>
      <ellipse cx="30" cy="87" rx="16" ry="3.5" fill="#000" opacity=".35" />
      <rect x="34" y="58" width="22" height="26" rx="3" fill="#5a3d25" />
      <circle cx="45" cy="56" r="8" fill="#3a3a4a" /><circle cx="45" cy="54" r="5" fill="#4ade80" className="xd-glow-g" />
      <path d="M14 84 Q12 50 30 40 Q48 50 46 84Z" fill="#2f5f4a" />
      <circle cx="30" cy="28" r="10" fill="#f3d2b5" />
      <path d="M16 26 Q30 -2 44 26 Q30 16 16 26Z" fill="#1e3a5f" />
      <path d="M22 34 Q30 48 38 34" fill="#e8e2d0" />
      <circle cx="26" cy="28" r="1.4" fill="#222" /><circle cx="34" cy="28" r="1.4" fill="#222" />
      <circle cx="30" cy="8" r="2.5" fill="#fde047" />
    </svg>
  );
}
