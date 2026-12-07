import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { HeroSprite } from "@/game/heroes";
import { HEROES, type HeroId } from "@/game/adventure";
import { sfx } from "@/game/sfx";
import { speak } from "@/game/voice";

type G = { id: number; hero: HeroId; source: string };
const WHY: Record<string, string> = {
  apoio: "Obrigado por apoiar o site! Ela chegou com a skin exclusiva e o pacote de bônus.",
  sala_secreta: "Você abriu a Caixa da Sala Secreta (5% de chance)! Que sorte!",
  presente: "O dono da guilda te mandou de presente!",
};

/** Comemoração quando uma heroína especial chega (apoio, Sala Secreta ou presente) */
export function GrantCelebration() {
  const [g, setG] = useState<G | null>(null);
  useEffect(() => {
    const on = (e: Event) => {
      const list = (e as CustomEvent<G[]>).detail ?? [];
      if (!list.length) return;
      setG(list[list.length - 1]);
      sfx("legend");
      speak(`Yatta! A ${HEROES[list[list.length - 1].hero]?.name ?? "heroína"} entrou para o seu grupo!`);
    };
    window.addEventListener("hero-granted", on);
    return () => window.removeEventListener("hero-granted", on);
  }, []);
  if (!g || typeof document === "undefined") return null;
  const def = HEROES[g.hero];
  return createPortal(
    <div className="vp-back" onClick={() => setG(null)}>
      <div className="grant-card" onClick={(e) => e.stopPropagation()}>
        <span className="grant-rays" />
        <div className="grant-fig"><HeroSprite id={g.hero} pose="happy" weapon="#ff2d6f" wr={7} /></div>
        <b className="grant-title">💖 {def?.name} chegou!</b>
        <span className="grant-sub">{def?.cls} · {def?.role}</span>
        <p>{WHY[g.source] ?? "Nova heroína liberada!"}</p>
        <small>Ela já está em Heróis e entra no grupo se tiver vaga.</small>
        <button className="sup-btn" onClick={() => setG(null)}>Bora jogar!</button>
      </div>
    </div>,
    document.body,
  );
}
