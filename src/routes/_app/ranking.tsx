import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Trophy, Medal, Crown, Flame } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { useGuildData } from "@/hooks/use-guild-data";
import { useRoles } from "@/hooks/use-roles";
import { RoleBadge } from "@/components/RoleBadge";
import { Avatar } from "@/components/Avatar";
import { daysAgoBR, todayBR } from "@/lib/spawn";
import { PageHeader } from "@/components/PageHeader";

export const Route = createFileRoute("/_app/ranking")({
  head: () => ({ meta: [{ title: "Ranking — Utopia" }] }),
  component: RankingPage,
});

const PERIODS = [
  { id: "hoje", label: "Hoje", days: 0 },
  { id: "7d", label: "7 dias", days: 6 },
  { id: "30d", label: "30 dias", days: 29 },
  { id: "tudo", label: "Tudo", days: -1 },
] as const;

type PeriodId = (typeof PERIODS)[number]["id"];

function RankingPage() {
  const { user } = useAuth();
  const { kills, profiles, loaded } = useGuildData();
  const { topRole } = useRoles();
  const [period, setPeriod] = useState<PeriodId>("7d");

  const rows = useMemo(() => {
    const p = PERIODS.find((x) => x.id === period)!;
    const from = p.days < 0 ? "" : p.days === 0 ? todayBR() : daysAgoBR(p.days);
    const counts = new Map<string, { kills: number; bosses: Set<string> }>();
    for (const k of kills) {
      if (from && k.kill_date < from) continue;
      const c = counts.get(k.user_id) ?? { kills: 0, bosses: new Set<string>() };
      c.kills += 1;
      c.bosses.add(k.boss_key);
      counts.set(k.user_id, c);
    }
    return [...counts.entries()]
      .map(([id, c]) => ({ id, kills: c.kills, bosses: c.bosses.size, profile: profiles[id] }))
      .sort((a, b) => b.kills - a.kills || b.bosses - a.bosses);
  }, [kills, profiles, period]);

  const max = rows[0]?.kills ?? 1;
  const podium = rows.slice(0, 3);
  const myPos = rows.findIndex((r) => r.id === user?.id);

  return (
    <main className="page-shell">
      <PageHeader
        eyebrow="Competição da guilda"
        title="Ranking de bosses"
        icon={<Trophy className="h-6 w-6 text-primary" />}
        right={
          <div className="seg">
            {PERIODS.map((p) => (
              <button key={p.id} onClick={() => setPeriod(p.id)} className={period === p.id ? "seg-item seg-item-active" : "seg-item"}>
                {p.label}
              </button>
            ))}
          </div>
        }
      />

      {!loaded ? (
        <div className="command-panel h-64 animate-pulse" />
      ) : rows.length === 0 ? (
        <div className="command-panel p-12 text-center text-muted-foreground">Ninguém marcou bosses nesse período ainda.</div>
      ) : (
        <>
          <section className="mb-6 grid items-end gap-4 sm:grid-cols-3">
            {[1, 0, 2].map((idx) => {
              const r = podium[idx];
              if (!r) return <div key={idx} className="hidden sm:block" />;
              const first = idx === 0;
              return (
                <div
                  key={r.id}
                  className={`command-panel relative overflow-hidden p-6 text-center ${first ? "podium-first sm:-translate-y-4" : ""} ${idx === 1 ? "order-2 sm:order-none" : idx === 2 ? "order-3 sm:order-none" : "order-1 sm:order-none"}`}
                >
                  <div className="mx-auto mb-3 grid h-9 w-9 place-items-center rounded-full border border-primary/40 bg-primary/15 text-primary">
                    {first ? <Crown className="h-4 w-4" /> : <Medal className="h-4 w-4" />}
                  </div>
                  <Avatar
                    url={r.profile?.avatar_url}
                    nome={r.profile?.nome ?? "?"}
                    className={`mx-auto ${first ? "h-20 w-20" : "h-16 w-16"} rounded-full border-2 border-primary/50 ring-4 ring-primary/10`}
                    textClass="text-lg"
                  />
                  <p className="mt-3 truncate text-base font-semibold text-foreground">{r.profile?.nome ?? "Jogador"}</p>
                  <div className="mt-1 flex justify-center"><RoleBadge role={topRole(r.id)} /></div>
                  <p className="mt-3 text-3xl font-bold brand-text">{r.kills}</p>
                  <p className="text-xs text-muted-foreground">kills • {r.bosses} bosses diferentes</p>
                  <span className="absolute right-3 top-3 text-xs font-bold text-muted-foreground">#{idx + 1}</span>
                </div>
              );
            })}
          </section>

          {myPos >= 0 && (
            <div className="mb-4 flex items-center gap-3 rounded-xl border border-primary/30 bg-primary/10 px-4 py-3 text-sm">
              <Flame className="h-4 w-4 text-primary" />
              Você está em <b className="text-foreground">#{myPos + 1}</b> com <b className="text-foreground">{rows[myPos].kills}</b> kills nesse período.
            </div>
          )}

          <section className="command-panel overflow-hidden">
            <div className="grid grid-cols-[3rem_1fr_6rem] items-center border-b border-border/60 px-4 py-3 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground sm:grid-cols-[3rem_1fr_minmax(8rem,16rem)_6rem]">
              <span>#</span>
              <span>Membro</span>
              <span className="hidden sm:block">Participação</span>
              <span className="text-right">Kills</span>
            </div>
            <ul>
              {rows.map((r, i) => (
                <li
                  key={r.id}
                  className={`grid grid-cols-[3rem_1fr_6rem] items-center px-4 py-3 text-sm transition hover:bg-primary/[0.04] sm:grid-cols-[3rem_1fr_minmax(8rem,16rem)_6rem] ${r.id === user?.id ? "bg-primary/[0.06]" : ""} ${i < rows.length - 1 ? "border-b border-border/40" : ""}`}
                >
                  <span className={`font-bold tabular-nums ${i < 3 ? "text-primary" : "text-muted-foreground"}`}>{i + 1}</span>
                  <span className="flex min-w-0 items-center gap-3">
                    <Avatar url={r.profile?.avatar_url} nome={r.profile?.nome ?? "?"} className="h-8 w-8 rounded-full" textClass="text-[10px]" />
                    <span className="min-w-0">
                      <span className="flex items-center gap-1.5">
                        <span className="truncate font-semibold text-foreground">{r.profile?.nome ?? "Jogador"}</span>
                        <RoleBadge role={topRole(r.id)} />
                      </span>
                      <span className="text-xs text-muted-foreground">{r.bosses} bosses diferentes</span>
                    </span>
                  </span>
                  <span className="hidden pr-6 sm:block">
                    <span className="block h-2 overflow-hidden rounded-full bg-secondary">
                      <span className="block h-full rounded-full bar-fill" style={{ width: `${Math.max(4, (r.kills / max) * 100)}%` }} />
                    </span>
                  </span>
                  <span className="text-right font-semibold tabular-nums text-foreground">{r.kills}</span>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </main>
  );
}
