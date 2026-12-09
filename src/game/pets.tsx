import type { PetSpecies } from "./adventure";

/** Pets fofinhos em SVG (viewBox 60x50, pés em y=48). */
export function PetSprite({ species, size = 44, glow }: { species: PetSpecies; size?: number; glow?: string }) {
  if (species === "lupi") {
    // Lupi: modelo 3D (Meshy) renderizado no Blender
    return (
      <span className="pet pet-3d pet-lupi" style={{ width: size * 1.2, height: size * 1.3, ...(glow ? { filter: `drop-shadow(0 0 4px ${glow})` } : null) }} aria-hidden>
        <i className="mon-real-img" style={{ backgroundImage: "url(/selva/mount/pata-solo-idle.webp)", ["--n" as string]: 6 }} />
      </span>
    );
  }
  return (
    <svg viewBox="0 0 60 50" width={size} height={(size * 50) / 60} className={`pet pet-${species}`} aria-hidden style={glow ? { filter: `drop-shadow(0 0 4px ${glow})` } : undefined}>
      <ellipse cx="30" cy="48" rx="15" ry="2.2" fill="#000" opacity=".3" />
      <g className="pet-body">{BODIES[species]()}</g>
    </svg>
  );
}

const eye = (x: number, y: number, r = 2.2, c = "#1a1020") => (
  <g>
    <ellipse cx={x} cy={y} rx={r} ry={r * 1.2} fill={c} />
    <circle cx={x + r * 0.35} cy={y - r * 0.4} r={r * 0.38} fill="#fff" />
  </g>
);
const blush = (x: number, y: number) => <ellipse cx={x} cy={y} rx="2.4" ry="1.3" fill="#ff8fb8" opacity=".55" />;

/** corpo genérico de quatro patas, com cor e orelhas variáveis */
function quad(o: { body: string; belly: string; head?: string; ears: "pointy" | "round" | "long"; tail: React.ReactNode; extra?: React.ReactNode; earIn?: string; face?: React.ReactNode; stroke?: string }) {
  const st = o.stroke ?? "#00000040";
  const head = o.head ?? o.body;
  return (
    <>
      {o.tail}
      <ellipse cx="27" cy="36" rx="14" ry="9" fill={o.body} stroke={st} />
      <ellipse cx="27" cy="39" rx="8" ry="5" fill={o.belly} />
      <g className="pet-legs">
        <rect x="16" y="40" width="5" height="8" rx="2.4" fill={o.body} stroke={st} />
        <rect x="23" y="41" width="5" height="7" rx="2.4" fill={o.body} stroke={st} />
        <rect x="31" y="41" width="5" height="7" rx="2.4" fill={o.body} stroke={st} />
        <rect x="37" y="40" width="5" height="8" rx="2.4" fill={o.body} stroke={st} />
      </g>
      <g className="pet-head">
        {o.ears === "pointy" && <path d="M33 14 L36 2 L42 12 Z M47 12 L52 2 L54 15 Z" fill={head} stroke={st} />}
        {o.ears === "pointy" && o.earIn && <path d="M35.5 12 L36.6 5 L40 11 Z M48 11 L51.4 5 L52 13 Z" fill={o.earIn} />}
        {o.ears === "long" && <path d="M36 14 Q32 -4 38 -2 Q41 4 40 14 Z M46 14 Q48 -4 53 -1 Q53 6 49 15 Z" fill={head} stroke={st} />}
        {o.ears === "long" && o.earIn && <path d="M37 12 Q35 1 38 1 Q39.5 5 39 12 Z M47 12 Q49 1 51.5 2 Q51 7 48.5 13 Z" fill={o.earIn} />}
        {o.ears === "round" && <><circle cx="35" cy="12" r="4.5" fill={head} stroke={st} /><circle cx="51" cy="12" r="4.5" fill={head} stroke={st} /></>}
        <circle cx="43" cy="23" r="12.5" fill={head} stroke={st} />
        {o.face ?? (
          <>
            {eye(38.5, 22)}
            {eye(48, 22)}
            <path d="M42 27 l1.3 1.3 l1.3 -1.3" stroke="#1a1020" strokeWidth=".9" fill="none" />
            {blush(35.5, 26.5)}
            {blush(51, 26.5)}
          </>
        )}
        {o.extra}
      </g>
    </>
  );
}

const BODIES: Record<PetSpecies, () => React.ReactNode> = {
  lupi: () => null, // desenhado em 3D (ver PetSprite)
  chick: () => (
    <>
      <path d="M12 30 l-5 -3 l2 5 l-4 1 l6 2 Z" fill="#ffd34d" />
      <ellipse cx="30" cy="32" rx="16" ry="14" fill="#ffe066" stroke="#00000030" />
      <path d="M18 31 q-5 4 0 8 q5 -1 6 -5" fill="#ffd34d" stroke="#00000030" />
      <path d="M29 18 q1 -6 5 -6 q-2 3 0 5" fill="#ffd34d" />
      {eye(26, 28, 2)}
      {eye(36, 28, 2)}
      <path d="M29 32 l2.5 2.5 l2.5 -2.5 z" fill="#ff8a3d" />
      {blush(23, 33)}
      {blush(39, 33)}
      <path d="M25 46 v2 M35 46 v2" stroke="#ff8a3d" strokeWidth="1.6" />
    </>
  ),
  bunny: () =>
    quad({
      body: "#f6f1ee", belly: "#fff", ears: "long", earIn: "#ffc6d6",
      tail: <circle cx="12" cy="34" r="4.5" fill="#fff" stroke="#00000030" />,
    }),
  fox: () =>
    quad({
      body: "#f08a3d", belly: "#fff4e8", ears: "pointy", earIn: "#3a1a0a",
      tail: <path d="M14 32 Q0 26 4 16 Q12 22 16 30 Z" fill="#f08a3d" stroke="#00000040" />,
      extra: <path d="M37 26 Q43 32 49 26 Q47 33 43 33 Q39 33 37 26 Z" fill="#fff4e8" />,
    }),
  owl: () => (
    <>
      <ellipse cx="30" cy="30" rx="15" ry="17" fill="#9a6a3a" stroke="#00000040" />
      <ellipse cx="30" cy="35" rx="9" ry="10" fill="#e8cfa0" />
      <path d="M17 15 L20 8 L24 14 Z M43 15 L40 8 L36 14 Z" fill="#7a4a24" />
      <circle cx="24" cy="23" r="6" fill="#fff" /><circle cx="36" cy="23" r="6" fill="#fff" />
      {eye(24, 23, 3, "#2a1a10")}
      {eye(36, 23, 3, "#2a1a10")}
      <path d="M28 27 l2 3 l2 -3 z" fill="#ffb84d" />
      <path d="M16 28 Q10 34 16 42 M44 28 Q50 34 44 42" stroke="#7a4a24" strokeWidth="3" fill="none" />
      <path d="M25 46 v2 M35 46 v2" stroke="#ffb84d" strokeWidth="1.6" />
    </>
  ),
  wolf: () =>
    quad({
      body: "#8a93a6", belly: "#e8eef8", ears: "pointy", earIn: "#3a3e48",
      tail: <path d="M14 32 Q2 30 4 20 Q10 26 16 29 Z" fill="#8a93a6" stroke="#00000040" />,
      extra: <path d="M38 27 Q43 33 49 27 Q47 32 43 32 Q39 32 38 27 Z" fill="#e8eef8" />,
    }),
  turtle: () => (
    <>
      <rect x="16" y="38" width="6" height="8" rx="3" fill="#7fbf6a" />
      <rect x="34" y="38" width="6" height="8" rx="3" fill="#7fbf6a" />
      <path d="M8 38 Q10 18 28 18 Q46 18 46 38 Z" fill="#4a7a3a" stroke="#00000050" />
      <path d="M20 22 l8 -2 l8 2 l2 8 l-10 4 l-10 -4 z M12 34 l8 -4 M44 34 l-8 -4" fill="#5a9a4a" stroke="#2a4a20" strokeWidth=".8" />
      <circle cx="50" cy="30" r="8" fill="#9fd68a" stroke="#00000040" />
      {eye(48, 28, 1.8)}
      {eye(53, 28, 1.8)}
      <path d="M49 33 q2 1.5 4 0" stroke="#1a1020" strokeWidth=".9" fill="none" />
    </>
  ),
  unicorn: () =>
    quad({
      body: "#fbf7ff", belly: "#fff", ears: "pointy", earIn: "#ffc6e8", stroke: "#c9b8e0",
      tail: <path d="M14 30 Q2 28 6 40 Q10 34 14 36 Q8 30 14 30 Z" fill="#c084fc" />,
      extra: (
        <>
          <path d="M41 11 L44 -4 L47 11 Z" fill="#ffd34d" stroke="#c9962a" strokeWidth=".6" />
          <path d="M33 16 Q28 22 31 30 Q34 22 38 18 Z" fill="#ff9fcf" />
          <path d="M36 13 Q30 14 31 20" stroke="#60a5fa" strokeWidth="3" fill="none" />
        </>
      ),
    }),
  dragon: () =>
    quad({
      body: "#4ade80", belly: "#fef08a", ears: "round", stroke: "#166534",
      tail: <path d="M14 34 Q2 36 2 26 l3 2 l1 -4 l3 3 Q8 32 14 31 Z" fill="#4ade80" stroke="#166534" />,
      extra: (
        <>
          <path d="M34 12 L32 2 L38 10 Z M52 12 L54 2 L48 10 Z" fill="#fef08a" stroke="#a16207" strokeWidth=".6" />
          <path className="pet-wing" d="M20 30 Q12 12 28 18 Q24 24 26 30 Z" fill="#22c55e" stroke="#166534" />
        </>
      ),
    }),
  cat: () =>
    quad({
      body: "#ffffff", belly: "#fff", ears: "pointy", earIn: "#ffc6d6", stroke: "#d9d4e0",
      tail: <path d="M14 34 Q2 30 6 18 Q8 26 15 30 Z" fill="#fff" stroke="#d9d4e0" />,
      face: (
        <>
          {eye(38.5, 22, 2.8, "#2a6ad0")}
          {eye(48, 22, 2.8, "#2a6ad0")}
          <path d="M42 27 h2.6 l-1.3 1.4 z" fill="#f08aa8" />
          <path d="M43.3 28.4 q-1.6 2 -3 1 M43.3 28.4 q1.6 2 3 1" stroke="#c27a8a" strokeWidth=".7" fill="none" />
          {blush(35, 27)}
          {blush(51.5, 27)}
          <path d="M33 26 h-6 M53 26 h6" stroke="#cfc8d4" strokeWidth=".6" />
        </>
      ),
      extra: (
        <>
          <ellipse className="pet-halo" cx="43" cy="6" rx="8" ry="2.2" fill="none" stroke="#fde68a" strokeWidth="1.8" />
          <path className="pet-wing" d="M20 32 Q10 18 22 20 Q18 24 24 28 Z M24 30 Q16 14 30 22 Z" fill="#e0f2fe" stroke="#93c5fd" strokeWidth=".8" />
          <path d="M34 34 Q43 38 52 34" stroke="#7c3aed" strokeWidth="2.4" fill="none" />
          <circle cx="43" cy="37" r="1.8" fill="#fde68a" />
        </>
      ),
    }),
  tiger: () =>
    quad({
      body: "#f8fafc", belly: "#fff", ears: "round", stroke: "#94a3b8",
      tail: <path d="M14 32 Q2 30 4 20 Q9 27 16 29 Z" fill="#f8fafc" stroke="#94a3b8" />,
      extra: (
        <>
          <path d="M36 14 l2 5 M43 11 l0 5 M50 14 l-2 5 M17 32 l3 4 M23 29 l2 5 M30 29 l0 5" stroke="#1e293b" strokeWidth="1.6" strokeLinecap="round" />
          <circle cx="35" cy="12" r="2.2" fill="#f9a8d4" /><circle cx="51" cy="12" r="2.2" fill="#f9a8d4" />
        </>
      ),
    }),
};
