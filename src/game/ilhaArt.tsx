import { memo } from "react";
import { ILHA } from "./ilhaMap";

/** Chão da Ilha dos Ninjas: a imagem inteira do mapa (pixel art, sem suavizar). */
export function IlhaGround() {
  return <div className="xi-ground" style={{ width: ILHA.w, height: ILHA.h }} aria-hidden />;
}

/** Árvores, pedras, estátuas e moitas de grama em pé (billboards), só as perto da câmera. */
function IlhaDecoInner({ nx, ny }: { nx?: number; ny?: number }) {
  const near = (x: number, y: number) => nx == null || ny == null || (Math.abs(x - nx) < 1300 && y > ny - 1500 && y < ny + 700);
  return (
    <>
      {ILHA.objs.map((o) => {
        const w = ILHA.narrow.includes(o.i) ? 64 : 128;
        const bx = o.x + w / 2, by = o.y + 64;
        if (!near(bx, by)) return null;
        return (
          <span key={`o${o.x}-${o.y}`} className="xd xi-obj" style={{ left: bx, top: by }}>
            <img src={`/ilha/obj/${o.i}.png`} alt="" width={w} height={128} draggable={false} loading="lazy" decoding="async" />
          </span>
        );
      })}
      {ILHA.grass.map((g) => {
        if (!near(g.x, g.y)) return null;
        return (
          <span key={`g${g.x}-${g.y}`} className="xd xi-grass" style={{ left: g.x, top: g.y }}>
            <img src={`/ilha/obj/grass_${(g.k % 3) + 1}.png`} alt="" width={64} height={64} draggable={false} loading="lazy" decoding="async" />
          </span>
        );
      })}
    </>
  );
}
const IlhaDecoMemo = memo(IlhaDecoInner);
export function IlhaDeco({ near }: { near?: { x: number; y: number } }) {
  return <IlhaDecoMemo nx={near ? Math.round(near.x / 250) * 250 : undefined} ny={near ? Math.round(near.y / 250) * 250 : undefined} />;
}

/** Monstros da ilha: tira de quadros animada em CSS. */
export const PIX_MONS = { bamboo: [4, 4], spirit: [4, 4], raccoon: [6, 5], squid: [5, 4] } as Record<string, [number, number]>;
export function PixMonster({ kind, moving }: { kind: string; moving?: boolean }) {
  const [ni, nm] = PIX_MONS[kind];
  const n = moving ? nm : ni;
  return (
    <span className={`mon mon-pix mon-${kind}`} aria-hidden>
      <i className="mon-pix-sh" />
      <i className="mon-pix-img" style={{ backgroundImage: `url(/ilha/mob/${kind}-${moving ? "move" : "idle"}.png)`, ["--n" as string]: n }} />
    </span>
  );
}
