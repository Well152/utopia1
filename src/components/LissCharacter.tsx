/** Liss em corpo inteiro, montada em partes (cabeça, tronco e pernas) para animar. */
export type LissPose = "idle" | "walk" | "wave" | "dance" | "sit" | "fall" | "happy" | "sleep";

export function LissCharacter({ pose, talking }: { pose: LissPose; talking: boolean }) {
  return (
    <div className={`liss pose-${pose} ${talking ? "is-talking" : ""}`} aria-hidden>
      <span className="liss-shadow" />
      <div className="liss-body">
        <img className="liss-leg liss-leg-l" src="/liss/leg-l.webp" alt="" draggable={false} />
        <img className="liss-leg liss-leg-r" src="/liss/leg-r.webp" alt="" draggable={false} />
        <img className="liss-torso" src="/liss/torso.webp" alt="" draggable={false} />
        <img className="liss-head" src="/liss/head.webp" alt="" draggable={false} />
      </div>
      <span className="liss-fx liss-hearts">💗</span>
      <span className="liss-fx liss-zzz">z<b>z</b><i>z</i></span>
      <span className="liss-fx liss-notes">♪</span>
    </div>
  );
}
