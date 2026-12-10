import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { useBosses } from "@/hooks/use-bosses";
import { toast } from "sonner";
import { Check, Clock3, Trash2, Globe2, Filter } from "lucide-react";
import { Avatar } from "@/components/Avatar";
import { useRoles } from "@/hooks/use-roles";
import { RoleBadge } from "@/components/RoleBadge";
import { useCustomRoles } from "@/hooks/use-custom-roles";
import { CustomRoleBadge } from "@/components/CustomRoleBadge";
import { useI18n } from "@/lib/i18n";
import { ThemedIcon } from "@/components/ThemedIcon";
import { ProIcon, IconTile } from "@/components/ProIcon";
import { lissSay as utaSay, lissCheer, LissStage } from "@/components/MascotAssistant";
import { FeedTicker, LissAdventure } from "@/components/LissAdventure";
import { useSiteSettings } from "@/hooks/use-site-settings";

import {
  useRegion,
  formatMinutes24,
  formatCountdown,
  formatClock,
  nowSecondsInRegion,
  nowMinutesInRegion,
  regionOffset,
} from "@/hooks/use-region";


export const Route = createFileRoute("/_app/painel")({
  head: () => ({
    meta: [
      { title: "Painel de Bosses — Utopia" },
      {
        name: "description",
        content: "Acompanhe os spawns semanais e marque quem fez cada boss em tempo real.",
      },
      { property: "og:title", content: "Painel de Bosses — Utopia" },
      {
        property: "og:description",
        content: "Acompanhe spawns semanais e marcações da sua equipe em tempo real.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: PainelPage,
});

type Kill = {
  id: string;
  boss_key: string;
  spawn_time: string;
  kill_date: string;
  user_id: string;
  created_at: string;
};
type Profile = { id: string; nome: string; avatar_url: string | null };

function todayBR() {
  const fmt = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" });
  return fmt.format(new Date());
}

function parseSpawn(s: string): number {
  // "01:30 PM" -> minutes since midnight
  const m = s.match(/(\d{1,2}):(\d{2})\s*(AM|PM)/i);
  if (!m) return -1;
  let h = parseInt(m[1], 10);
  const min = parseInt(m[2], 10);
  const p = m[3].toUpperCase();
  if (p === "PM" && h !== 12) h += 12;
  if (p === "AM" && h === 12) h = 0;
  return h * 60 + min;
}




function PainelPage() {
  const { user } = useAuth();
  const { topRole, meIsAdmin } = useRoles();
  const { rolesOf } = useCustomRoles();
  const { region, setRegion, regions, tick } = useRegion();
  const { bosses } = useBosses(region);
  const { t } = useI18n();
  const { settings } = useSiteSettings();


  const [kills, setKills] = useState<Kill[]>([]);
  const [profiles, setProfiles] = useState<Record<string, Profile>>({});
  const [query, setQuery] = useState("");
  const [world, setWorld] = useState<string>("todos");
  const [onlyPending, setOnlyPending] = useState(false);
  // "now" = hora atual DO SERVIDOR escolhido (os horários de spawn são locais de cada servidor)
  const [now, setNow] = useState(0);
  const [openBoss, setOpenBoss] = useState<string | null>(null);
  const [spawnView, setSpawnView] = useState<"next" | "recent">("next");
  const date = todayBR();

  const [clock, setClock] = useState(0);
  // "server" = horário do jogo (igual ao site de referência); "local" = convertido pro fuso do seu aparelho
  // Em qual fuso mostrar os horários: "server" = o do servidor escolhido, "local" = seu aparelho, ou um servidor específico (SA, NA, EU…)
  const [timeMode, setTimeMode] = useState<string>("local");
  useEffect(() => {
    try { const v = localStorage.getItem("bt-time-mode2"); if (v) setTimeMode(v); } catch { /* */ }
  }, []);
  const changeTimeMode = (m: string) => {
    setTimeMode(m);
    try { localStorage.setItem("bt-time-mode2", m); } catch { /* */ }
  };
  const myOffsetMin = -new Date().getTimezoneOffset();
  const viewOffsetMin =
    timeMode === "local" ? myOffsetMin
      : timeMode === "server" || !regions.some((r) => r.key === timeMode) ? regionOffset(region) * 60
        : regionOffset(timeMode) * 60;
  const dispShift = viewOffsetMin - regionOffset(region) * 60;
  const myTz = (() => { const h = myOffsetMin / 60; return `UTC${h >= 0 ? "+" : ""}${h}`; })();

  useEffect(() => {
    setClock(nowSecondsInRegion(region));
    const t = setInterval(() => setClock(nowSecondsInRegion(region)), 1000);
    return () => clearInterval(t);
  }, [region, tick]);

  useEffect(() => {
    setNow(nowMinutesInRegion(region));
    const t = setInterval(() => setNow(nowMinutesInRegion(region)), 15_000);
    return () => clearInterval(t);
  }, [region, tick]);



  useEffect(() => {
    supabase
      .from("boss_kills")
      .select("*")
      .then(({ data }) => data && setKills(data as Kill[]));
    supabase
      .from("profiles")
      .select("id,nome,avatar_url")
      .then(({ data }) => {
        if (data) {
          const map: Record<string, Profile> = {};
          for (const p of data as Profile[]) map[p.id] = p;
          setProfiles(map);
        }
      });

    const ch = supabase
      .channel("kills-live")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "boss_kills" },
        (payload) => {
          setKills((prev) => {
            if (payload.eventType === "INSERT") return [...prev, payload.new as Kill];
            if (payload.eventType === "DELETE")
              return prev.filter((k) => k.id !== (payload.old as Kill).id);
            return prev;
          });
        },
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "profiles" },
        (payload) => {
          const p = payload.new as Profile;
          // a atualização ao vivo (ex.: "visto por último") não traz a foto quando ela não mudou: mantém a que já tinha
          if (p?.id) setProfiles((prev) => ({ ...prev, [p.id]: { ...prev[p.id], ...p, avatar_url: p.avatar_url || prev[p.id]?.avatar_url || null } }));
        },
      )
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [date]);

  const worlds = useMemo(() => Array.from(new Set(bosses.map((b) => b.mundo))).sort(), [bosses]);

  const killsByBoss = useMemo(() => {
    const g: Record<string, Kill[]> = {};
    for (const k of kills) (g[k.boss_key] ||= []).push(k);
    return g;
  }, [kills]);

  const myPending = (bossKey: string) =>
    !(killsByBoss[bossKey] ?? []).some((k) => k.user_id === user?.id);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return bosses.filter((b) => {
      if (world !== "todos" && b.mundo !== world) return false;
      if (onlyPending && !myPending(b.key)) return false;
      if (!q) return true;
      return (
        b.nome.toLowerCase().includes(q) ||
        b.local.toLowerCase().includes(q) ||
        b.mundo.toLowerCase().includes(q)
      );
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, world, onlyPending, killsByBoss, user?.id, bosses]);

  const pendingCount = bosses.filter((b) => myPending(b.key)).length;
  const myDone = bosses.length - pendingCount;


  async function toggleKill(bossKey: string, spawnTime: string) {
    if (!user) return;
    const existing = kills.find(
      (k) => k.boss_key === bossKey && k.spawn_time === spawnTime && k.user_id === user.id,
    );
    if (existing) {
      await deleteKill(existing.id);
    } else {
      const { error } = await supabase.from("boss_kills").insert({
        boss_key: bossKey,
        spawn_time: spawnTime,
        user_id: user.id,
      });
      if (error) return toast.error(error.message);
      toast.success("Boss marcado como feito!");
      const nomeBoss = bosses.find((b) => b.key === bossKey)?.nome ?? "Boss";
      const frases = [`Boa! ${nomeBoss} marcado ✅`, `${nomeBoss} no papo! Mais um pra conta 💪`, `Anotado: ${nomeBoss} feito. Partiu o próximo! ⚔️`];
      utaSay(frases[Math.floor(Math.random() * frases.length)]);
      lissCheer();
    }
  }

  async function deleteKill(id: string) {
    const { error } = await supabase.from("boss_kills").delete().eq("id", id);
    if (error) return toast.error(error.message);
    toast.success("Marca removida");
  }

  const totalDone = kills.length;
  const uniqueBossesDone = new Set(kills.map((k) => k.boss_key)).size;

  // Janela de 30 minutos: mostra só os bosses que nascem nos próximos 30 min.
  // A cada 30 min a janela avança sozinha (o relógio atualiza o `now`).
  const upcomingSpawns = useMemo(() => {
    const list: { boss: (typeof bosses)[number]; spawn: string; minutes: number; inMin: number }[] = [];
    for (const b of bosses) {
      for (const s of b.spawns) {
        const m = parseSpawn(s);
        if (m < 0) continue;
        // diferença circular em 24h (horários base = fuso SA, igual para todos os servidores)
        const diff = ((m - now) % 1440 + 1440) % 1440;
        list.push({ boss: b, spawn: s, minutes: m, inMin: diff });
      }
    }
    list.sort((a, b) => a.inMin - b.inMin);
    const window30 = list.filter((x) => x.inMin <= 30);
    if (window30.length > 0) return window30;
    // nada nos próximos 30 min → mostra a próxima leva de spawns
    const next = list[0]?.inMin ?? -1;
    return next < 0 ? [] : list.filter((x) => x.inMin === next);
  }, [now, bosses]);

  const nextWindowMin = upcomingSpawns[0]?.inMin ?? 0;

  // Bosses que nasceram nos últimos 30 minutos (e se alguém da guilda já marcou)
  const recentSpawns = useMemo(() => {
    const list: { boss: (typeof bosses)[number]; spawn: string; minutes: number; ago: number; who: number }[] = [];
    const minuteStart = Math.floor(Date.now() / 60_000) * 60_000;
    for (const b of bosses) {
      for (const s of b.spawns) {
        const m = parseSpawn(s);
        if (m < 0) continue;
        const ago = ((now - m) % 1440 + 1440) % 1440;
        if (ago === 0 || ago > 30) continue;
        // Só conta quem marcou ESTE spawn: marcações feitas a partir de 5 min antes do nascimento.
        const since = minuteStart - ago * 60_000 - 5 * 60_000;
        const who = new Set(
          kills
            .filter((k) => k.boss_key === b.key && new Date(k.created_at).getTime() >= since)
            .map((k) => k.user_id),
        ).size;
        list.push({ boss: b, spawn: s, minutes: m, ago, who });
      }
    }
    return list.sort((a, b) => a.ago - b.ago);
  }, [now, bosses, kills]);



  return (
    <main className="command-shell mx-auto max-w-7xl px-4 py-7 sm:py-8">
      {/* ---------- Hero ---------- */}
      <section className="hero-card mb-5 grid gap-6 p-6 sm:p-7 lg:grid-cols-[1.35fr_1fr] lg:items-center">
        <div className="hero-aurora" aria-hidden />
        <div className="hero-petals" aria-hidden>
          {Array.from({ length: 14 }).map((_, i) => (
            <span key={i} style={{ left: `${(i * 37) % 100}%`, animationDelay: `${(i * 1.3) % 9}s`, animationDuration: `${9 + (i % 5) * 2}s` }} />
          ))}
        </div>
        <div className="flex items-center gap-5 sm:gap-6">
          <ProgressRing value={myDone} total={bosses.length} />
          <div className="min-w-0 flex-1">
            <div className="mb-2 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-primary">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-success/60 motion-reduce:animate-none" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-success" />
              </span>
              Central de operações
            </div>
            <h1 className="truncate text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              Olá, <span className="brand-text">{profiles[user?.id ?? ""]?.nome ?? "guerreiro"}</span>
            </h1>
            <p className="mt-1.5 text-sm text-muted-foreground">
              {pendingCount === 0
                ? "Você já fez todos os bosses. Mandou bem!"
                : <>Você fez <b className="text-foreground">{myDone}</b> de <b className="text-foreground">{bosses.length}</b> bosses. Faltam <b className="text-foreground">{pendingCount}</b>.</>}
            </p>
            <div className="mt-3 flex items-center gap-3">
              <span className="block h-2 flex-1 overflow-hidden rounded-full bg-secondary">
                <span className="hero-progress block h-full rounded-full" style={{ width: `${bosses.length ? Math.max(3, (myDone / bosses.length) * 100) : 0}%` }} />
              </span>
              <span className="text-xs font-bold tabular-nums text-foreground">{bosses.length ? Math.round((myDone / bosses.length) * 100) : 0}%</span>
            </div>
          </div>
        </div>

        <div className="clock-card p-5">
          <div className="flex items-center justify-between gap-3">
            <span className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
              <ProIcon name="clock" size={14} className="text-primary" /> {t("panel.serverTime")}
            </span>
            <span className="text-[11px] text-muted-foreground">{regions.find((r) => r.key === region)?.label ?? region}</span>
          </div>
          <div className="clock-digits mt-1">{formatClock(clock)}</div>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {regions.map((r) => (
              <button
                key={r.key}
                onClick={() => setRegion(r.key as typeof region)}
                className={region === r.key ? "region-pill region-pill-active" : "region-pill"}
                title={r.label}
              >
                <span>{r.flag}</span>
                {r.key}
              </button>
            ))}
          </div>
          <div className="mt-3">
            <span className="text-[11px] text-muted-foreground">Mostrar horários dos bosses em</span>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {regions.map((r) => {
                const active = timeMode === r.key || (timeMode === "server" && r.key === region);
                return (
                  <button
                    key={`tz-${r.key}`}
                    onClick={() => changeTimeMode(r.key)}
                    className={active ? "region-pill region-pill-active" : "region-pill"}
                    title={`Ver os horários no relógio do ${r.label}`}
                  >
                    <ProIcon name="clock" size={12} />
                    {r.key}
                  </button>
                );
              })}
              <button
                onClick={() => changeTimeMode("local")}
                className={timeMode === "local" ? "region-pill region-pill-active" : "region-pill"}
                title="Convertido para o fuso do seu aparelho"
              >
                <ProIcon name="user" size={12} />
                Meu horário ({myTz})
              </button>
            </div>
          </div>
          {upcomingSpawns[0] && (
            <p className="mt-4 flex items-center gap-2 border-t border-border/50 pt-3 text-xs text-muted-foreground">
              <Globe2 className="h-3.5 w-3.5 text-[var(--neon-2)]" />
              Próximo:
              <b className="truncate text-foreground">{upcomingSpawns[0].boss.nome}</b>
              <span className="ml-auto shrink-0 font-semibold text-primary">
                {upcomingSpawns[0].inMin === 0 ? t("panel.now") : `em ${formatCountdown(upcomingSpawns[0].inMin)}`}
              </span>
            </p>
          )}
        </div>
        <LissStage className="painel-liss lg:col-span-2" />
        <div className="guild-news lg:col-span-2">
          <span className="guild-news-label">
            <span className="relative flex h-1.5 w-1.5"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#fbbf24]/70 motion-reduce:animate-none" /><span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-[#fbbf24]" /></span>
            Drops da guilda
          </span>
          <div className="guild-news-track"><FeedTicker persistent /></div>
        </div>
        <LissAdventure className="lg:col-span-2 -mx-6 -mb-6 sm:-mx-7 sm:-mb-7" />
      </section>

      {/* ---------- Métricas ---------- */}
      <section className="metric-grid mb-5 grid grid-cols-2 gap-3 xl:grid-cols-4">
        <StatCard tone="violet" icon={<ThemedIcon slot="bosses" />} label={t("panel.bosses")} value={bosses.length} hint="no painel hoje" />
        <StatCard
          tone="blue"
          icon={<ThemedIcon slot="done" />}
          label={t("panel.done")}
          value={`${uniqueBossesDone}/${bosses.length}`}
          hint="pela guilda"
          progress={bosses.length ? uniqueBossesDone / bosses.length : 0}
        />
        <StatCard
          tone="amber"
          icon={<ThemedIcon slot="pending" />}
          label={t("panel.pending")}
          value={pendingCount}
          hint="só os seus"
          progress={bosses.length ? myDone / bosses.length : 0}
        />
        <StatCard tone="pink" icon={<ThemedIcon slot="kills" />} label={t("panel.kills")} value={totalDone} hint="marcações no total" />
      </section>

      {/* ---------- Próximos spawns ---------- */}
      <section className="command-panel mb-5 p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <IconTile name="clock" className="h-9 w-9" />
            <div>
              <h2 className="text-base font-semibold text-foreground">{spawnView === "next" ? "Próximos spawns" : "Nasceram há pouco"}</h2>
              <p className="text-xs text-muted-foreground">
                {spawnView === "recent"
                  ? `${recentSpawns.length} boss(es) nos últimos 30 min • servidor ${region}`
                  : nextWindowMin <= 30
                    ? `${upcomingSpawns.length} ${t("panel.spawnsInWindow")} • servidor ${region}`
                    : `${t("panel.nextWave")} ${formatCountdown(nextWindowMin)}`}
              </p>
            </div>
          </div>
          <div className="seg">
            <button onClick={() => setSpawnView("next")} className={spawnView === "next" ? "seg-item seg-item-active" : "seg-item"}>Próximos</button>
            <button onClick={() => setSpawnView("recent")} className={spawnView === "recent" ? "seg-item seg-item-active" : "seg-item"}>
              Últimos 30 min{recentSpawns.length > 0 && <span className="ml-1.5 rounded-full bg-[#ff7ac6]/20 px-1.5 text-[10px] text-[#ff9fd3]">{recentSpawns.length}</span>}
            </button>
          </div>
        </div>

        {spawnView === "recent" ? (
          recentSpawns.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nenhum boss nasceu nos últimos 30 minutos.</p>
          ) : (
            <div className="spawn-rail">
              {recentSpawns.map((u, i) => (
                <button
                  key={`r-${u.boss.key}-${u.spawn}-${i}`}
                  onClick={() => {
                    setQuery(u.boss.nome);
                    setWorld("todos");
                  }}
                  className={`spawn-tile ${u.who === 0 ? "spawn-tile-alive" : ""}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="leading-none">
                      <span className="text-[11px] font-medium text-muted-foreground">há </span>
                      <span className="text-3xl font-bold tabular-nums text-foreground">{u.ago}</span>
                      <span className="ml-1 text-xs font-medium text-muted-foreground">min</span>
                    </div>
                    <span className="rounded-md border border-border/60 bg-background/50 px-1.5 py-0.5 text-[10px] font-bold text-muted-foreground">{u.boss.mundo}</span>
                  </div>
                  <p className="mt-3 truncate text-sm font-semibold text-foreground">{u.boss.nome}</p>
                  <p className="mt-0.5 flex items-center gap-1 text-[11px] text-muted-foreground">
                    <Clock3 className="h-3 w-3" /> nasceu às {formatMinutes24(u.minutes, dispShift)}
                  </p>
                  <p className={`mt-3 inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${u.who > 0 ? "bg-success/15 text-success" : "bg-[#ff7ac6]/15 text-[#ff9fd3]"}`}>
                    <span className="h-1.5 w-1.5 rounded-full bg-current" />
                    {u.who > 0 ? `${u.who} já marcaram` : "Ninguém marcou"}
                  </p>
                  {user && <MyMark done={!myPending(u.boss.key)} />}
                </button>
              ))}
            </div>
          )
        ) : upcomingSpawns.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("panel.noSchedule")}</p>
        ) : (
          <div className="spawn-rail">
            {upcomingSpawns.map((u, i) => {
              const pct = Math.max(4, Math.min(100, 100 - (u.inMin / 30) * 100));
              return (
                <button
                  key={`${u.boss.key}-${u.spawn}-${i}`}
                  onClick={() => {
                    setQuery(u.boss.nome);
                    setWorld("todos");
                  }}
                  className={`spawn-tile ${i === 0 ? "spawn-tile-first" : ""}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="leading-none">
                      {u.inMin === 0 ? (
                        <span className="text-2xl font-bold text-primary">{t("panel.now")}</span>
                      ) : (
                        <>
                          <span className="text-3xl font-bold tabular-nums text-foreground">{u.inMin}</span>
                          <span className="ml-1 text-xs font-medium text-muted-foreground">min</span>
                        </>
                      )}
                    </div>
                    <span className="rounded-md border border-border/60 bg-background/50 px-1.5 py-0.5 text-[10px] font-bold text-muted-foreground">
                      {u.boss.mundo}
                    </span>
                  </div>
                  <p className="mt-3 truncate text-sm font-semibold text-foreground">{u.boss.nome}</p>
                  <p className="mt-0.5 flex items-center gap-1 text-[11px] text-muted-foreground">
                    <Clock3 className="h-3 w-3" /> {formatMinutes24(u.minutes, dispShift)}
                    {i === 0 && <span className="ml-auto rounded-full bg-primary/20 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-primary">Próximo</span>}
                  </p>
                  <span className="mt-3 block h-1 overflow-hidden rounded-full bg-secondary">
                    <span className="block h-full rounded-full bar-fill" style={{ width: `${pct}%` }} />
                  </span>
                  {user && <MyMark done={!myPending(u.boss.key)} />}
                </button>
              );
            })}
          </div>
        )}
      </section>

      <div className="command-panel mb-5 flex flex-col gap-3 p-4 md:flex-row md:items-center">
        <div className="relative flex-1">
          <ProIcon name="search" size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("panel.searchPlaceholder")}
           className="w-full rounded-lg border border-border bg-input py-2.5 pl-9 pr-3 text-sm outline-none transition focus:border-tactical"
          />
        </div>
        <div className="flex items-center gap-2 overflow-x-auto">
          <Filter className="h-4 w-4 text-muted-foreground shrink-0" />
          <button
            onClick={() => setOnlyPending((v) => !v)}
            className={`chip cursor-pointer whitespace-nowrap ${
              onlyPending ? "!text-destructive !border-destructive" : ""
            }`}
            title="Mostrar só os bosses que você ainda não fez"
          >
            {t("panel.onlyPending")} ({pendingCount})
          </button>
          <button
            onClick={() => setWorld("todos")}
            className={`chip cursor-pointer whitespace-nowrap ${
               world === "todos" ? "!border-tactical !text-tactical" : ""
            }`}
          >
            {t("panel.all")}
          </button>
          {worlds.map((w) => (
            <button
              key={w}
              onClick={() => setWorld(w)}
              className={`chip cursor-pointer whitespace-nowrap ${
                 world === w ? "!border-tactical !text-tactical" : ""
              }`}
            >
              {w}
            </button>
          ))}
        </div>
      </div>

      <section className="boss-grid grid gap-4" style={{ "--site-card-columns": settings.card_columns } as React.CSSProperties}>
        {filtered.map((boss) => {
          const bKills = killsByBoss[boss.key] ?? [];
          const doneByUser = new Set(bKills.map((k) => k.user_id));
          const myDoneSpawns = new Set(
            bKills.filter((k) => k.user_id === user?.id).map((k) => k.spawn_time),
          );

          // próximo spawn (circular 24h, independente do fuso)
          const upcoming = boss.spawns
            .map((s) => ({ s, m: parseSpawn(s) }))
            .filter((x) => x.m >= 0)
            .sort(
              (a, b) =>
                (((a.m - now) % 1440 + 1440) % 1440) - (((b.m - now) % 1440 + 1440) % 1440),
            );
          const nextSpawn = upcoming[0]?.s;


          const open = openBoss === boss.key;
          const pending = myPending(boss.key);

          return (
            <article
              key={boss.key}
               className={`command-panel boss-card relative flex flex-col gap-3 p-5 transition ${
                pending ? "" : "boss-card-done"
              }`}
            >
              <header className="flex items-start justify-between gap-3">
                {boss.image && (
                  <img src={boss.image} alt={boss.nome} loading="lazy" className="h-14 w-14 shrink-0 rounded-xl border border-border/70 object-cover" />
                )}
                <div className="min-w-0 flex-1">
                  <div className="mb-2 flex flex-wrap items-center gap-2">
                    {pending ? (
                      <span className="chip chip-pending inline-flex items-center gap-1.5">
                        <span className="h-1.5 w-1.5 rounded-full bg-current" /> {t("panel.pendingTag")}
                      </span>
                    ) : (
                      <span className="chip chip-done inline-flex items-center gap-1">
                        <Check className="h-3 w-3" /> {t("panel.doneTag")}
                      </span>
                    )}
                    <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground/80">
                      {boss.mundo} <span className="mx-1 opacity-40">•</span> Lv {boss.level}{" "}
                      <span className="mx-1 opacity-40">•</span> {boss.camada}
                    </span>
                  </div>
                   <h3 className="command-title truncate text-xl font-semibold tracking-tight text-tactical-frost">{boss.nome}</h3>

                  <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
                    <ProIcon name="pin" size={13} className="shrink-0" />
                    <span className="truncate">{boss.local}</span>
                  </p>
                </div>
                <button
                  onClick={() => toggleKill(boss.key, "—")}
                  className={`grid place-items-center h-11 w-11 rounded-full border-2 transition shrink-0 ${
                    myDoneSpawns.has("—") || doneByUser.has(user?.id ?? "")
                       ? "border-tactical bg-tactical/15 text-tactical shadow-[0_0_20px_-8px_var(--color-tactical)]"
                       : "border-border bg-secondary text-muted-foreground hover:border-tactical/50"
                  }`}
                  aria-label={`Marcar ${boss.nome} como feito`}
                  title={
                    myDoneSpawns.has("—") ? "Clique para desmarcar" : "Marcar como feito por você"
                  }
                >
                  <Check className="h-5 w-5" />
                </button>

              </header>

              {boss.spawns.length > 0 ? (
                <div className="grid grid-cols-4 gap-1.5">
                  {boss.spawns
                    .slice()
                    .sort((a, b) => {
                      const ma = parseSpawn(a), mb = parseSpawn(b);
                      return (((ma + dispShift) % 1440) + 1440) % 1440 - (((mb + dispShift) % 1440) + 1440) % 1440;
                    })
                    .map((s) => {
                    const done = myDoneSpawns.has(s);
                    const isNext = s === nextSpawn && !done;
                    return (
                      <button
                        key={s}
                        onClick={() => toggleKill(boss.key, s)}
                        className={`spawn-btn ${done ? "spawn-btn-done" : ""} ${
                          isNext ? "spawn-btn-next" : ""
                        }`}
                        title={done ? "Clique para desmarcar" : "Marcar como feito"}
                      >
                        {isNext && <span className="spawn-next-dot" />}
                        {(() => {
                          const m = parseSpawn(s);
                          return m < 0 ? s : formatMinutes24(m, dispShift);
                        })()}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="text-xs text-muted-foreground italic">
                  {t("panel.noFixed")}
                </div>
              )}

              <footer className="mt-auto border-t border-border/50 pt-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted-foreground flex items-center gap-1.5">
                    <ProIcon name="users" size={15} />
                    {doneByUser.size === 0
                      ? t("panel.nobody")
                      : `${doneByUser.size} ${t("panel.members")}`}
                  </span>
                  {doneByUser.size > 0 && (
                    <button
                      onClick={() => setOpenBoss(open ? null : boss.key)}
                       className="font-semibold text-tactical hover:underline"
                    >
                      {open ? t("panel.hide") : t("panel.viewWho")}
                    </button>
                  )}
                </div>

                {(open || doneByUser.size > 0) && (
                  <ul className="mt-3 space-y-1.5">
                    {bKills
                      .slice()
                      .sort((a, b) => (a.created_at < b.created_at ? 1 : -1))
                      .map((k) => {
                        const p = profiles[k.user_id];
                        const time = new Date(k.created_at).toLocaleTimeString("pt-BR", {
                          hour: "2-digit",
                          minute: "2-digit",
                        });
                        return (
                          <li
                            key={k.id}
                            className="kill-row group"
                          >
                            <Avatar
                              url={p?.avatar_url}
                              nome={p?.nome ?? "?"}
                              className="h-7 w-7 rounded-full ring-1 ring-border"
                              textClass="text-[10px]"
                            />
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-[13px] font-semibold text-foreground">{p?.nome ?? "Jogador"}</p>
                              <div className="mt-0.5 flex items-center gap-1">
                                <RoleBadge role={topRole(k.user_id)} compact />
                                {rolesOf(k.user_id).map((cr) => (
                                  <CustomRoleBadge key={cr.id} role={cr} compact />
                                ))}
                              </div>
                            </div>
                            <div className="text-right leading-tight">
                              <p className="text-[11px] font-semibold tabular-nums text-foreground">
                                {(() => {
                                  const m = parseSpawn(k.spawn_time);
                                  return m < 0 ? "Boss" : formatMinutes24(m, dispShift);
                                })()}
                              </p>
                              <p className="text-[10px] tabular-nums text-muted-foreground">marcou {time}</p>
                            </div>
                            {(k.user_id === user?.id || meIsAdmin) && (
                              <button
                                onClick={() => deleteKill(k.id)}
                                className="grid h-7 w-7 place-items-center rounded-md text-muted-foreground opacity-60 transition hover:bg-destructive/10 hover:text-destructive group-hover:opacity-100"
                                aria-label="Remover marcação"
                                title={k.user_id === user?.id ? "Remover marcação" : "Remover (admin)"}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </li>
                        );
                      })}
                  </ul>
                )}

              </footer>
            </article>
          );
        })}
        {filtered.length === 0 && (
           <div className="command-panel col-span-full p-10 text-center text-muted-foreground">
            {t("panel.notFound")}
          </div>
        )}
      </section>
    </main>
  );
}

const TONES = {
  violet: "bg-[oklch(0.66_0.15_268/0.14)] text-[oklch(0.78_0.11_268)]",
  blue: "bg-[oklch(0.72_0.11_230/0.14)] text-[oklch(0.8_0.09_230)]",
  amber: "bg-[oklch(0.8_0.12_75/0.14)] text-[oklch(0.84_0.11_75)]",
  pink: "bg-[oklch(0.72_0.12_160/0.14)] text-[oklch(0.8_0.1_160)]",
} as const;
const BARS = {
  violet: "bg-[oklch(0.66_0.15_268)]",
  blue: "bg-[oklch(0.72_0.11_230)]",
  amber: "bg-[oklch(0.8_0.12_75)]",
  pink: "bg-[oklch(0.72_0.12_160)]",
} as const;

function StatCard({
  icon,
  label,
  value,
  hint,
  tone,
  progress,
}: {
  icon: React.ReactNode;
  label: string;
  value: string | number;
  hint?: string;
  tone: keyof typeof TONES;
  progress?: number;
}) {
  return (
    <div className="stat-card p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="text-[11px] font-semibold uppercase leading-tight tracking-[0.12em] text-muted-foreground">{label}</div>
          <div className="mt-2 text-2xl font-bold tabular-nums tracking-tight text-foreground sm:text-3xl">{value}</div>
        </div>
        <div className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${TONES[tone]} [&_svg]:!text-current`}>
          {icon}
        </div>
      </div>
      {progress !== undefined ? (
        <div className="mt-3">
          <span className="block h-1.5 overflow-hidden rounded-full bg-secondary">
            <span className={`block h-full rounded-full ${BARS[tone]}`} style={{ width: `${Math.round(progress * 100)}%` }} />
          </span>
          <div className="mt-1.5 flex justify-between text-[11px] text-muted-foreground">
            <span>{hint}</span>
            <span className="tabular-nums">{Math.round(progress * 100)}%</span>
          </div>
        </div>
      ) : (
        hint && <div className="mt-3 text-[11px] text-muted-foreground">{hint}</div>
      )}
    </div>
  );
}

function ProgressRing({ value, total }: { value: number; total: number }) {
  const pct = total ? value / total : 0;
  const r = 42;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative h-28 w-28 shrink-0">
      <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90">
        <defs>
          <linearGradient id="ringGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="var(--color-primary)" />
            <stop offset="100%" stopColor="var(--neon-2)" />
          </linearGradient>
        </defs>
        <circle cx="50" cy="50" r={r} fill="none" stroke="var(--color-secondary)" strokeWidth="8" />
        <circle
          cx="50"
          cy="50"
          r={r}
          fill="none"
          stroke="url(#ringGrad)"
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - pct)}
          style={{ transition: "stroke-dashoffset 600ms ease" }}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center leading-none">
        <div>
          <div className="text-2xl font-bold tabular-nums text-foreground">{Math.round(pct * 100)}%</div>
          <div className="mt-1 text-[9px] font-semibold uppercase tracking-wider text-muted-foreground">seu progresso</div>
        </div>
      </div>
    </div>
  );
}

/** selo "Já fiz" / "Não fiz" do jogador logado, nos cartões de spawn */
function MyMark({ done }: { done: boolean }) {
  return (
    <span
      className={`mt-2 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${done ? "bg-success/15 text-success" : "bg-white/5 text-muted-foreground"}`}
    >
      {done ? "✓ Já fiz" : "✗ Não fiz"}
    </span>
  );
}
