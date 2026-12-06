import { RARITIES, gradeOf, type Item } from "./adventure";

/* ------------------------------------------------------------------ */
/* Ícones desenhados dos itens (cada parte tem 3 modelos, cor pela raridade) */
/* ------------------------------------------------------------------ */
const hash = (s: string) => {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
};

export function metalOf(r: number) {
  if (r >= 10) return { m1: "#f4ffd6", m2: "#6bd16b", dk: "#123a24" };
  if (r === 9) return { m1: "#ffffff", m2: "#ffd98a", dk: "#6b5320" };
  if (r === 8) return { m1: "#ffb3b3", m2: "#b3121f", dk: "#2a0306" };
  if (r >= 7) return { m1: "#d6f6ff", m2: "#4c5fd7", dk: "#1a1446" };
  if (r === 6) return { m1: "#fffbe6", m2: "#f5c518", dk: "#7a5a00" };
  return r >= 4 ? { m1: "#ffe6a0", m2: "#c9962a", dk: "#7a5410" } : r >= 2 ? { m1: "#e8eef8", m2: "#9aa8bd", dk: "#4a5468" } : { m1: "#c9ccd2", m2: "#7d838d", dk: "#3e434b" };
}

export function ItemIcon({ it, size = 34 }: { it: Item; size?: number }) {
  const c = RARITIES[it.r].color;
  const { m1, m2, dk } = metalOf(it.r);
  const v = hash(it.id) % 3;
  const gid = `ig-${it.id}`;
  return (
    <svg viewBox="0 0 40 40" width={size} height={size} className={`item-art ${it.r >= 4 ? "is-legend" : ""} ${it.r === 6 ? "is-divine" : ""} ${it.r === 7 ? "is-cosmic" : ""} ${it.r >= 8 ? `is-ex is-ex${it.r}` : ""}`} aria-hidden>
      <defs>
        <linearGradient id={`${gid}-m`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={m1} />
          <stop offset="1" stopColor={m2} />
        </linearGradient>
        <radialGradient id={`${gid}-g`} cx="35%" cy="30%" r="70%">
          <stop offset="0" stopColor="#fff" />
          <stop offset=".35" stopColor={c} />
          <stop offset="1" stopColor={dk} />
        </radialGradient>
      </defs>
      {it.r >= 6 && (
        <g className="item-halo">
          <circle cx="20" cy="20" r="18" fill={it.r >= 10 ? "#0f2a18" : it.r === 9 ? "#fff6d8" : it.r === 8 ? "#2a0306" : it.r >= 7 ? "#1a1446" : "#fff7cc"} opacity={it.r === 9 ? 0.35 : it.r >= 7 ? 0.6 : 0.25} />
          {it.r >= 7 && [[8, 9], [31, 12], [12, 31], [33, 30], [22, 5]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r=".9" fill="#fff" />)}
        </g>
      )}
      <Ornaments grade={gradeOf(it.lvl)} c={c} m={`url(#${gid}-m)`} back />
      <Art it={it} v={v} c={c} m={`url(#${gid}-m)`} g={`url(#${gid}-g)`} dk={dk} />
      <Ornaments grade={gradeOf(it.lvl)} c={c} m={`url(#${gid}-m)`} />
      {it.r >= 4 && (
        <path className="item-spark" d="M32 5 l1.2 2.6 l2.6 1.2 l-2.6 1.2 l-1.2 2.6 l-1.2 -2.6 l-2.6 -1.2 l2.6 -1.2z" fill="#fff" />
      )}
    </svg>
  );
}

/** enfeites pelo grau do item (I a VI): rebites, pedra, asinhas, auréola, estrelas */
function Ornaments({ grade, c, m, back }: { grade: number; c: string; m: string; back?: boolean }) {
  if (back) {
    return grade >= 4 ? (
      <g opacity=".9">
        <path d="M5 20 Q-2 12 2 6 Q5 13 10 15 Z" fill={m} stroke="#0b0b10" strokeWidth=".6" />
        <path d="M35 20 Q42 12 38 6 Q35 13 30 15 Z" fill={m} stroke="#0b0b10" strokeWidth=".6" />
      </g>
    ) : null;
  }
  return (
    <g>
      {grade >= 2 && <><circle cx="4" cy="36" r="1.3" fill={m} stroke="#0b0b10" strokeWidth=".4" /><circle cx="36" cy="36" r="1.3" fill={m} stroke="#0b0b10" strokeWidth=".4" /></>}
      {grade >= 3 && <path d="M5 2 l2.5 3 l-2.5 3 l-2.5 -3z" fill={c} stroke="#0b0b10" strokeWidth=".5" />}
      {grade >= 5 && <ellipse cx="20" cy="3" rx="7" ry="1.8" fill="none" stroke="#fff3a0" strokeWidth="1.2" className="item-ring" />}
      {grade >= 6 && <path d="M35 2 l.9 1.9 l2 .3 l-1.5 1.4 l.4 2 l-1.8 -1 l-1.8 1 l.4 -2 l-1.5 -1.4 l2 -.3z" fill="#fff3a0" stroke="#0b0b10" strokeWidth=".3" />}
    </g>
  );
}

function Art({ it, v, c, m, g, dk }: { it: Item; v: number; c: string; m: string; g: string; dk: string }) {
  const S = { stroke: "#0b0b10", strokeWidth: 1.1, strokeLinejoin: "round" as const };
  switch (it.slot) {
    case "weapon": {
      if (it.cls === "kael")
        return (
          <g {...S}>
            <path d={v === 1 ? "M10 4 Q34 20 10 36" : "M12 4 Q30 20 12 36"} fill="none" stroke="#6a4424" strokeWidth="3.4" />
            <path d={v === 1 ? "M10 4 Q34 20 10 36" : "M12 4 Q30 20 12 36"} fill="none" stroke={c} strokeWidth="1.4" />
            <path d="M12 4 L12 36" stroke="#e8e8f0" strokeWidth=".8" />
            <path d="M6 20 H34" stroke="#c9a06a" strokeWidth="1.6" />
            <path d="M34 20 l-5 -3 v6 z" fill={m} />
            <path d="M6 20 l-3 -2.5 M6 20 l-3 2.5" stroke={c} strokeWidth="1.4" />
            {v === 2 && <circle cx="22" cy="20" r="2.4" fill={g} />}
          </g>
        );
      if (it.cls === "nyra")
        return v === 2 ? (
          <g {...S}>
            <rect x="8" y="7" width="22" height="27" rx="2" fill={dk} />
            <rect x="10" y="7" width="20" height="25" rx="2" fill={c} />
            <path d="M12 9 h16 v21 h-16z" fill="#00000030" stroke="none" />
            <circle cx="20" cy="19" r="4.5" fill={g} />
            <path d="M20 12 v14 M13 19 h14" stroke="#fff" strokeWidth=".8" opacity=".7" />
          </g>
        ) : (
          <g {...S}>
            <path d="M14 37 L24 13" stroke="#6a4424" strokeWidth="3.2" />
            <path d={v === 1 ? "M19 12 Q24 2 31 8 Q27 9 26 14 Z" : "M20 14 q2 -6 8 -5 q-1 6 -6 8z"} fill={m} />
            <circle cx="26" cy="9" r="5" fill={g} />
            <circle cx="24.5" cy="7.5" r="1.4" fill="#fff" stroke="none" />
          </g>
        );
      if (it.cls === "tora")
        return (
          <g {...S}>
            {v === 0 && <circle cx="20" cy="20" r="15" fill={m} />}
            {v === 1 && <path d="M6 6 H34 V18 Q34 32 20 37 Q6 32 6 18 Z" fill={m} />}
            {v === 2 && <path d="M8 4 H32 L34 12 V30 L20 38 L6 30 V12 Z" fill={m} />}
            <path d={v === 0 ? "M20 9 V31 M9 20 H31" : "M20 10 V32 M10 18 H30"} stroke={c} strokeWidth="3" />
            <circle cx="20" cy={v === 0 ? 20 : 18} r="4" fill={g} />
          </g>
        );
      // espada da Liss
      return (
        <g {...S}>
          {v === 1 ? <path d="M31 5 Q35 6 33 10 L14 28 L11 25 Z" fill={m} /> : <path d={v === 2 ? "M33 4 L35 6 L16 29 L10 24 Z" : "M32 5 L35 8 L15 28 L12 25 Z"} fill={m} />}
          <path d="M31 7 L14 26" stroke="#fff" strokeWidth=".8" opacity=".7" />
          <path d="M8 22 L18 32" stroke={dk} strokeWidth="3.4" strokeLinecap="round" />
          <path d="M8 22 L18 32" stroke={c} strokeWidth="1.4" strokeLinecap="round" />
          <path d="M12 30 L6 36" stroke="#4a2a1a" strokeWidth="3.2" strokeLinecap="round" />
          <circle cx="5.5" cy="36.5" r="2.2" fill={g} />
        </g>
      );
    }
    case "helm":
      return v === 0 ? (
        <g {...S}>
          <path d="M7 24 Q7 6 20 5 Q33 6 33 24 L33 32 L7 32 Z" fill={m} />
          <path d="M11 20 H29 V24 H11 Z" fill="#14141c" />
          <path d="M20 5 V32" stroke={c} strokeWidth="2.2" />
          <path d="M20 5 Q26 -1 31 3 Q26 4 24 8" fill={c} />
        </g>
      ) : v === 1 ? (
        <g {...S}>
          <path d="M5 30 Q4 6 20 4 Q36 6 35 30 Q28 26 20 28 Q12 26 5 30 Z" fill={c} />
          <path d="M11 27 Q12 14 20 13 Q28 14 29 27 Q24 24 20 25 Q16 24 11 27 Z" fill="#1a1420" />
          <path d="M20 4 Q22 1 25 2" stroke={m} strokeWidth="1.5" fill="none" />
        </g>
      ) : (
        <g {...S}>
          <path d="M6 30 L6 14 L13 21 L20 8 L27 21 L34 14 L34 30 Z" fill={m} />
          <circle cx="20" cy="22" r="3.4" fill={g} />
          <circle cx="11" cy="26" r="1.8" fill={c} /><circle cx="29" cy="26" r="1.8" fill={c} />
        </g>
      );
    case "armor":
      return v === 2 ? (
        <g {...S}>
          <path d="M12 5 L20 9 L28 5 L36 12 L32 18 L30 16 L31 36 L9 36 L10 16 L8 18 L4 12 Z" fill={c} />
          <path d="M20 9 V36" stroke={dk} strokeWidth="1.4" />
          <path d="M14 22 h12" stroke={m} strokeWidth="2.4" />
        </g>
      ) : (
        <g {...S}>
          <path d="M8 8 Q20 3 32 8 L33 30 Q20 38 7 30 Z" fill={m} />
          <circle cx="8" cy="10" r="5" fill={m} /><circle cx="32" cy="10" r="5" fill={m} />
          <path d={v === 0 ? "M20 9 L26 16 L20 30 L14 16 Z" : "M12 14 h16 M12 20 h16 M13 26 h14"} fill={v === 0 ? c : "none"} stroke={v === 0 ? "#0b0b10" : c} strokeWidth={v === 0 ? 1 : 2} />
          {v === 0 && <circle cx="20" cy="17" r="2.6" fill={g} />}
        </g>
      );
    case "gloves":
      return (
        <g {...S}>
          <path d="M10 36 L10 24 Q8 14 12 10 L14 18 L15 7 Q17 5 19 7 L19 17 L20 6 Q22 4 24 6 L24 17 L26 9 Q28 8 29 10 L28 22 Q30 18 33 19 Q33 26 27 32 L27 36 Z" fill={v === 1 ? m : c} />
          <rect x="9" y="30" width="19" height="7" rx="1.5" fill={v === 1 ? c : m} />
          {v === 2 && <circle cx="19" cy="24" r="2.6" fill={g} />}
        </g>
      );
    case "boots":
      return (
        <g {...S}>
          <path d="M12 4 H25 V24 Q34 26 35 32 V36 H8 V28 Q11 24 12 18 Z" fill={v === 2 ? m : c} />
          <rect x="11" y="4" width="15" height="5" rx="1" fill={v === 2 ? c : m} />
          <path d="M8 33 H35" stroke={dk} strokeWidth="2" />
          {v === 1 && <path d="M14 13 h9 M14 17 h9" stroke={m} strokeWidth="1.5" />}
          {v === 0 && <path d="M25 9 Q31 8 30 14" fill="none" stroke={m} strokeWidth="1.6" />}
        </g>
      );
    case "ring":
      return (
        <g {...S}>
          <ellipse cx="20" cy="25" rx="11" ry="9" fill="none" stroke={m} strokeWidth="4" />
          <ellipse cx="20" cy="25" rx="11" ry="9" fill="none" stroke="#0b0b10" strokeWidth=".8" />
          <path d={v === 1 ? "M14 15 L20 7 L26 15 Z" : "M15 15 h10 l-5 -8z"} fill={m} />
          <circle cx="20" cy={v === 2 ? 11 : 12} r={v === 2 ? 5.5 : 4.5} fill={g} />
        </g>
      );
    case "amulet":
      return (
        <g {...S}>
          <path d="M8 4 Q20 22 32 4" fill="none" stroke={m} strokeWidth="2" strokeDasharray="2 1.4" />
          {v === 0 && <path d="M20 16 L29 26 L20 37 L11 26 Z" fill={g} />}
          {v === 1 && <circle cx="20" cy="27" r="9" fill={g} />}
          {v === 2 && <path d="M20 16 l3 7 l7.5 .6 l-5.7 4.9 l1.8 7.3 l-6.6 -4 l-6.6 4 l1.8 -7.3 l-5.7 -4.9 l7.5 -.6z" fill={g} />}
          <circle cx="20" cy="15" r="2.4" fill={m} />
        </g>
      );
  }
  return null;
}

/* ------------------------------------------------------------------ */
/* Peças equipadas desenhadas no corpo dos heróis                      */
/* ------------------------------------------------------------------ */
export type GearLook = { helm?: number; armor?: number; gloves?: number; boots?: number; amulet?: number; ring?: number };

const col = (r?: number) => (r === undefined ? "#888" : RARITIES[r].color);

/** bota por cima do tênis/sapato (x = canto esquerdo do sapato) */
export function GearBoot({ r, x }: { r?: number; x: number }) {
  if (r === undefined) return null;
  const { m1, m2 } = metalOf(r);
  const c = col(r);
  return (
    <g className="gear gear-boot">
      <path d={`M${x + 1} 122 h${14} v10 q5 1 5 6 v2 h-${19} z`} fill={r >= 2 ? m2 : "#5a3a24"} stroke="#0b0b10" strokeWidth=".8" />
      <rect x={x + 0.5} y="121" width="15" height="3.4" rx="1" fill={c} stroke="#0b0b10" strokeWidth=".5" />
      {r >= 3 && <path d={`M${x + 15} 126 l4 -3 l-1 4 z`} fill={m1} stroke="#0b0b10" strokeWidth=".4" />}
    </g>
  );
}

/** luva em volta da mão (cx, cy = centro da mão) */
export function GearGlove({ r, cx, cy }: { r?: number; cx: number; cy: number }) {
  if (r === undefined) return null;
  const { m2 } = metalOf(r);
  const c = col(r);
  return (
    <g className="gear gear-glove">
      <circle cx={cx} cy={cy} r="4.6" fill={r >= 2 ? m2 : "#6a4424"} stroke="#0b0b10" strokeWidth=".7" />
      <rect x={cx - 4.2} y={cy - 7.5} width="8.4" height="3.2" rx="1" fill={c} stroke="#0b0b10" strokeWidth=".5" />
    </g>
  );
}

/** ombreiras + peitoral discreto (por cima da roupa) */
export function GearArmor({ r, w = 1 }: { r?: number; w?: number }) {
  if (r === undefined) return null;
  const { m1, m2 } = metalOf(r);
  const c = col(r);
  const l = 50 - 19 * w, rr = 50 + 19 * w;
  return (
    <g className="gear gear-armor">
      <path d={`M${l - 5} 78 q0 -9 9 -8 l3 8 q-6 3 -12 0z`} fill={m2} stroke="#0b0b10" strokeWidth=".8" />
      <path d={`M${rr + 5} 78 q0 -9 -9 -8 l-3 8 q6 3 12 0z`} fill={m2} stroke="#0b0b10" strokeWidth=".8" />
      <path d={`M${l - 3} 74 q4 -3 8 -2 M${rr + 3} 74 q-4 -3 -8 -2`} stroke={m1} strokeWidth="1" fill="none" />
      {r >= 1 && <path d="M43 80 L50 77 L57 80 L55 92 L50 95 L45 92 Z" fill={m2} stroke="#0b0b10" strokeWidth=".7" opacity=".92" />}
      {r >= 1 && <path d="M50 80 l3 4.5 l-3 4.5 l-3 -4.5z" fill={c} stroke="#0b0b10" strokeWidth=".4" />}
    </g>
  );
}

/** pingente no pescoço */
export function GearAmulet({ r }: { r?: number }) {
  if (r === undefined) return null;
  const c = col(r);
  return (
    <g className="gear gear-amulet">
      <path d="M45 71 Q50 79 55 71" stroke={metalOf(r).m1} strokeWidth=".9" fill="none" />
      <path d="M50 77 l2.4 3 l-2.4 3 l-2.4 -3z" fill={c} stroke="#0b0b10" strokeWidth=".4" />
    </g>
  );
}

/** diadema na testa (y = altura da testa) */
export function GearHelm({ r, y }: { r?: number; y: number }) {
  if (r === undefined) return null;
  const { m1, m2 } = metalOf(r);
  const c = col(r);
  return (
    <g className="gear gear-helm">
      <path d={`M29 ${y + 2} Q50 ${y - 6} 71 ${y + 2} L71 ${y + 5} Q50 ${y - 3} 29 ${y + 5} Z`} fill={m2} stroke="#0b0b10" strokeWidth=".7" />
      <path d={`M31 ${y + 2} Q50 ${y - 5} 69 ${y + 2}`} stroke={m1} strokeWidth=".8" fill="none" />
      <path d={`M50 ${y - 7} l3.4 4.5 l-3.4 4.5 l-3.4 -4.5z`} fill={c} stroke="#0b0b10" strokeWidth=".5" />
      {r >= 3 && (
        <>
          <path d={`M29 ${y + 2} q-7 -7 -6 -14 q4 6 9 9z`} fill={m1} stroke="#0b0b10" strokeWidth=".5" />
          <path d={`M71 ${y + 2} q7 -7 6 -14 q-4 6 -9 9z`} fill={m1} stroke="#0b0b10" strokeWidth=".5" />
        </>
      )}
    </g>
  );
}

/* ------------------------------------------------------------------ */
/* Baús (um visual para cada raridade)                                 */
/* ------------------------------------------------------------------ */
const CHEST_LOOK: Record<string, { body: string; dark: string; trim: string; gem?: string }> = {
  c: { body: "#8a5a2e", dark: "#5a3618", trim: "#b8895a" },
  f: { body: "#5a6070", dark: "#353a46", trim: "#9aa3b4" },
  r: { body: "#6a4a7a", dark: "#3e2a4a", trim: "#e8eef8", gem: "#9fd0ff" },
  e: { body: "#7a2a1a", dark: "#4a160c", trim: "#ffcf3d", gem: "#ff5a5a" },
  d: { body: "#1e3a6a", dark: "#10203e", trim: "#9fe7ff", gem: "#5ad1ff" },
  m: { body: "#4a1a4a", dark: "#2a0a2a", trim: "#ff9fd8", gem: "#ff5fae" },
  g: { body: "#6a2a4a", dark: "#40142a", trim: "#ff7ac6", gem: "#ffd34d" },
};

export function ChestArt({ kind, size = 30, open = false }: { kind: string; size?: number; open?: boolean }) {
  const L = CHEST_LOOK[kind] ?? CHEST_LOOK.c;
  return (
    <svg viewBox="0 0 36 30" width={size} height={size * 0.83} className={`chest-art chest-${kind} ${open ? "is-open" : ""}`} aria-hidden>
      {(kind === "d" || kind === "m") && <ellipse cx="18" cy="16" rx="18" ry="14" fill={L.gem} opacity=".25" className="chest-aura" />}
      <rect x="3" y="13" width="30" height="15" rx="2" fill={L.body} stroke="#120a06" strokeWidth="1" />
      <path d="M3 22 h30" stroke={L.dark} strokeWidth="1.2" />
      {kind === "c" && <path d="M3 17.5 h30 M3 25 h30" stroke={L.dark} strokeWidth=".8" />}
      <g className="chest-lid">
        <path d="M3 14 Q3 3 18 3 Q33 3 33 14 Z" fill={L.body} stroke="#120a06" strokeWidth="1" />
        <path d="M3 14 Q3 3 18 3 Q33 3 33 14" fill="none" stroke={L.trim} strokeWidth="2.2" />
        <path d="M10 4.6 V14 M26 4.6 V14" stroke={L.trim} strokeWidth="2" />
        {L.gem && <circle cx="18" cy="8" r="2.4" fill={L.gem} stroke="#120a06" strokeWidth=".6" />}
      </g>
      <rect x="3" y="12.6" width="30" height="2.8" fill={L.trim} stroke="#120a06" strokeWidth=".6" />
      <path d="M10 15 V28 M26 15 V28" stroke={L.trim} strokeWidth="2" />
      <rect x="15" y="12" width="6" height="8" rx="1.2" fill="#ffd34d" stroke="#120a06" strokeWidth=".8" />
      <circle cx="18" cy="16.5" r="1" fill="#120a06" />
      {kind === "d" && <path d="M6 9 l1.5 -3 l1.5 3 l-1.5 2z M29 9 l1.5 -3 l1.5 3 l-1.5 2z" fill="#cff6ff" />}
      {kind === "m" && <path className="item-spark" d="M31 2 l1 2.2 l2.2 1 l-2.2 1 l-1 2.2 l-1 -2.2 l-2.2 -1 l2.2 -1z" fill="#fff" />}
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* Cubo de Fusão                                                       */
/* ------------------------------------------------------------------ */
export function CubeArt({ size = 90, color = "#a855f7", spinning = false }: { size?: number; color?: string; spinning?: boolean }) {
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} className={`cube-art ${spinning ? "is-spin" : ""}`} style={{ ["--cc" as string]: color }} aria-hidden>
      <ellipse cx="50" cy="92" rx="30" ry="5" fill="#000" opacity=".35" />
      <g className="cube-body">
        <path d="M50 10 L86 28 L50 46 L14 28 Z" fill="#3a2a5a" stroke="#120a20" strokeWidth="1.5" />
        <path d="M14 28 L50 46 L50 88 L14 70 Z" fill="#2a1d44" stroke="#120a20" strokeWidth="1.5" />
        <path d="M86 28 L50 46 L50 88 L86 70 Z" fill="#20163a" stroke="#120a20" strokeWidth="1.5" />
        <path d="M50 18 L74 29 L50 40 L26 29 Z" fill="none" stroke={color} strokeWidth="1.6" className="cube-rune" />
        <path d="M22 40 L42 50 L42 74 L22 64 Z" fill="none" stroke={color} strokeWidth="1.4" className="cube-rune" />
        <path d="M78 40 L58 50 L58 74 L78 64 Z" fill="none" stroke={color} strokeWidth="1.4" className="cube-rune" />
        <circle cx="50" cy="29" r="4" fill={color} className="cube-core" />
        <path d="M32 57 l0 -6 M28 54 l8 0 M68 57 l0 -6 M64 54 l8 0" stroke={color} strokeWidth="1.4" className="cube-rune" />
      </g>
    </svg>
  );
}
