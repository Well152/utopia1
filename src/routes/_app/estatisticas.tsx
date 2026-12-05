import { createFileRoute } from "@tanstack/react-router";
import { useMemo } from "react";
import { BarChart3, Swords, Users, Skull, Clock3 } from "lucide-react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useGuildData } from "@/hooks/use-guild-data";
import { useBosses } from "@/hooks/use-bosses";
import { PageHeader } from "@/components/PageHeader";
import { daysAgoBR, hourBR } from "@/lib/spawn";

export const Route = createFileRoute("/_app/estatisticas")({
  head: () => ({ meta: [{ title: "Estatísticas — Utopia" }] }),
  component: EstatisticasPage,
});

const AXIS = { fontSize: 11, fill: "var(--color-muted-foreground)" };

function ChartTooltip({ active, payload, label, unit = "kills" }: { active?: boolean; payload?: { value: number }[]; label?: string; unit?: string }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border border-border bg-popover px-3 py-2 text-xs shadow-xl">
      <p className="text-muted-foreground">{label}</p>
      <p className="mt-0.5 font-semibold text-foreground">
        {payload[0].value} {unit}
      </p>
    </div>
  );
}

function EstatisticasPage() {
  const { kills, profiles, loaded } = useGuildData();
  const { allBosses } = useBosses();

  const bossName = useMemo(() => {
    const m: Record<string, string> = {};
    for (const b of allBosses) m[b.key] = b.nome;
    return m;
  }, [allBosses]);

  const stats = useMemo(() => {
    // kills por dia (últimos 14 dias)
    const days: { dia: string; date: string; kills: number }[] = [];
    for (let i = 13; i >= 0; i--) {
      const d = daysAgoBR(i);
      const [, mm, dd] = d.split("-");
      days.push({ date: d, dia: `${dd}/${mm}`, kills: 0 });
    }
    const dayIdx = new Map(days.map((d, i) => [d.date, i]));
    const byBoss = new Map<string, number>();
    const byHour = Array.from({ length: 24 }, (_, h) => ({ hora: `${String(h).padStart(2, "0")}h`, kills: 0 }));
    const active7 = new Set<string>();
    const from7 = daysAgoBR(6);

    for (const k of kills) {
      const i = dayIdx.get(k.kill_date);
      if (i !== undefined) days[i].kills += 1;
      byBoss.set(k.boss_key, (byBoss.get(k.boss_key) ?? 0) + 1);
      if (k.created_at) byHour[hourBR(k.created_at)].kills += 1;
      if (k.kill_date >= from7) active7.add(k.user_id);
    }

    const topBosses = [...byBoss.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([key, n]) => ({ boss: bossName[key] ?? key, kills: n }));
    const peak = byHour.reduce((a, b) => (b.kills > a.kills ? b : a), byHour[0]);
    return { days, topBosses, byHour, active7: active7.size, peak };
  }, [kills, bossName]);

  const cards = [
    { icon: <Swords className="h-4 w-4" />, label: "Kills registradas", value: kills.length },
    { icon: <Users className="h-4 w-4" />, label: "Ativos nos últimos 7 dias", value: `${stats.active7}/${Object.keys(profiles).length}` },
    { icon: <Skull className="h-4 w-4" />, label: "Boss mais feito", value: stats.topBosses[0]?.boss ?? "—" },
    { icon: <Clock3 className="h-4 w-4" />, label: "Horário mais ativo", value: stats.peak.kills ? stats.peak.hora : "—" },
  ];

  return (
    <main className="page-shell">
      <PageHeader eyebrow="Atividade da guilda" title="Estatísticas" icon={<BarChart3 className="h-6 w-6 text-primary" />} />

      <section className="mb-6 grid grid-cols-2 gap-3 xl:grid-cols-4">
        {cards.map((c) => (
          <div key={c.label} className="command-metric p-4 sm:p-5">
            <div className="mb-3 grid h-9 w-9 place-items-center rounded-lg border border-primary/30 bg-primary/10 text-primary">{c.icon}</div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{c.label}</p>
            <p className="mt-1 truncate text-xl font-semibold text-foreground sm:text-2xl">{loaded ? c.value : "…"}</p>
          </div>
        ))}
      </section>

      <section className="mb-5 command-panel p-5">
        <h2 className="mb-1 text-base font-semibold text-foreground">Kills por dia</h2>
        <p className="mb-4 text-xs text-muted-foreground">Últimos 14 dias</p>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={stats.days} margin={{ left: -20, right: 8, top: 4 }}>
              <defs>
                <linearGradient id="barViolet" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--color-primary)" stopOpacity={1} />
                  <stop offset="100%" stopColor="var(--neon-2)" stopOpacity={0.7} />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} stroke="var(--color-border)" strokeOpacity={0.5} />
              <XAxis dataKey="dia" tick={AXIS} axisLine={false} tickLine={false} />
              <YAxis allowDecimals={false} tick={AXIS} axisLine={false} tickLine={false} />
              <Tooltip cursor={{ fill: "var(--color-primary)", fillOpacity: 0.08 }} content={<ChartTooltip />} />
              <Bar dataKey="kills" fill="url(#barViolet)" radius={[6, 6, 0, 0]} maxBarSize={36} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      <div className="grid gap-5 lg:grid-cols-2">
        <section className="command-panel p-5">
          <h2 className="mb-1 text-base font-semibold text-foreground">Bosses mais feitos</h2>
          <p className="mb-4 text-xs text-muted-foreground">Total de marcações por boss</p>
          {stats.topBosses.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">Sem dados ainda.</p>
          ) : (
            <ul className="space-y-3">
              {stats.topBosses.map((b) => (
                <li key={b.boss}>
                  <div className="mb-1 flex items-center justify-between text-sm">
                    <span className="truncate text-foreground">{b.boss}</span>
                    <span className="tabular-nums text-muted-foreground">{b.kills}</span>
                  </div>
                  <span className="block h-2 overflow-hidden rounded-full bg-secondary">
                    <span className="block h-full rounded-full bar-fill" style={{ width: `${(b.kills / stats.topBosses[0].kills) * 100}%` }} />
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="command-panel p-5">
          <h2 className="mb-1 text-base font-semibold text-foreground">Horários mais ativos</h2>
          <p className="mb-4 text-xs text-muted-foreground">Quando a guilda mais marca bosses (horário de Brasília)</p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats.byHour} margin={{ left: -20, right: 8, top: 4 }}>
                <CartesianGrid vertical={false} stroke="var(--color-border)" strokeOpacity={0.5} />
                <XAxis dataKey="hora" tick={AXIS} axisLine={false} tickLine={false} interval={2} />
                <YAxis allowDecimals={false} tick={AXIS} axisLine={false} tickLine={false} />
                <Tooltip cursor={{ fill: "var(--color-primary)", fillOpacity: 0.08 }} content={<ChartTooltip />} />
                <Bar dataKey="kills" fill="var(--neon-2)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>
    </main>
  );
}
