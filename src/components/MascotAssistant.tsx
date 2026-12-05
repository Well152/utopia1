import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BellRing, ChevronDown, Lightbulb, Sparkles, Swords, Trophy, X } from "lucide-react";
import type { Boss } from "@/data/bosses";
import { formatMinutes24, nowMinutesInRegion } from "@/hooks/use-region";
import { useGuildData } from "@/hooks/use-guild-data";
import { parseSpawn, todayBR } from "@/lib/spawn";

export const MASCOT_NAME = "Uta";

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
export function utaSay(text: string) {
  window.dispatchEvent(new CustomEvent("uta-say", { detail: text }));
}

export function useUtaBrain({
  bosses,
  region,
  userId,
  nome,
  alertsOn,
  toggleAlerts,
}: {
  bosses: Boss[];
  region: string;
  userId?: string;
  nome?: string;
  alertsOn: boolean;
  toggleAlerts: () => void;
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

  return { answers, ambient, hello: (): Line => ({ text: `${greeting()} Eu sou a ${MASCOT_NAME}, assistente da Utopia. Me chama se precisar! ✨` }) };
}

export function MascotAssistant(props: Parameters<typeof useUtaBrain>[0]) {
  const brain = useUtaBrain(props);
  const brainRef = useRef(brain);
  brainRef.current = brain;
  const [line, setLine] = useState<Line | null>(null);
  const [typed, setTyped] = useState("");
  const [open, setOpen] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [bounce, setBounce] = useState(0);

  const say = useCallback((l: Line) => {
    setLine(l);
    setBounce((b) => b + 1);
  }, []);

  // efeito de digitação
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

  // some depois de um tempo (se o painel não estiver aberto)
  useEffect(() => {
    if (!line || open) return;
    const t = setTimeout(() => setLine(null), 11000);
    return () => clearTimeout(t);
  }, [line, open]);

  // saudação inicial e falas automáticas
  useEffect(() => {
    try {
      setHidden(localStorage.getItem("uta-hidden") === "1");
    } catch {
      /* ignore */
    }
    const first = setTimeout(() => say(brainRef.current.hello()), 2500);
    const loop = setInterval(() => say(brainRef.current.ambient()), 45000);
    const onSay = (e: Event) => say({ text: (e as CustomEvent<string>).detail });
    window.addEventListener("uta-say", onSay);
    return () => {
      clearTimeout(first);
      clearInterval(loop);
      window.removeEventListener("uta-say", onSay);
    };
  }, [say]);

  const setHide = (v: boolean) => {
    setHidden(v);
    try {
      localStorage.setItem("uta-hidden", v ? "1" : "0");
    } catch {
      /* ignore */
    }
  };

  if (hidden) {
    return (
      <button onClick={() => setHide(false)} className="uta-peek" title={`Chamar a ${MASCOT_NAME}`} aria-label={`Chamar a ${MASCOT_NAME}`}>
        <img src="/mascote-rosto.webp" alt="" />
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
    <div className="uta-root">
      {(line || open) && (
        <div className="uta-bubble">
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#ff7ac6]">
              <span className="uta-live" /> {MASCOT_NAME} · IA da guilda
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
      <button
        key={bounce}
        onClick={() => {
          setOpen((o) => !o);
          if (!line) say(brain.answers.next());
        }}
        className="uta-avatar"
        aria-label={`Conversar com a ${MASCOT_NAME}`}
        title={`Conversar com a ${MASCOT_NAME}`}
      >
        <img src="/mascote-rosto.webp" alt={MASCOT_NAME} />
        <span className="uta-status" />
      </button>
    </div>
  );
}
