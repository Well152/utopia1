import { useEffect, useMemo, useState } from "react";

type Burst = { id: number; x: number; y: number };

/** Pétalas caindo pelo site, explosão de pétalas ao marcar boss e brilho que segue o mouse nos cartões. */
export function SiteEffects({ petals, intensity, animations }: { petals: boolean; intensity: number; animations: boolean }) {
  const [bursts, setBursts] = useState<Burst[]>([]);
  const count = Math.round(Math.max(0, Math.min(100, intensity)) / 100 * 22) + 6;

  const items = useMemo(
    () =>
      Array.from({ length: count }).map((_, i) => ({
        left: (i * 61) % 100,
        delay: (i * 1.7) % 14,
        dur: 12 + ((i * 7) % 10),
        size: 7 + ((i * 5) % 7),
        drift: ((i % 2 ? 1 : -1) * (30 + ((i * 13) % 60))),
      })),
    [count],
  );

  // brilho que segue o mouse
  useEffect(() => {
    if (!animations) return;
    const onMove = (e: PointerEvent) => {
      const el = (e.target as HTMLElement | null)?.closest?.(".boss-card, .stat-card, .spawn-tile, .member-card") as HTMLElement | null;
      if (!el) return;
      const r = el.getBoundingClientRect();
      el.style.setProperty("--mx", `${e.clientX - r.left}px`);
      el.style.setProperty("--my", `${e.clientY - r.top}px`);
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => window.removeEventListener("pointermove", onMove);
  }, [animations]);

  // explosão de pétalas
  useEffect(() => {
    if (!animations) return;
    let id = 0;
    const add = (x: number, y: number) => {
      const b = { id: ++id, x, y };
      setBursts((prev) => [...prev.slice(-4), b]);
      setTimeout(() => setBursts((prev) => prev.filter((p) => p.id !== b.id)), 1200);
    };
    const onDown = (e: PointerEvent) => {
      const t = e.target as HTMLElement | null;
      if (t?.closest?.(".spawn-btn, [data-burst]")) add(e.clientX, e.clientY);
    };
    const onEvt = (e: Event) => {
      const d = (e as CustomEvent<{ x: number; y: number }>).detail;
      add(d?.x ?? window.innerWidth / 2, d?.y ?? window.innerHeight / 2);
    };
    window.addEventListener("pointerdown", onDown);
    window.addEventListener("petal-burst", onEvt);
    return () => {
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("petal-burst", onEvt);
    };
  }, [animations]);

  return (
    <>
      {petals && (
        <div className="site-petals" aria-hidden>
          {items.map((p, i) => (
            <span
              key={i}
              style={
                {
                  left: `${p.left}%`,
                  width: p.size,
                  height: p.size * 0.75,
                  animationDelay: `${p.delay}s`,
                  animationDuration: `${p.dur}s`,
                  "--drift": `${p.drift}px`,
                } as React.CSSProperties
              }
            />
          ))}
        </div>
      )}
      {bursts.map((b) => (
        <div key={b.id} className="petal-burst" style={{ left: b.x, top: b.y }} aria-hidden>
          {Array.from({ length: 10 }).map((_, i) => (
            <span key={i} style={{ "--a": `${i * 36}deg` } as React.CSSProperties} />
          ))}
        </div>
      ))}
    </>
  );
}
