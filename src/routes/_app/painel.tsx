import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { useBosses } from "@/hooks/use-bosses";
import { toast } from "sonner";
import { Check, Clock3, MapPin, Skull, Users2, Filter, Search, Trash2, Globe2, AlertTriangle } from "lucide-react";
import { Avatar } from "@/components/Avatar";
import { useRoles } from "@/hooks/use-roles";
import { RoleBadge } from "@/components/RoleBadge";
import { useCustomRoles } from "@/hooks/use-custom-roles";
import { CustomRoleBadge } from "@/components/CustomRoleBadge";
import { useI18n } from "@/lib/i18n";
import { ThemedIcon } from "@/components/ThemedIcon";
import { useSiteSettings } from "@/hooks/use-site-settings";

import {
  useRegion,
  formatMinutes24,
  formatCountdown,
  formatClock,
  nowSecondsInRegion,
  nowMinutesInRegion,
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
  const date = todayBR();

  const [clock, setClock] = useState(0);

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
          if (p?.id) setProfiles((prev) => ({ ...prev, [p.id]: p }));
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



  return (
    <main className="command-shell mx-auto max-w-7xl px-4 py-7 sm:py-8">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="mb-1 text-[10px] font-bold uppercase tracking-[0.22em] text-tactical">Central de operações</p>
          <h1 className="command-title text-2xl font-semibold text-tactical-frost">Visão geral dos bosses</h1>
        </div>
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <span className="h-2 w-2 rounded-full bg-success shadow-[0_0_12px_var(--color-success)]" />
          Atualização em tempo real
        </div>
      </div>

      <section className="metric-grid mb-5 grid grid-cols-2 gap-3 xl:grid-cols-4">
        <StatCard icon={<ThemedIcon slot="bosses" />} label={t("panel.bosses")} value={bosses.length} />
        <StatCard
          icon={<ThemedIcon slot="done" />}
          label={t("panel.done")}
          value={`${uniqueBossesDone}/${bosses.length}`}
        />
        <StatCard
          icon={<ThemedIcon slot="pending" />}
          label={t("panel.pending")}
          value={pendingCount}
        />
        <StatCard icon={<ThemedIcon slot="kills" />} label={t("panel.kills")} value={totalDone} />
      </section>

      <div className="command-panel mb-5 flex flex-wrap items-center gap-4 p-4 sm:p-5">
        <label className="flex items-center gap-2">
           <span className="inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.18em] text-muted-foreground">
             <Globe2 className="h-4 w-4 text-tactical" /> {t("panel.server")}
          </span>
          <select
            value={region}
            onChange={(e) => setRegion(e.target.value as typeof region)}
             className="rounded-lg border border-border bg-input px-4 py-2.5 text-sm font-semibold outline-none transition focus:border-tactical"
          >
            {regions.map((r) => (
              <option key={r.key} value={r.key}>
                {r.flag} {r.label}
              </option>
            ))}
          </select>
        </label>
         <div className="ml-auto flex items-center gap-3 rounded-lg border border-tactical/35 bg-tactical/5 px-4 py-2.5 shadow-[inset_0_1px_0_color-mix(in_oklab,var(--color-tactical-frost)_5%,transparent)]">
           <Clock3 className="h-5 w-5 text-tactical" />
          <div className="leading-none">
             <div className="text-[9px] font-bold uppercase tracking-[0.18em] text-muted-foreground">
              {t("panel.serverTime")}
            </div>
             <div className="command-title text-lg font-semibold tabular-nums text-tactical-frost">{formatClock(clock)}</div>
          </div>
        </div>
      </div>

      <section className="command-panel mb-5 p-4 sm:p-5">
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <span className="relative flex h-3 w-3 items-center justify-center">
            <span className="absolute h-full w-full animate-ping rounded-full bg-tactical/40 motion-reduce:animate-none" />
            <span className="h-2 w-2 rounded-full bg-tactical" />
          </span>
          <h2 className="command-title text-sm font-semibold uppercase tracking-[0.14em] text-tactical-frost">
            {t("panel.next30")} ({region})
          </h2>
          <span className="chip !border-tactical/25 !bg-tactical/5 !text-[10px] !text-tactical">
            {nextWindowMin <= 30
              ? `${upcomingSpawns.length} ${t("panel.spawnsInWindow")}`
              : `${t("panel.nextWave")} ${formatCountdown(nextWindowMin)}`}
          </span>
        </div>

        {upcomingSpawns.length === 0 ? (
          <p className="text-xs text-muted-foreground italic">
            {t("panel.noSchedule")}
          </p>
        ) : (

           <div className="flex gap-3 overflow-x-auto pb-1">
            {upcomingSpawns.map((u, i) => (
              <button
                key={`${u.boss.key}-${u.spawn}-${i}`}
                onClick={() => {
                  setQuery(u.boss.nome);
                  setWorld("todos");
                }}
                 className="spawn-command-card min-w-[210px] shrink-0 p-4 text-left"
              >
                <div className="flex items-center justify-between gap-2 mb-1">
                   <span className="chip !text-[10px]">{u.boss.mundo}</span>
                  <span
                    className={`text-[11px] font-bold ${
                       u.inMin <= 15 ? "text-tactical" : "text-muted-foreground"
                    }`}
                  >
                    {u.inMin === 0 ? t("panel.now") : formatCountdown(u.inMin)}
                  </span>
                </div>
                 <div className="command-title mt-2 truncate text-base font-semibold text-tactical-frost">{u.boss.nome}</div>
                <div className="text-[11px] text-muted-foreground flex items-center gap-1 mt-0.5">
                  <Clock3 className="h-3 w-3" />
                  {formatMinutes24(u.minutes, 0)}
                </div>
              </button>
            ))}
          </div>
        )}
      </section>


      <div className="command-panel mb-5 flex flex-col gap-3 p-4 md:flex-row md:items-center">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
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
                <div className="min-w-0">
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
                    <MapPin className="h-3 w-3 shrink-0" />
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
                  {boss.spawns.map((s) => {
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
                          return m < 0 ? s : formatMinutes24(m, 0);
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
                    <Users2 className="h-3.5 w-3.5" />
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
                            className="flex items-center gap-2 rounded-lg border border-border/40 bg-background/40 px-2 py-1.5 text-xs"
                          >
                            <Avatar
                              url={p?.avatar_url}
                              nome={p?.nome ?? "?"}
                              className="h-6 w-6"
                              textClass="text-[10px]"
                            />
                            <span className="font-semibold flex-1 truncate flex items-center gap-1.5 min-w-0">
                              <span className="truncate">{p?.nome ?? "Jogador"}</span>
                              <RoleBadge role={topRole(k.user_id)} />
                              {rolesOf(k.user_id).map((cr) => (
                                <CustomRoleBadge key={cr.id} role={cr} />
                              ))}
                            </span>
                            <span className="chip !text-[10px]">{k.spawn_time}</span>
                            <span className="text-muted-foreground">{time}</span>
                            {(k.user_id === user?.id || meIsAdmin) && (
                              <button
                                onClick={() => deleteKill(k.id)}
                                className="ml-1 grid place-items-center h-6 w-6 rounded-md text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition"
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

function StatCard({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string | number;
}) {
  return (
    <div className="command-metric flex flex-col items-start gap-3 p-4 sm:flex-row sm:items-center sm:gap-4 sm:p-5">
      <div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-tactical/30 bg-tactical/10 text-tactical sm:h-12 sm:w-12">
        {icon}
      </div>
      <div className="min-w-0">
         <div className="text-[10px] font-bold uppercase leading-tight tracking-[0.14em] text-muted-foreground">{label}</div>
         <div className="command-title mt-1 text-xl font-semibold text-tactical-frost sm:text-2xl">{value}</div>
      </div>
    </div>
  );
}
