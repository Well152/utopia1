import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { openVoicePicker, speak } from "@/game/voice";
import { BellRing, ChevronDown, Heart, Mic, Laugh, Lightbulb, Music, Sparkles, Swords, Trophy, X } from "lucide-react";
import type { Boss } from "@/data/bosses";
import { formatMinutes24, nowMinutesInRegion } from "@/hooks/use-region";
import { useGuildData } from "@/hooks/use-guild-data";
import { parseSpawn, todayBR } from "@/lib/spawn";
import { LissCharacter, type LissPose } from "@/components/LissCharacter";
import { createContext, useContext } from "react";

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

const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
const PETS_LINES = [
  "Ehehe~ isso faz cócegas! Obrigada!",
  "Uwaa, carinho! Agora eu caço boss com o dobro de energia!",
  "Hmph… não é como se eu gostasse disso… tá, eu gosto sim!",
  "Você é o melhor caçador da guilda, sabia?",
];
const JOKES = [
  "Por que o boss nunca chega atrasado? Porque ele tem horário marcado no painel! Hehe!",
  "Sabe o que o baú disse pro aventureiro? Me abre que eu te conto um segredo!",
  "Eu tentei fazer dieta, mas toda vez que vejo uma poção de vida eu tomo duas!",
  "Por que a Tora não joga esconde-esconde? Porque ela sempre fica de escudo levantado!",
];
const DANCE_LINES = ["Música, maestro!", "Dança da vitória! Lá lá lá~", "Olha esse passinho!"];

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

type BrainProps = Parameters<typeof useUtaBrain>[0] & { enabled: boolean };
const LissCtx = createContext<BrainProps | null>(null);

/** Fornece os dados da guilda para a Liss em qualquer "palco" do site. */
export function LissProvider({ value, children }: { value: BrainProps; children: React.ReactNode }) {
  return <LissCtx.Provider value={value}>{children}</LissCtx.Provider>;
}

/** Dados da guilda para outros palcos (ex.: modo aventura). */
export function useLissCtx() {
  return useContext(LissCtx);
}

/** Faz a Liss comemorar (pulo + corações). */
export function lissCheer() {
  window.dispatchEvent(new CustomEvent("liss-cheer"));
}

const W = 56; // largura da Liss em px

/**
 * Palco da Liss: uma faixa onde ela vive, anda e interage, sem cobrir o conteúdo.
 * Inspirado em mascotes de tela ("desktop pets" como Shimeji e o gatinho oneko):
 * ela tem rotina própria, segue o mouse com o olhar, dorme quando você fica parado,
 * reage a carinho, a cliques e aos eventos da guilda.
 */
export function LissStage({ className = "", compact = false }: { className?: string; compact?: boolean }) {
  const ctx = useContext(LissCtx);
  if (!ctx || !ctx.enabled) return null;
  return <LissStageInner ctx={ctx} className={className} compact={compact} />;
}

function LissStageInner({ ctx, className, compact }: { ctx: BrainProps; className: string; compact: boolean }) {
  const name = ctx.name ?? MASCOT_NAME;
  const brain = useUtaBrain(ctx);
  const brainRef = useRef(brain);
  brainRef.current = brain;

  const stage = useRef<HTMLDivElement>(null);
  const me = useRef<HTMLDivElement>(null);
  const pos = useRef({ x: 20, tx: 20, speed: 40 });
  const lastActivity = useRef(Date.now());
  const busyUntil = useRef(0);
  const hoverTimer = useRef<number | null>(null);

  const [pose, setPose] = useState<LissPose>("idle");
  const [dir, setDir] = useState<1 | -1>(1);
  const [blush, setBlush] = useState(false);
  const [line, setLine] = useState<Line | null>(null);
  const [typed, setTyped] = useState("");
  const [menu, setMenu] = useState(false);
  const [sign, setSign] = useState<string | null>(null);
  const [bubbleLeft, setBubbleLeft] = useState(0);

  const act = useCallback((p: LissPose, ms = 1800) => {
    busyUntil.current = Date.now() + ms;
    setPose(p);
  }, []);

  const say = useCallback(
    (l: Line, p: LissPose = "wave") => {
      setLine(l);
      act(p, 1800);
    },
    [act],
  );

  // fala em voz alta (voz da Liss)
  useEffect(() => {
    if (line?.text) speak(line.text);
  }, [line]);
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
    if (!line || menu) return;
    const t = setTimeout(() => setLine(null), 10000);
    return () => clearTimeout(t);
  }, [line, menu]);

  // posição da bolha acompanha a Liss
  useEffect(() => {
    const t = setInterval(() => {
      const sw = stage.current?.clientWidth ?? 300;
      const bw = Math.min(260, sw);
      setBubbleLeft(Math.max(0, Math.min(sw - bw, pos.current.x + W / 2 - bw / 2)));
    }, 200);
    return () => clearInterval(t);
  }, []);

  // motor: andar suave
  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const p = pos.current;
      const max = Math.max(0, (stage.current?.clientWidth ?? 300) - W);
      p.tx = Math.min(Math.max(0, p.tx), max);
      const d = p.tx - p.x;
      if (Math.abs(d) > 0.5) {
        const step = p.speed * dt * Math.sign(d);
        p.x = Math.abs(d) < Math.abs(step) ? p.tx : p.x + step;
        if (Math.abs(p.tx - p.x) <= 0.5) setPose((ps) => (ps === "walk" || ps === "run" ? "idle" : ps));
      }
      p.x = Math.min(Math.max(0, p.x), max);
      if (me.current) me.current.style.transform = `translateX(${p.x}px)`;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  const goTo = useCallback((tx: number, run = false) => {
    pos.current.tx = tx;
    pos.current.speed = run ? 110 : 42;
    setDir(tx > pos.current.x ? 1 : -1);
    setPose(run ? "run" : "walk");
  }, []);

  // rotina própria
  useEffect(() => {
    const loop = setInterval(() => {
      if (Date.now() < busyUntil.current || menu) return;
      const idleFor = Date.now() - lastActivity.current;
      const max = Math.max(0, (stage.current?.clientWidth ?? 300) - W);
      if (idleFor > 40000) {
        setPose((p) => (p === "sleep" ? p : "sit"));
        if (idleFor > 46000) setPose("sleep");
        return;
      }
      const r = Math.random();
      if (r < 0.4) goTo(Math.random() * max, Math.random() < 0.2);
      else if (r < 0.52) act("dance", 3200);
      else if (r < 0.64) act("sit", 4000);
      else if (r < 0.72) act("stretch", 1600);
      else if (r < 0.8) act("wave", 1600);
      else if (r < 0.9) {
        const n = brainRef.current.answers.next().text;
        const short = n.split(" nasce")[0].split(",")[0];
        const m = n.match(/em (\d+) min/);
        setSign(m ? `${short} • ${m[1]} min` : short);
        act("point", 4200);
        setTimeout(() => setSign(null), 4200);
      } else setPose("idle");
    }, 3800);
    return () => clearInterval(loop);
  }, [act, goTo, menu]);

  // olhar e seguir o mouse; acordar
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const wasAsleep = Date.now() - lastActivity.current > 40000;
      lastActivity.current = Date.now();
      const r = stage.current?.getBoundingClientRect();
      if (!r) return;
      if (wasAsleep) {
        act("stretch", 1500);
        setLine({ text: "Hã?! Eu não tava dormindo, juro! 😳" });
        return;
      }
      if (Date.now() < busyUntil.current) return;
      const cx = r.left + pos.current.x + W / 2;
      const near = e.clientY > r.top - 220 && e.clientY < r.bottom + 60;
      if (!near) return;
      setDir(e.clientX > cx ? 1 : -1);
      // às vezes corre atrás do mouse (como o gatinho oneko)
      const localX = e.clientX - r.left - W / 2;
      if (Math.abs(e.clientX - cx) > 140 && Math.random() < 0.02) goTo(localX, true);
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => window.removeEventListener("pointermove", onMove);
  }, [act, goTo]);

  // eventos da guilda
  useEffect(() => {
    const first = setTimeout(() => say(brainRef.current.hello()), 2200);
    const ambient = setInterval(() => {
      if (Date.now() - lastActivity.current < 40000) say(brainRef.current.ambient(), "look");
    }, 50000);
    const onSay = (e: Event) => {
      say({ text: (e as CustomEvent<string>).detail }, "happy");
      setBlush(true);
      setTimeout(() => setBlush(false), 1600);
    };
    const onCheer = () => act("happy", 1500);
    // aviso de spawn chegando (1 min antes)
    const warned = new Set<string>();
    const spawnCheck = setInterval(() => {
      const n = brainRef.current.answers.next().text;
      if (/em 1 min|agora mesmo/.test(n) && !warned.has(n)) {
        warned.add(n);
        say({ text: `⚔️ Corre! ${n}` }, "point");
      }
    }, 20000);
    window.addEventListener("uta-say", onSay);
    window.addEventListener("liss-cheer", onCheer);
    return () => {
      clearTimeout(first);
      clearInterval(ambient);
      clearInterval(spawnCheck);
      window.removeEventListener("uta-say", onSay);
      window.removeEventListener("liss-cheer", onCheer);
    };
  }, [act, say]);

  const quick = [
    { icon: Swords, label: "Próximo boss", run: () => say(brain.answers.next(), "point") },
    { icon: Sparkles, label: "Meu progresso", run: () => say(brain.answers.progress()) },
    { icon: Trophy, label: "Quem mais caçou?", run: () => say(brain.answers.top()) },
    { icon: BellRing, label: "Alertas", run: () => say(brain.answers.alert()) },
    { icon: Lightbulb, label: "Dica", run: () => say(brain.answers.tip()) },
    { icon: Heart, label: "Carinho", run: () => { setBlush(true); setTimeout(() => setBlush(false), 2200); say({ text: pick(PETS_LINES) }, "happy"); } },
    { icon: Laugh, label: "Piada", run: () => say({ text: pick(JOKES) }, "happy") },
    { icon: Music, label: "Dançar", run: () => { setLine({ text: pick(DANCE_LINES) }); act("dance", 3600); } },
    { icon: Mic, label: "Minha voz", run: () => openVoicePicker() },
  ];

  const clicks = useRef(0);
  const onClick = () => {
    lastActivity.current = Date.now();
    clicks.current += 1;
    setTimeout(() => {
      if (clicks.current >= 2) {
        act("dance", 3000);
        setLine({ text: "Música! 🎶" });
      } else {
        setMenu((m) => !m);
        if (!line) say(brain.answers.next(), "wave");
      }
      clicks.current = 0;
    }, 240);
  };

  return (
    <div ref={stage} className={`liss-stage ${compact ? "liss-stage-compact" : ""} ${className}`}>
      <div className="liss-floor" />
      {(line || menu) && (
        <div className="liss-bubble" style={{ left: bubbleLeft }}>
          <div className="mb-1 flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#ff7ac6]">
              <span className="uta-live" /> {name} · IA da guilda
            </span>
            <button onClick={() => { setMenu(false); setLine(null); }} className="text-muted-foreground hover:text-foreground" aria-label="Fechar">
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <p className="text-[12.5px] leading-snug text-foreground">
            {line ? typed : "Oi! Sobre o que você quer saber?"}
            {line && typed.length < line.text.length && <span className="uta-caret" />}
          </p>
          {line?.action && typed.length >= line.text.length && (
            <button onClick={() => { line.action!.run(); say({ text: "Prontinho! Vou te avisar antes dos spawns. 🔔" }, "happy"); }} className="mt-2 rounded-lg bg-[#ff7ac6] px-3 py-1 text-xs font-bold text-black">
              {line.action.label}
            </button>
          )}
          {menu && (
            <div className="mt-2 flex flex-wrap gap-1 border-t border-border/60 pt-2">
              {quick.map((q) => (
                <button key={q.label} onClick={q.run} className="uta-chip">
                  <q.icon className="h-3 w-3" /> {q.label}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
      <div ref={me} className="liss-actor">
        {sign && <div className="liss-sign">{sign}</div>}
        <div
          className="liss-figure"
          style={{ transform: `scaleX(${dir})` }}
          onClick={onClick}
          onPointerEnter={() => {
            hoverTimer.current = window.setTimeout(() => {
              setBlush(true);
              act("happy", 1200);
            }, 650);
          }}
          onPointerLeave={() => {
            if (hoverTimer.current) clearTimeout(hoverTimer.current);
            setBlush(false);
          }}
          role="button"
          aria-label={`Conversar com a ${name}`}
          title={`${name}: clique para conversar, dois cliques para dançar, deixe o mouse em cima para fazer carinho`}
        >
          <LissCharacter pose={pose} talking={!!line && typed.length < (line?.text.length ?? 0)} blush={blush} />
        </div>
      </div>
    </div>
  );
}

/** compatibilidade */
export const utaSay = lissSay;
