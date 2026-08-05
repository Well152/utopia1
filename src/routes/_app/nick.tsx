import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { searchMir4Character, type Mir4Char } from "@/lib/mir4.functions";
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
  ArrowRight,
} from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/_app/nick")({
  head: () => ({
    meta: [
      { title: "Buscar Nick Mir4 — Histórico de Servidor e Clã" },
      {
        name: "description",
        content:
          "Pesquise qualquer personagem do Mir4 pelo nick e veja poder de combate, classe, servidor, clã e o histórico de mudanças de servidor, clã e poder.",
      },
      { property: "og:title", content: "Buscar Nick Mir4 — Histórico de Servidor e Clã" },
      {
        property: "og:description",
        content: "Consulta de personagens do Mir4: poder, classe, servidor, clã e histórico.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: NickPage,
});

type Snapshot = {
  id: string;
  nick: string;
  server: string | null;
  clan: string | null;
  class_name: string | null;
  power: number;
  rank: number | null;
  created_at: string;
};

function fmt(n: number) {
  return n.toLocaleString("pt-BR");
}

function fmtDate(iso: string) {
  return new Date(iso).toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function NickPage() {
  const search = useServerFn(searchMir4Character);
  const [nick, setNick] = useState("");
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<Mir4Char[] | null>(null);
  const [history, setHistory] = useState<Snapshot[]>([]);

  const loadHistory = useCallback(async (name: string) => {
    const { data } = await supabase
      .from("mir4_snapshots")
      .select("id,nick,server,clan,class_name,power,rank,created_at")
      .eq("nick_lower", name.toLowerCase())
      .order("created_at", { ascending: false })
      .limit(60);
    setHistory((data as Snapshot[]) ?? []);
  }, []);

  /** Guarda um snapshot só quando algo muda (servidor, clã ou poder). */
  const record = useCallback(async (c: Mir4Char) => {
    const { data: last } = await supabase
      .from("mir4_snapshots")
      .select("server,clan,power")
      .eq("nick_lower", c.name.toLowerCase())
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    const prev = last as { server: string | null; clan: string | null; power: number } | null;
    if (prev && prev.server === c.server && prev.clan === c.clan && Number(prev.power) === c.power)
      return;
    await supabase.from("mir4_snapshots").insert({
      nick: c.name,
      nick_lower: c.name.toLowerCase(),
      server: c.server,
      clan: c.clan,
      class_name: c.className,
      power: c.power,
      rank: c.rank,
    });
  }, []);

  useEffect(() => {
    if (!results || results.length === 0) return;
    const main = results[0];
    (async () => {
      await record(main);
      await loadHistory(main.name);
    })();
  }, [results, record, loadHistory]);

  async function run(e: React.FormEvent) {
    e.preventDefault();
    const q = nick.trim();
    if (q.length < 2) return toast.error("Digite o nick completo do personagem");
    setLoading(true);
    setHistory([]);
    try {
      const res = await search({ data: { nick: q } });
      setResults(res.results);
      if (res.results.length === 0) toast.error("Nenhum personagem encontrado com esse nick");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Falha na busca");
      setResults([]);
    } finally {
      setLoading(false);
    }
  }

  const changes = history
    .map((s, i) => {
      const older = history[i + 1];
      if (!older) return null;
      const diffs: string[] = [];
      if (older.server !== s.server)
        diffs.push(`Servidor: ${older.server ?? "?"} → ${s.server ?? "?"}`);
      if (older.clan !== s.clan) diffs.push(`Clã: ${older.clan ?? "sem clã"} → ${s.clan ?? "sem clã"}`);
      if (Number(older.power) !== Number(s.power))
        diffs.push(`Poder: ${fmt(Number(older.power))} → ${fmt(Number(s.power))}`);
      return diffs.length ? { at: s.created_at, diffs } : null;
    })
    .filter(Boolean) as { at: string; diffs: string[] }[];

  const servers = [...new Set(history.map((h) => h.server).filter(Boolean))] as string[];
  const clans = [...new Set(history.map((h) => h.clan).filter(Boolean))] as string[];

  return (
    <main className="mx-auto max-w-3xl px-4 py-6">
      <section className="panel p-5 mb-5">
        <h1 className="font-display text-2xl gold-text mb-1">Buscar Nick</h1>
        <p className="text-xs text-muted-foreground mb-4">
          Digite o nome completo do personagem (igual no jogo). A busca varre todos os servidores do
          ranking oficial do Mir4 e o site guarda o histórico de servidor, clã e poder de cada nick
          consultado.
        </p>
        <form onSubmit={run} className="flex gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              value={nick}
              onChange={(e) => setNick(e.target.value)}
              placeholder="Ex: 77 PATRON"
              className="w-full rounded-md border border-border bg-secondary/40 pl-9 pr-3 py-2.5 text-sm outline-none focus:border-primary/60"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-md border border-primary/50 bg-primary/10 px-4 py-2.5 text-sm font-semibold text-primary hover:bg-primary/20 transition disabled:opacity-50"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
            Buscar
          </button>
        </form>
      </section>

      {results && results.length > 0 && (
        <section className="space-y-3">
          {results.map((c) => (
            <article
              key={`${c.name}-${c.rank}-${c.server ?? ""}`}
              className="panel overflow-hidden bg-gradient-to-br from-slate-950 to-slate-900 border-primary/20"
            >
              <div className="flex items-center gap-4 p-4">
                {c.classIcon ? (
                  <img
                    src={c.classIcon}
                    alt={c.className}
                    referrerPolicy="no-referrer"
                    className="h-16 w-16 rounded-md border border-primary/30 bg-black/40 object-cover"
                  />
                ) : (
                  <div className="grid h-16 w-16 place-items-center rounded-md border border-primary/30 bg-black/40">
                    <Swords className="h-6 w-6 text-primary" />
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <h2 className="font-display text-xl truncate">{c.name}</h2>
                    <span className="rounded-md border border-border bg-secondary/60 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide">
                      {c.className}
                    </span>
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                    <span className="inline-flex items-center gap-1">
                      <Crown className="h-3.5 w-3.5 text-primary" /> Rank #{fmt(c.rank)}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Server className="h-3.5 w-3.5" /> {c.server ?? "—"}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Users2 className="h-3.5 w-3.5" /> {c.clan ?? "Sem clã"}
                    </span>
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-[10px] uppercase tracking-widest text-muted-foreground">
                    Poder
                  </div>
                  <div className="font-display text-2xl gold-text">{fmt(c.power)}</div>
                </div>
              </div>
              <a
                href={`https://forum.mir4global.com/rank?ranktype=1&searchname=${encodeURIComponent(c.name)}`}
                target="_blank"
                rel="noreferrer"
                className="flex items-center justify-center gap-2 border-t border-border/60 bg-black/30 px-4 py-2 text-xs font-semibold text-primary hover:bg-primary/10 transition"
              >
                Ver no ranking oficial <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </article>
          ))}
        </section>
      )}

      {results && results.length > 0 && (
        <section className="panel mt-5 p-5">
          <h2 className="mb-1 flex items-center gap-2 font-semibold">
            <History className="h-4 w-4 text-primary" /> Histórico de {results[0].name}
          </h2>
          <p className="mb-4 text-xs text-muted-foreground">
            Registrado a cada consulta — mostra transferências de servidor, trocas de clã e evolução
            de poder.
          </p>

          <div className="mb-4 grid gap-2 sm:grid-cols-2">
            <div className="rounded-md border border-border/60 bg-secondary/30 p-3">
              <div className="mb-1 text-[10px] uppercase tracking-widest text-muted-foreground">
                Servidores registrados
              </div>
              <div className="flex flex-wrap gap-1">
                {servers.length === 0 && <span className="text-xs text-muted-foreground">—</span>}
                {servers.map((s) => (
                  <span
                    key={s}
                    className="rounded border border-primary/40 bg-primary/10 px-2 py-0.5 text-[11px] font-semibold text-primary"
                  >
                    {s}
                  </span>
                ))}
              </div>
            </div>
            <div className="rounded-md border border-border/60 bg-secondary/30 p-3">
              <div className="mb-1 text-[10px] uppercase tracking-widest text-muted-foreground">
                Clãs registrados
              </div>
              <div className="flex flex-wrap gap-1">
                {clans.length === 0 && <span className="text-xs text-muted-foreground">—</span>}
                {clans.map((s) => (
                  <span
                    key={s}
                    className="rounded border border-border bg-background/50 px-2 py-0.5 text-[11px]"
                  >
                    {s}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {changes.length > 0 && (
            <div className="mb-4 space-y-2">
              <div className="text-[10px] uppercase tracking-widest text-muted-foreground">
                Mudanças detectadas
              </div>
              {changes.map((c) => (
                <div
                  key={c.at}
                  className="rounded-md border border-primary/30 bg-primary/5 px-3 py-2 text-xs"
                >
                  <span className="text-muted-foreground">{fmtDate(c.at)}</span>
                  {c.diffs.map((d) => (
                    <div key={d} className="mt-0.5 inline-flex items-center gap-1 pl-2 font-medium">
                      <ArrowRight className="h-3 w-3 text-primary" /> {d}
                    </div>
                  ))}
                </div>
              ))}
            </div>
          )}

          <div className="overflow-x-auto rounded-md border border-border/60">
            <table className="w-full text-xs">
              <thead className="bg-secondary/50 text-[10px] uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-3 py-2 text-left">Data</th>
                  <th className="px-3 py-2 text-left">Servidor</th>
                  <th className="px-3 py-2 text-left">Clã</th>
                  <th className="px-3 py-2 text-right">Poder</th>
                  <th className="px-3 py-2 text-right">Rank</th>
                </tr>
              </thead>
              <tbody>
                {history.map((h) => (
                  <tr key={h.id} className="border-t border-border/40">
                    <td className="whitespace-nowrap px-3 py-2 text-muted-foreground">
                      {fmtDate(h.created_at)}
                    </td>
                    <td className="px-3 py-2">{h.server ?? "—"}</td>
                    <td className="px-3 py-2">{h.clan ?? "Sem clã"}</td>
                    <td className="px-3 py-2 text-right font-semibold">{fmt(Number(h.power))}</td>
                    <td className="px-3 py-2 text-right text-muted-foreground">
                      {h.rank ? `#${fmt(h.rank)}` : "—"}
                    </td>
                  </tr>
                ))}
                {history.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-3 py-4 text-center text-muted-foreground">
                      <span className="inline-flex items-center gap-1">
                        <TrendingUp className="h-3.5 w-3.5" /> Primeiro registro deste nick — volte
                        depois para comparar.
                      </span>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {results && results.length === 0 && !loading && (
        <p className="panel p-6 text-center text-sm text-muted-foreground">
          Nada encontrado. A busca do Mir4 é por nome exato — confira letras, espaços e símbolos.
        </p>
      )}
    </main>
  );
}
