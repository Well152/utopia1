import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BellRing, ChevronDown, Lightbulb, Sparkles, Swords, Trophy, X } from "lucide-react";
import type { Boss } from "@/data/bosses";
import { formatMinutes24, nowMinutesInRegion } from "@/hooks/use-region";
import { useGuildData } from "@/hooks/use-guild-data";
import { parseSpawn, todayBR } from "@/lib/spawn";
import { LissCharacter, type LissPose } from "@/components/LissCharacter";

export const MASCOT_NAME = "Liss";

type Line = { text: string; action?: { label: string; run: () => void } };

const TIPS = [
  "Dica: clique num horário do cartão para marcar aquele spawn específico.",
  "Dica: o filtro \"Só faltando\" mostra apenas os bosses que você ainda não fez.",
  "Dica: no Ranking dá para ver quem mais caçou na semana. Bora subir no pódio?",
  "Dica: troque o servidor (SA, NA, EU) no relógio e os horários se ajustam sozinhos.",
  "Dica: no celular, o sininho no topo liga o alerta de spawn.",
  "Dica: na página Membros você vê quem está online agora.",
];

function greeting() {
  const h = new Date().getHours();
  if (h < 5) return "Madrugada de caçada, hein?";
  if (h < 12) return "Bom dia!";
  if (h < 18) return "Boa tarde!";
  return "Boa noite!";
}

/** Mensagem pública para a Uta falar algo (ex.: depois de marcar um boss). */
export function lissSay(text: string) {
  window.dispatchEvent(new CustomEvent("uta-say", { detail: text }));
}

export function useUtaBrain({
  bosses,
  region,
  userId,
  nome,
  alertsOn,
  toggleAlerts,
  name = MASCOT_NAME,
}: {
  bosses: Boss[];
  region: string;
  userId?: string;
  nome?: string;
  alertsOn: boolean;
  toggleAlerts: () => void;
  name?: string;
}) {
  const { kills, profiles } = useGuildData();

  const nextSpawns = useCallback(() => {
    const now = nowMinutesInRegion(region);
    const list: { boss: Boss; m: number; diff: number }[] = [];
    for (const b of bosses)
      for (const s of b.spawns) {
        const m = parseSpawn(s);
        if (m < 0) continue;
        list.push({ boss: b, m, diff: ((m - now) % 1440 + 1440) % 1440 });
      }
    list.sort((a, b) => a.diff - b.diff);
    return list;
  }, [bosses, region]);

  const myToday = useMemo(() => {
    const d = todayBR();
    return new Set(kills.filter((k) => k.user_id === userId && k.kill_date === d).map((k) => k.boss_key)).size;
  }, [kills, userId]);

  const topToday = useMemo(() => {
    const d = todayBR();
    const c = new Map<string, number>();
    for (const k of kills) if (k.kill_date === d) c.set(k.user_id, (c.get(k.user_id) ?? 0) + 1);
    const best = [...c.entries()].sort((a, b) => b[1] - a[1])[0];
    return best ? { nome: profiles[best[0]]?.nome ?? "Alguém", n: best[1] } : null;
  }, [kills, profiles]);

  const first = (nome ?? "").split(/[\s|]+/).filter((p) => /[a-z0-9]/i.test(p)).pop() ?? "guerreiro";

  const answers = {
    next: (): Line => {
      const l = nextSpawns();
      if (!l.length) return { text: "Não encontrei horários cadastrados agora." };
      const n = l[0];
      const same = l.filter((x) => x.diff === n.diff).map((x) => x.boss.nome);
      const quando = n.diff === 0 ? "agora mesmo" : `em ${n.diff} min`;
      return {
        text: `${same.slice(0, 3).join(", ")}${same.length > 3 ? ` e mais ${same.length - 3}` : ""} nasce${same.length > 1 ? "m" : ""} ${quando} (${formatMinutes24(n.m, 0)} no ${region}).`,
      };
    },
    progress: (): Line => {
      const total = bosses.length;
      if (myToday === 0) return { text: `Hoje você ainda não marcou nenhum boss, ${first}. Que tal começar pelo próximo?` };
      if (myToday >= total) return { text: `Você fez todos os ${total} bosses hoje. Lenda! 🏆` };
      return { text: `Você já fez ${myToday} de ${total} bosses hoje. Faltam ${total - myToday}. Continua assim! 💪` };
    },
    top: (): Line =>
      topToday
        ? { text: `Quem mais caçou hoje até agora: ${topToday.nome}, com ${topToday.n} kill${topToday.n > 1 ? "s" : ""}.` }
        : { text: "Ninguém marcou boss hoje ainda. Seja o primeiro!" },
    tip: (): Line => ({ text: TIPS[Math.floor(Math.random() * TIPS.length)] }),
    alert: (): Line =>
      alertsOn
        ? { text: "Seu alerta de spawn está ligado. Eu aviso antes de cada boss! 🔔" }
        : { text: "Quer que eu te avise antes dos bosses nascerem?", action: { label: "Ligar alerta", run: toggleAlerts } },
  };

  const ambient = (): Line => {
    const pool = [answers.next, answers.next, answers.progress, answers.top, answers.tip, answers.alert];
    return pool[Math.floor(Math.random() * pool.length)]();
  };

  return { answers, ambient, hello: (): Line => ({ text: `${greeting()} Eu sou a ${name}, assistente da Utopia. Me chama se precisar! ✨` }) };
}

export function MascotAssistant(props: Parameters<typeof useUtaBrain>[0]) {
  const brain = useUtaBrain(props);
  const brainRef = useRef(brain);
  brainRef.current = brain;
  const [line, setLine] = useState<Line | null>(null);
  const [typed, setTyped] = useState("");
  const [open, setOpen] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [pose, setPose] = useState<LissPose>("idle");
  const [dir, setDir] = useState<1 | -1>(1);
  const [side, setSide] = useState<"left" | "right">("left");

  const wrap = useRef<HTMLDivElement>(null);
  const pos = useRef({ x: 300, y: 0, tx: 300, vy: 0 });
  const mode = useRef<"auto" | "drag" | "fall" | "busy">("auto");
  const drag = useRef({ id: -1, dx: 0, dy: 0, sx: 0, sy: 0, moved: false });

  const bounds = () => {
    const w = window.innerWidth;
    const desktop = w >= 1024;
    return { min: desktop ? 268 : 4, max: w - (desktop ? 200 : 150), floor: desktop ? 2 : 66 };
  };

  const say = useCallback((l: Line) => {
    setLine(l);
    if (mode.current === "auto") {
      mode.current = "busy";
      setPose("wave");
      setTimeout(() => {
        setPose("idle");
        if (mode.current === "busy") mode.current = "auto";
      }, 1800);
    }
  }, []);

  // digitação
  useEffect(() => {
    if (!line) return;
    setTyped("");
    let i = 0;
    const t = setInterval(() => {
      i += 2;
      setTyped(line.text.slice(0, i));
      if (i >= line.text.length) clearInterval(t);
    }, 22);
    return () => clearInterval(t);
  }, [line]);

  useEffect(() => {
    if (!line || open) return;
    const t = setTimeout(() => setLine(null), 11000);
    return () => clearTimeout(t);
  }, [line, open]);

  // falas automáticas
  useEffect(() => {
    try {
      setHidden(localStorage.getItem("uta-hidden") === "1");
    } catch {
      /* ignore */
    }
    const b = bounds();
    pos.current.x = pos.current.tx = b.min + 40;
    const first = setTimeout(() => say(brainRef.current.hello()), 2500);
    const loop = setInterval(() => say(brainRef.current.ambient()), 45000);
    const onSay = (e: Event) => {
      say({ text: (e as CustomEvent<string>).detail });
      setPose("happy");
      setTimeout(() => setPose("idle"), 1600);
    };
    window.addEventListener("uta-say", onSay);
    return () => {
      clearTimeout(first);
      clearInterval(loop);
      window.removeEventListener("uta-say", onSay);
    };
  }, [say]);

  // motor de movimento
  useEffect(() => {
    if (hidden) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const p = pos.current;
      const b = bounds();
      if (mode.current === "fall") {
        p.vy -= 1400 * dt;
        p.y = Math.max(0, p.y + p.vy * dt);
        if (p.y === 0) {
          mode.current = "busy";
          setPose("happy");
          setTimeout(() => {
            setPose("idle");
            mode.current = "auto";
          }, 1200);
        }
      } else if (mode.current === "auto" && Math.abs(p.tx - p.x) > 1) {
        const step = 70 * dt * Math.sign(p.tx - p.x);
        p.x = Math.abs(p.tx - p.x) < Math.abs(step) ? p.tx : p.x + step;
        if (Math.abs(p.tx - p.x) <= 1) setPose((ps) => (ps === "walk" ? "idle" : ps));
      }
      p.x = Math.min(Math.max(p.x, b.min), Math.max(b.min, b.max));
      if (wrap.current) wrap.current.style.transform = `translate(${p.x}px, ${-(p.y + b.floor)}px)`;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    const brainLoop = setInterval(() => {
      if (mode.current !== "auto" || open) return;
      const b = bounds();
      const r = Math.random();
      if (r < 0.45) {
        const tx = b.min + Math.random() * Math.max(0, b.max - b.min);
        pos.current.tx = tx;
        setDir(tx > pos.current.x ? 1 : -1);
        setPose("walk");
      } else if (r < 0.62) setPose("dance");
      else if (r < 0.8) setPose(new Date().getHours() < 6 ? "sleep" : "sit");
      else if (r < 0.9) setPose("wave");
      else setPose("idle");
      setSide(pos.current.x > window.innerWidth / 2 ? "right" : "left");
    }, 4500);
    return () => {
      cancelAnimationFrame(raf);
      clearInterval(brainLoop);
    };
  }, [hidden, open]);

  const setHide = (v: boolean) => {
    setHidden(v);
    try {
      localStorage.setItem("uta-hidden", v ? "1" : "0");
    } catch {
      /* ignore */
    }
  };

  const onPointerDown = (e: React.PointerEvent) => {
    const b = bounds();
    const p = pos.current;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    drag.current = { id: e.pointerId, dx: e.clientX - p.x, dy: window.innerHeight - e.clientY - (p.y + b.floor), sx: e.clientX, sy: e.clientY, moved: false };
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (d.id !== e.pointerId) return;
    if (!d.moved && Math.hypot(e.clientX - d.sx, e.clientY - d.sy) < 6) return;
    if (!d.moved) {
      d.moved = true;
      mode.current = "drag";
      setPose("fall");
    }
    const b = bounds();
    const p = pos.current;
    p.x = p.tx = e.clientX - d.dx;
    p.y = Math.max(0, window.innerHeight - e.clientY - d.dy - b.floor);
  };
  const onPointerUp = (e: React.PointerEvent) => {
    const d = drag.current;
    if (d.id !== e.pointerId) return;
    drag.current.id = -1;
    if (d.moved) {
      pos.current.vy = 0;
      mode.current = "fall";
      setSide(pos.current.x > window.innerWidth / 2 ? "right" : "left");
      say({ text: ["Uiii! Me põe no chão com cuidado! 😵", "Voandooo! ✨", "Hehe, gostei do passeio!"][Math.floor(Math.random() * 3)] });
      return;
    }
    setSide(pos.current.x > window.innerWidth / 2 ? "right" : "left");
    setOpen((o) => !o);
    if (!line) say(brain.answers.next());
  };

  if (hidden) {
    return (
      <button onClick={() => setHide(false)} className="uta-peek" title={`Chamar a ${props.name ?? MASCOT_NAME}`} aria-label={`Chamar a ${props.name ?? MASCOT_NAME}`}>
        <img src="/liss/face.webp" alt="" />
      </button>
    );
  }

  const quick = [
    { icon: Swords, label: "Próximo boss", run: () => say(brain.answers.next()) },
    { icon: Sparkles, label: "Meu progresso", run: () => say(brain.answers.progress()) },
    { icon: Trophy, label: "Quem mais caçou?", run: () => say(brain.answers.top()) },
    { icon: BellRing, label: "Alertas", run: () => say(brain.answers.alert()) },
    { icon: Lightbulb, label: "Dica", run: () => say(brain.answers.tip()) },
  ];

  return (
    <div ref={wrap} className="uta-walker">
      {(line || open) && (
        <div className={`uta-bubble uta-bubble-${side}`}>
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#ff7ac6]">
              <span className="uta-live" /> {props.name ?? MASCOT_NAME} · IA da guilda
            </span>
            <button onClick={() => { setOpen(false); setLine(null); }} className="text-muted-foreground hover:text-foreground" aria-label="Fechar">
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <p className="min-h-[2.5rem] text-[13px] leading-snug text-foreground">
            {line ? typed : "Oi! Sobre o que você quer saber?"}
            {line && typed.length < line.text.length && <span className="uta-caret" />}
          </p>
          {line?.action && typed.length >= line.text.length && (
            <button onClick={() => { line.action!.run(); say({ text: "Prontinho! Vou te avisar antes dos spawns. 🔔" }); }} className="mt-2 rounded-lg bg-[#ff7ac6] px-3 py-1.5 text-xs font-bold text-black">
              {line.action.label}
            </button>
          )}
          {open && (
            <div className="mt-3 flex flex-wrap gap-1.5 border-t border-border/60 pt-3">
              {quick.map((q) => (
                <button key={q.label} onClick={q.run} className="uta-chip">
                  <q.icon className="h-3 w-3" /> {q.label}
                </button>
              ))}
              <button onClick={() => { setOpen(false); setLine(null); setHide(true); }} className="uta-chip !text-muted-foreground">
                <ChevronDown className="h-3 w-3" /> Esconder
              </button>
            </div>
          )}
        </div>
      )}
      <div
        className="uta-figure"
        style={{ transform: `scaleX(${dir})` }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        title={`${props.name ?? MASCOT_NAME} — clique para conversar, arraste para mover`}
        role="button"
        aria-label={`Conversar com a ${props.name ?? MASCOT_NAME}`}
      >
        <LissCharacter pose={pose} talking={!!line && typed.length < (line?.text.length ?? 0)} />
      </div>
    </div>
  );
}

/** compatibilidade */
export const utaSay = lissSay;
