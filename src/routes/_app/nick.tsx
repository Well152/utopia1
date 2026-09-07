import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import {
  searchMir4Character,
  getMir4Profile,
  type Mir4Char,
  type Mir4Profile,
} from "@/lib/mir4.functions";
import { supabase } from "@/integrations/supabase/client";
import {
  Search,
  Loader2,
  Crown,
  Users2,
  Swords,
  ExternalLink,
  History,
  Server,
  TrendingUp,
  TrendingDown,
  ArrowRight,
  Tag,
} from "lucide-react";
import { toast } from "sonner";
import Mir4LocalHistory from "@/components/Mir4LocalHistory";

export const Route = createFileRoute("/_app/nick")({
  head: () => ({
    meta: [
      { title: "Buscar Nick Mir4 — Histórico de Servidor, Clã e Poder" },
      {
        name: "description",
        content:
          "Pesquise qualquer personagem do Mir4 pelo nick e veja poder de combate, classe, servidor, clã, nicks antigos e o histórico completo de transferências de servidor e trocas de clã.",
      },
      { property: "og:title", content: "Buscar Nick Mir4 — Histórico de Servidor, Clã e Poder" },
      {
        property: "og:description",
        content:
          "Consulta de personagens do Mir4: poder, classe, servidor, clã, nicks antigos e histórico de transferências.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: NickPage,
});

function fmt(n: number) {
  return n.toLocaleString("pt-BR");
}

function fmtDate(ms: number) {
  if (!ms) return "—";
  return new Date(ms).toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function Sparkline({ points }: { points: { power: number; at: number }[] }) {
  if (points.length < 2) return null;
  const values = points.map((p) => p.power);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const d = points
    .map((p, i) => {
      const x = (i / (points.length - 1)) * 100;
      const y = 30 - ((p.power - min) / span) * 26 - 2;
      return `${i === 0 ? "M" : "L"}${x.toFixed(2)},${y.toFixed(2)}`;
    })
    .join(" ");
  return (
    <svg viewBox="0 0 100 30" preserveAspectRatio="none" className="h-14 w-full">
      <path d={d} fill="none" stroke="currentColor" strokeWidth="1.4" className="text-primary" />
    </svg>
  );
}

function NickPage() {
  const search = useServerFn(searchMir4Character);
  const loadProfile = useServerFn(getMir4Profile);

  const [nick, setNick] = useState("");
  const [loading, setLoading] = useState(false);
  const [profileLoading, setProfileLoading] = useState(false);
  const [matches, setMatches] = useState<{ active: Mir4Char[]; old: Mir4Char[] } | null>(null);
  const [profile, setProfile] = useState<Mir4Profile | null>(null);
  const [localHistory, setLocalHistory] = useState<
    { clan: string | null; server: string | null; created_at: string }[]
  >([]);

  /** Guarda snapshot local só quando algo muda (servidor, clã ou poder). */
  const record = useCallback(async (p: Mir4Profile) => {
    const { data: last } = await supabase
      .from("mir4_snapshots")
      .select("server,clan,power")
      .eq("nick_lower", p.name.toLowerCase())
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    const prev = last as { server: string | null; clan: string | null; power: number } | null;
    if (prev && prev.server === p.server && prev.clan === p.clan && Number(prev.power) === p.power)
      return;
    await supabase.from("mir4_snapshots").insert({
      nick: p.name,
      nick_lower: p.name.toLowerCase(),
      server: p.server,
      clan: p.clan,
      class_name: p.className,
      power: p.power,
      rank: p.rank,
    });
  }, []);

  const openProfile = useCallback(
    async (name: string) => {
      setProfileLoading(true);
      setProfile(null);
      setLocalHistory([]);
      try {
        const res = await loadProfile({ data: { nick: name } });
        if (!res.profile) {
          toast.error("Perfil não encontrado para este nick");
          return;
        }
        setProfile(res.profile);
        const aliases = res.profile.knownNames.length > 0 ? res.profile.knownNames : [res.profile.name];
        const { data: snapshots } = await supabase
          .from("mir4_snapshots")
          .select("clan,server,created_at")
          .in(
            "nick_lower",
            aliases.map((alias) => alias.toLocaleLowerCase()),
          )
          .order("created_at", { ascending: true });
        setLocalHistory(
          (snapshots ?? []) as { clan: string | null; server: string | null; created_at: string }[],
        );
        void record(res.profile);
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Falha ao carregar perfil");
      } finally {
        setProfileLoading(false);
      }
    },
    [loadProfile, record],
  );

  async function run(e: React.FormEvent) {
    e.preventDefault();
    const q = nick.trim();
    if (q.length < 2) return toast.error("Digite pelo menos 2 letras do nick");
    setLoading(true);
    setProfile(null);
    setMatches(null);
    try {
      const res = await search({ data: { nick: q } });
      setMatches(res);
      const total = res.active.length + res.old.length;
      if (total === 0) toast.error("Nenhum personagem encontrado");
      else if (res.active.length === 1) await openProfile(res.active[0].name);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Falha na busca");
      setMatches({ active: [], old: [] });
    } finally {
      setLoading(false);
    }
  }

  const serverChanges = (profile?.logs ?? []).filter(
    (l) => l.serverFrom && l.serverTo && l.serverFrom !== l.serverTo,
  );
  const clanChanges = (profile?.logs ?? []).filter(
    (l) => (l.clanFrom || l.clanTo) && l.clanFrom !== l.clanTo,
  );
  /** Todos os clãs pelos quais o nick já passou (histórico + clã atual). */
  const clanHistory = (() => {
    if (!profile) return [] as { name: string; current: boolean }[];
    const seen = new Map<string, boolean>();
    for (const l of profile.logs) {
      for (const c of [l.clanFrom, l.clanTo]) {
        const name = (c ?? "").trim();
        if (name && !seen.has(name)) seen.set(name, false);
      }
    }
    for (const snapshot of localHistory) {
      const name = (snapshot.clan ?? "").trim();
      if (name && !seen.has(name)) seen.set(name, false);
    }
    const current = (profile.clan ?? "").trim();
    if (current) seen.set(current, true);
    return [...seen.entries()].map(([name, isCurrent]) => ({ name, current: isCurrent }));
  })();
  /** Todos os servidores pelos quais o nick já passou. */
  const serverHistory = (() => {
    if (!profile) return [] as string[];
    const set = new Set<string>();
    for (const l of profile.logs) {
      for (const s of [l.serverFrom, l.serverTo]) if (s) set.add(s);
    }
    for (const snapshot of localHistory) if (snapshot.server) set.add(snapshot.server);
    if (profile.server) set.add(profile.server);
    return [...set];
  })();
  const powerDelta =
    profile && profile.powerHistory.length > 1
      ? profile.power - profile.powerHistory[0].power
      : 0;

  return (
    <main className="mx-auto max-w-3xl px-4 py-6">
      <section className="panel p-5 mb-5">
        <h1 className="font-display text-2xl gold-text mb-1">Buscar Nick</h1>
        <p className="text-xs text-muted-foreground mb-4">
          Digite parte do nick. Buscamos nicks atuais e também nicks antigos de personagens
          renomeados, e o perfil traz servidor, clã, poder, transferências de servidor e trocas de
          clã.
        </p>
        <form onSubmit={run} className="flex gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              value={nick}
              onChange={(e) => setNick(e.target.value)}
              placeholder="Ex: PATRON"
              className="w-full rounded-md border border-border bg-secondary/40 pl-9 pr-3 py-2.5 text-sm outline-none focus:border-primary/60"
            />
          </div>
          <button type="submit" disabled={loading} className="btn btn-primary px-4 py-2.5">
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
            Buscar
          </button>
        </form>
      </section>

      {matches && (matches.active.length > 0 || matches.old.length > 0) && (
        <section className="panel mb-5 p-5">
          <h2 className="mb-3 text-sm font-semibold">Resultados</h2>
          <div className="grid gap-2 sm:grid-cols-2">
            {[...matches.active, ...matches.old].map((c) => (
              <button
                key={`${c.mode}-${c.name}`}
                onClick={() => openProfile(c.name)}
                className={`flex items-center gap-3 rounded-md border px-3 py-2 text-left transition hover:border-primary/60 hover:bg-primary/5 ${
                  c.mode === "old" ? "border-border/50 opacity-80" : "border-border"
                }`}
              >
                {c.classIcon ? (
                  <img
                    src={c.classIcon}
                    alt={c.className}
                    referrerPolicy="no-referrer"
                    className="h-7 w-7"
                  />
                ) : (
                  <Swords className="h-5 w-5 text-primary" />
                )}
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{c.name}</span>
                  <span className="text-[11px] text-muted-foreground">
                    {c.className} · {fmt(c.power)} PC
                  </span>
                </span>
                {c.mode === "old" && (
                  <span className="inline-flex items-center gap-1 rounded border border-border px-1.5 py-0.5 text-[10px] uppercase text-muted-foreground">
                    <Tag className="h-3 w-3" /> nick antigo
                  </span>
                )}
              </button>
            ))}
          </div>
        </section>
      )}

      {profileLoading && (
        <p className="panel flex items-center justify-center gap-2 p-6 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> Carregando histórico...
        </p>
      )}

      {profile && (
        <>
          <article className="panel overflow-hidden border-primary/20 bg-gradient-to-br from-slate-950 to-slate-900">
            <div className="flex items-center gap-4 p-4">
              {profile.classIcon ? (
                <img
                  src={profile.classIcon}
                  alt={profile.className}
                  referrerPolicy="no-referrer"
                  className="h-16 w-16 rounded-md border border-primary/30 bg-black/40 object-contain p-1"
                />
              ) : (
                <div className="grid h-16 w-16 place-items-center rounded-md border border-primary/30 bg-black/40">
                  <Swords className="h-6 w-6 text-primary" />
                </div>
              )}
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <h2 className="truncate font-display text-xl">{profile.name}</h2>
                  <span className="rounded-md border border-border bg-secondary/60 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide">
                    {profile.className}
                  </span>
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1">
                    <Crown className="h-3.5 w-3.5 text-primary" />
                    {profile.rank ? `Rank #${fmt(profile.rank)}` : "Sem rank"}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Server className="h-3.5 w-3.5" /> {profile.server ?? "—"}
                    {profile.region ? ` (${profile.region})` : ""}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Users2 className="h-3.5 w-3.5" /> {profile.clan ?? "Sem clã"}
                  </span>
                </div>
              </div>
              <div className="text-right">
                <div className="text-[10px] uppercase tracking-widest text-muted-foreground">
                  Poder
                </div>
                <div className="font-display text-2xl gold-text">{fmt(profile.power)}</div>
                {powerDelta !== 0 && (
                  <div
                    className={`inline-flex items-center gap-1 text-[11px] ${
                      powerDelta > 0 ? "text-emerald-400" : "text-red-400"
                    }`}
                  >
                    {powerDelta > 0 ? (
                      <TrendingUp className="h-3 w-3" />
                    ) : (
                      <TrendingDown className="h-3 w-3" />
                    )}
                    {powerDelta > 0 ? "+" : ""}
                    {fmt(powerDelta)}
                  </div>
                )}
              </div>
            </div>
            <a
              href={`https://forum.mir4global.com/rank?ranktype=1&searchname=${encodeURIComponent(profile.name)}`}
              target="_blank"
              rel="noreferrer"
              className="flex items-center justify-center gap-2 border-t border-border/60 bg-black/30 px-4 py-2 text-xs font-semibold text-primary transition hover:bg-primary/10"
            >
              Ver no ranking oficial <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </article>

          {profile.powerHistory.length > 1 && (
            <section className="panel mt-5 p-5">
              <h2 className="mb-1 flex items-center gap-2 font-semibold">
                <TrendingUp className="h-4 w-4 text-primary" /> Evolução de poder
              </h2>
              <p className="mb-2 text-xs text-muted-foreground">
                {fmtDate(profile.powerHistory[0].at)} →{" "}
                {fmtDate(profile.powerHistory[profile.powerHistory.length - 1].at)}
              </p>
              <Sparkline points={profile.powerHistory} />
              <div className="mt-2 flex flex-wrap gap-1">
                {profile.powerHistory.map((p) => (
                  <span
                    key={p.at}
                    className="rounded border border-border/60 bg-secondary/30 px-2 py-0.5 text-[11px]"
                    title={fmtDate(p.at)}
                  >
                    {fmt(p.power)}
                  </span>
                ))}
              </div>
            </section>
          )}

          <Mir4LocalHistory nick={profile.name} />



          {(clanHistory.length > 0 || serverHistory.length > 0) && (
            <section className="panel mt-5 p-5">
              <h2 className="mb-1 flex items-center gap-2 font-semibold">
                <Users2 className="h-4 w-4 text-primary" /> Clãs por onde já passou
              </h2>
              <p className="mb-3 text-xs text-muted-foreground">
                {clanHistory.length} clã(s) identificado(s) no histórico deste nick.
              </p>
              {!profile.fullHistoryAvailable && (
                <p className="mb-3 rounded-md border border-border bg-secondary/30 px-3 py-2 text-xs text-muted-foreground">
                  A API pública do Mirkit limita a ligação entre nicks antigos. Exibimos todas as
                  mudanças públicas disponíveis e os clãs acumulados pelas consultas deste site.
                </p>
              )}
              {profile.knownNames.length > 1 && (
                <div className="mb-3 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                  <Tag className="h-3.5 w-3.5 text-primary" /> Nicks relacionados:
                  {profile.knownNames.map((knownName) => (
                    <span key={knownName} className="rounded border border-border px-2 py-0.5">
                      {knownName}
                    </span>
                  ))}
                </div>
              )}
              <div className="mb-4 flex flex-wrap gap-1.5">
                {clanHistory.length === 0 && (
                  <span className="text-xs text-muted-foreground">Nenhum clã registrado.</span>
                )}
                {clanHistory.map((c) => (
                  <span
                    key={c.name}
                    className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-semibold ${
                      c.current
                        ? "border-primary/50 bg-primary/10 text-primary"
                        : "border-border bg-secondary/40 text-muted-foreground"
                    }`}
                  >
                    <Users2 className="h-3 w-3" /> {c.name}
                    {c.current && <span className="text-[9px] uppercase">atual</span>}
                  </span>
                ))}
              </div>
              <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold">
                <Server className="h-3.5 w-3.5 text-primary" /> Servidores
              </h3>
              <div className="flex flex-wrap gap-1.5">
                {serverHistory.map((sv) => (
                  <span
                    key={sv}
                    className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-semibold ${
                      sv === profile.server
                        ? "border-primary/50 bg-primary/10 text-primary"
                        : "border-border bg-secondary/40 text-muted-foreground"
                    }`}
                  >
                    {sv}
                    {sv === profile.server && <span className="text-[9px] uppercase">atual</span>}
                  </span>
                ))}
              </div>
            </section>
          )}

          <section className="panel mt-5 p-5">
            <h2 className="mb-1 flex items-center gap-2 font-semibold">
              <History className="h-4 w-4 text-primary" /> Histórico de servidor e clã
            </h2>
            <p className="mb-4 text-xs text-muted-foreground">
              Transferências de servidor: {serverChanges.length} · Trocas de clã:{" "}
              {clanChanges.length}
            </p>

            {profile.logs.length === 0 && (
              <p className="text-xs text-muted-foreground">
                Nenhuma mudança registrada para este personagem.
              </p>
            )}

            <div className="space-y-2">
              {[...profile.logs].reverse().map((l) => (
                <div
                  key={`${l.at}-${l.serverTo}-${l.clanTo}`}
                  className="rounded-md border border-primary/30 bg-primary/5 px-3 py-2 text-xs"
                >
                  <span className="text-muted-foreground">{fmtDate(l.at)}</span>
                  {l.serverFrom !== l.serverTo && (
                    <div className="mt-0.5 inline-flex items-center gap-1 pl-2 font-medium">
                      <Server className="h-3 w-3 text-primary" /> {l.serverFrom ?? "?"}
                      <ArrowRight className="h-3 w-3" /> {l.serverTo ?? "?"}
                    </div>
                  )}
                  {l.clanFrom !== l.clanTo && (
                    <div className="mt-0.5 flex items-center gap-1 pl-2 font-medium">
                      <Users2 className="h-3 w-3 text-primary" /> {l.clanFrom || "sem clã"}
                      <ArrowRight className="h-3 w-3" /> {l.clanTo || "sem clã"}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>
        </>
      )}

      {matches && matches.active.length === 0 && matches.old.length === 0 && !loading && (
        <p className="panel p-6 text-center text-sm text-muted-foreground">
          Nada encontrado. Tente escrever outra parte do nick.
        </p>
      )}
    </main>
  );
}
