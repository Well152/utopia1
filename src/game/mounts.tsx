import type { ReactNode } from "react";
import { MOUNTS, RARITIES, type useAdvStore } from "./adventure";

/** Montarias desenhadas (vista de lado, olhando para a direita). Pernas animadas quando `moving`. */
export function MountSprite({ id, moving = false, size = 96, rider }: { id: string; moving?: boolean; size?: number; rider?: "liss" }) {
  if (id in MOUNT_3D) {
    // montaria 3D (modelo do Meshy renderizado no Blender); com a Liss já montada quando ela é a cavaleira
    const m = MOUNT_3D[id];
    return (
      <span className={`mount mount-3d mount-${id} ${moving ? "is-moving" : ""}`} style={{ width: size, height: (size * m.h) / m.w }} aria-hidden>
        <i className="mon-real-img" style={{ backgroundImage: `url(/selva/mount/${id}-${rider ?? "solo"}-${moving ? "move" : "idle"}.webp)`, ["--n" as string]: m.n }} />
      </span>
    );
  }
  const body = ART[id] ?? ART.lobo;
  return (
    <svg viewBox="0 0 120 80" width={size} height={(size * 80) / 120} className={`mount mount-${id} ${moving ? "is-moving" : ""}`} aria-hidden>
      <ellipse cx="60" cy="76" rx="40" ry="4" fill="#000" opacity=".3" />
      {body}
    </svg>
  );
}

/** montarias 3D: tamanho do quadro (px do render) e nº de quadros */
export const MOUNT_3D: Record<string, { w: number; h: number; n: number }> = { pata: { w: 290, h: 315, n: 6 } };

const legs = (c: string, dark: string, xs: number[], top = 50, len = 22, w = 7) => (
  <>
    {xs.map((x, i) => (
      <g key={i} className={`mt-leg ${i % 2 ? "mt-leg-b" : "mt-leg-a"}`} style={{ transformOrigin: `${x + w / 2}px ${top}px` }}>
        <rect x={x} y={top} width={w} height={len} rx={3} fill={i < 2 ? dark : c} />
        <rect x={x - 1} y={top + len - 4} width={w + 2} height={5} rx={2} fill="#2a2420" />
      </g>
    ))}
  </>
);

const ART: Record<string, ReactNode> = {
  lobo: (
    <>
      {legs("#5b5f73", "#43465a", [30, 40, 78, 88])}
      <path d="M18 40 q-14 -6 -12 -22 q6 10 16 14z" fill="#43465a" className="mt-tail" />
      <ellipse cx="58" cy="44" rx="38" ry="14" fill="#5b5f73" />
      <path d="M30 36 q28 -8 56 0" stroke="#7a7f96" strokeWidth="5" fill="none" />
      <path d="M88 40 q6 -18 18 -18 l10 8 l-6 8 q-6 6 -18 8z" fill="#5b5f73" />
      <path d="M100 22 l2 -10 l6 10z M94 24 l0 -9 l6 8z" fill="#43465a" />
      <circle cx="106" cy="30" r="2" fill="#7cf3ff" />
      <path d="M114 36 l4 2 l-4 2z" fill="#222" />
    </>
  ),
  tigre: (
    <>
      {legs("#f59e0b", "#d97706", [30, 40, 78, 88])}
      <path d="M18 42 q-16 -2 -14 -20 q4 8 16 14z" fill="#f59e0b" className="mt-tail" />
      <ellipse cx="58" cy="44" rx="38" ry="15" fill="#f59e0b" />
      <path d="M40 31 l4 10 M52 30 l3 12 M64 30 l2 12 M76 31 l-1 11" stroke="#3b2a1a" strokeWidth="3.5" strokeLinecap="round" />
      <ellipse cx="58" cy="52" rx="28" ry="6" fill="#fde68a" />
      <circle cx="100" cy="34" r="14" fill="#f59e0b" />
      <path d="M90 22 l2 -6 l6 4z M108 22 l-2 -6 l-6 4z" fill="#d97706" />
      <ellipse cx="106" cy="40" rx="8" ry="5" fill="#fde68a" />
      <path d="M94 30 l5 2 M96 26 l4 3" stroke="#3b2a1a" strokeWidth="2" />
      <circle cx="104" cy="31" r="2" fill="#16a34a" />
      <path d="M62 30 q6 -10 16 -6 l-4 10z" fill="#7f1d1d" />
    </>
  ),
  cavalo: (
    <>
      {legs("#f8fafc", "#e2e8f0", [32, 42, 76, 86], 50, 24, 6)}
      <path d="M22 40 q-16 4 -18 18 q10 -6 20 -10z" fill="#fde68a" className="mt-tail" />
      <ellipse cx="58" cy="44" rx="36" ry="14" fill="#f8fafc" />
      <path d="M84 40 q4 -24 14 -30 l8 2 q4 8 -2 14 l-8 4 q-2 8 -6 12z" fill="#f8fafc" />
      <path d="M92 10 q-12 4 -14 24 q6 -6 10 -10 q-2 -6 4 -14z" fill="#fde68a" className="mt-mane" />
      <ellipse cx="106" cy="20" rx="6" ry="4" fill="#f8fafc" />
      <circle cx="101" cy="15" r="1.8" fill="#1e3a8a" />
      <path d="M28 34 q30 -10 56 0 q-26 6 -56 0z" fill="#c9a84c" opacity=".9" />
      <path d="M40 30 q-6 -10 -16 -6 q8 4 12 10z M62 28 q2 -12 14 -12 q-6 6 -8 14z" fill="#e0f2fe" opacity=".85" className="mt-wing" />
    </>
  ),
  dragao: (
    <>
      {legs("#991b1b", "#7f1d1d", [32, 44, 74, 86], 50, 20, 8)}
      <path d="M22 44 q-18 2 -20 -14 q8 6 14 4 q-2 -6 4 -8z" fill="#b91c1c" className="mt-tail" />
      <ellipse cx="58" cy="44" rx="38" ry="15" fill="#b91c1c" />
      <ellipse cx="58" cy="52" rx="28" ry="6" fill="#fca5a5" />
      <path d="M36 32 l4 -6 l4 6 M50 30 l4 -7 l4 7 M64 30 l4 -7 l4 7" fill="#7f1d1d" />
      <path d="M48 32 q-10 -30 -34 -26 q14 8 18 24 q6 -6 16 2z" fill="#7f1d1d" className="mt-wing" />
      <path d="M86 40 q4 -18 18 -20 l12 6 l-4 10 q-8 6 -20 8z" fill="#b91c1c" />
      <path d="M100 20 l-4 -10 l8 6z M108 22 l2 -10 l4 10z" fill="#fde68a" />
      <circle cx="108" cy="30" r="2.2" fill="#fde047" />
      <path d="M116 34 q6 -2 10 2 q-4 4 -10 0z" fill="#fb923c" className="mt-fire" />
    </>
  ),
  fenix: (
    <>
      <g className="mt-leg mt-leg-a" style={{ transformOrigin: "56px 54px" }}><path d="M56 54 l-4 18 M64 54 l2 18" stroke="#f59e0b" strokeWidth="3" /></g>
      <path d="M20 40 q-18 10 -16 30 q8 -14 18 -18 q-6 10 -2 22 q6 -16 14 -22z" fill="#f97316" className="mt-tail" />
      <ellipse cx="58" cy="44" rx="30" ry="14" fill="#f97316" />
      <ellipse cx="60" cy="48" rx="20" ry="7" fill="#fde047" />
      <path d="M50 36 q-14 -34 -44 -30 q20 10 24 28 q8 -8 20 2z" fill="#ef4444" className="mt-wing" />
      <path d="M56 36 q2 -30 30 -34 q-14 12 -14 30z" fill="#fb923c" className="mt-wing mt-wing-b" />
      <path d="M84 40 q6 -14 18 -12 l8 6 l-8 6z" fill="#f97316" />
      <path d="M96 28 q-2 -12 8 -16 q-2 8 2 12z" fill="#fde047" className="mt-fire" />
      <path d="M110 34 l8 2 l-8 3z" fill="#fbbf24" />
      <circle cx="102" cy="32" r="2" fill="#7f1d1d" />
    </>
  ),
};

/** lista de montarias para escolher (usada na Exploração e na Aventura) */
export function MountList({ store }: { store: ReturnType<typeof useAdvStore> }) {
  const s = store.s;
  return (
    <div className="xmt-grid">
      {MOUNTS.map((mt) => {
        const has = s.mounts.owned.includes(mt.id);
        const on = s.mounts.active === mt.id;
        return (
          <button key={mt.id} className={`xmt-card ${on ? "is-on" : ""} ${has ? "" : "is-locked"}`} style={{ ["--rc" as string]: RARITIES[mt.r].color }} disabled={!has} onClick={() => store.setMount(on ? null : mt.id)}>
            <span className="xmt-fig"><MountSprite id={mt.id} size={110} moving={on} /></span>
            <b style={{ color: RARITIES[mt.r].color }}>{has ? mt.name : "???"}</b>
            <small>{RARITIES[mt.r].name} · +{mt.speed}% velocidade</small>
            <small>+{mt.atk}% ataque · +{mt.hp}% vida (vale no jogo todo)</small>
            <small className="font-bold">{!has ? "Não conquistada" : on ? "Montada ✓ (clique para descer)" : "Clique para montar"}</small>
          </button>
        );
      })}
    </div>
  );
}

