import { memo } from "react";
import { SELVA, SELVA_KINDS } from "./selvaMap";
import { NATURE } from "./natureSprites";

const CX = SELVA.w / SELVA.chunk, CY = SELVA.h / SELVA.chunk;

/** Chão das Terras Selvagens: pedaços de imagem, só os perto do jogador. */
function GroundInner({ cx, cy }: { cx: number; cy: number }) {
  const out = [];
  for (let y = Math.max(0, cy - 2); y <= Math.min(CY - 1, cy + 1); y++)
    for (let x = Math.max(0, cx - 2); x <= Math.min(CX - 1, cx + 2); x++)
      out.push(
        <img key={`${x}-${y}`} className="xs-chunk" src={`/selva/chao/${x}-${y}.webp`} alt="" draggable={false} decoding="async"
          style={{ left: x * SELVA.chunk, top: y * SELVA.chunk, width: SELVA.chunk + 1, height: SELVA.chunk + 1 }} />,
      );
  return <div className="xs-ground" style={{ width: SELVA.w, height: SELVA.h }} aria-hidden>{out}</div>;
}
const GroundMemo = memo(GroundInner);
export function SelvaGround({ near }: { near: { x: number; y: number } }) {
  return <GroundMemo cx={Math.floor(near.x / SELVA.chunk)} cy={Math.floor(near.y / SELVA.chunk)} />;
}

/** Árvores, pinheiros, pedras e arbustos (billboards), só os perto da câmera. */
function DecoInner({ nx, ny }: { nx: number; ny: number }) {
  return (
    <>
      {SELVA.deco.map(([k, i, x, y, s]) => {
        if (Math.abs(x - nx) > 1150 || y < ny - 1250 || y > ny + 650) return null;
        const n = NATURE[SELVA_KINDS[k]]?.[i];
        if (!n) return null;
        const sc = s / 100;
        return (
          <span key={`${x}-${y}`} className="xd xs-nat" style={{ left: x, top: y, width: n.w * sc, height: n.h * sc, marginTop: (n.h - n.ay) * sc }}>
            <i className="xs-nat-sh" style={{ top: n.ay * sc, width: n.w * sc * 0.6, height: n.w * sc * 0.2 }} />
            <img src={`/nature/${n.f}`} alt="" draggable={false} loading="lazy" decoding="async"
              style={{ left: (n.w / 2 - n.ax) * sc, top: 0, width: n.w * sc, height: n.h * sc }} />
          </span>
        );
      })}
    </>
  );
}
const DecoMemo = memo(DecoInner);
export function SelvaDeco({ near }: { near: { x: number; y: number } }) {
  return <DecoMemo nx={Math.round(near.x / 250) * 250} ny={Math.round(near.y / 250) * 250} />;
}

/** Monstros 3D (CC0) renderizados no ângulo da câmera: [quadros parado, andando, atacando], escala. */
export const REAL_MONS: Record<string, { idle: number; move: number; attack?: number; s: number; f?: string }> = {
  lobisomem: { idle: 1, move: 8, s: 0.95 },
  yeti: { idle: 1, move: 8, s: 1.05 },
  golemr: { idle: 1, move: 8, s: 1.15, f: "golem" },
  zumbi: { idle: 1, move: 8, s: 0.85 },
  criatura: { idle: 6, move: 8, attack: 5, s: 0.95 },
  orc: { idle: 6, move: 8, attack: 5, s: 0.8 },
  demonio: { idle: 6, move: 8, attack: 5, s: 0.8 },
  demazul: { idle: 6, move: 8, attack: 5, s: 0.8 },
};
export function RealMonster({ kind, moving, attacking }: { kind: string; moving?: boolean; attacking?: boolean }) {
  const m = REAL_MONS[kind];
  const st = attacking && m.attack ? "attack" : moving ? "move" : "idle";
  const n = st === "attack" ? m.attack! : st === "move" ? m.move : m.idle;
  return (
    <span className={`mon mon-real mon-${kind} is-${st} ${n > 1 ? "" : "is-still"}`} style={{ ["--s" as string]: m.s }} aria-hidden>
      <i className="mon-real-sh" />
      <i className="mon-real-img" style={{ backgroundImage: `url(/selva/mob/${m.f ?? kind}-${st}.webp)`, ["--n" as string]: n }} />
    </span>
  );
}

/** Liss 3D (modelo do Meshy, animada no Blender) — 5 ângulos renderizados; os outros 3 são espelhados (scaleX). */
export type Dir5 = "s" | "se" | "e" | "ne" | "n";
/** direção na tela (x para a direita, y para baixo) -> ângulo do sprite + lado (1 direita, -1 esquerda, 0 = mantém) */
export function dir8(vx: number, vy: number): { d: Dir5; f: 1 | -1 | 0 } {
  const a = (Math.atan2(vy, vx) * 180) / Math.PI; // 0 = direita, 90 = baixo
  const A = Math.abs(a);
  const side: 1 | -1 = A <= 90 ? 1 : -1;
  if (a >= 67.5 && a <= 112.5) return { d: "s", f: 0 };
  if (a <= -67.5 && a >= -112.5) return { d: "n", f: 0 };
  if (A < 22.5 || A > 157.5) return { d: "e", f: side };
  return { d: a > 0 ? "se" : "ne", f: side };
}
const LISS_N = { idle: 8, move: 12, attack: 6, ride: 4 } as const;
export function Liss3D({ st, dir = "se" }: { st: "idle" | "move" | "attack" | "ride"; dir?: Dir5 }) {
  const url = st === "ride" ? "/selva/mob/liss-ride.webp" : `/selva/mob/liss-${st}-${dir}.webp`;
  return (
    <span className={`liss3d is-${st}`} aria-hidden>
      <i className="mon-real-sh" />
      <i className="mon-real-img" style={{ backgroundImage: `url(${url})`, ["--n" as string]: LISS_N[st] }} />
    </span>
  );
}
