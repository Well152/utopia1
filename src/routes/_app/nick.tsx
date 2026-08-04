import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { searchMir4Character, type Mir4Char } from "@/lib/mir4.functions";
import { Search, Loader2, Crown, Users2, Swords, ExternalLink } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/_app/nick")({
  head: () => ({
    meta: [
      { title: "Buscar Nick Mir4 — Boss Tracker" },
      {
        name: "description",
        content:
          "Pesquise qualquer personagem do Mir4 pelo nick e veja poder de combate, classe, clã e posição no ranking oficial.",
      },
      { property: "og:title", content: "Buscar Nick Mir4 — Boss Tracker" },
      {
        property: "og:description",
        content: "Consulta de personagens do Mir4 por nick: poder, classe, clã e ranking.",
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

function NickPage() {
  const search = useServerFn(searchMir4Character);
  const [nick, setNick] = useState("");
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<Mir4Char[] | null>(null);

  async function run(e: React.FormEvent) {
    e.preventDefault();
    const q = nick.trim();
    if (q.length < 2) return toast.error("Digite o nick completo do personagem");
    setLoading(true);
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

  return (
    <main className="mx-auto max-w-3xl px-4 py-6">
      <section className="panel p-5 mb-5">
        <h1 className="font-display text-2xl gold-text mb-1">Buscar Nick</h1>
        <p className="text-xs text-muted-foreground mb-4">
          Digite o nome completo do personagem (com caracteres especiais, igual no jogo). Os dados vêm
          do ranking oficial do Mir4.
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
              key={`${c.name}-${c.rank}`}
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

      {results && results.length === 0 && !loading && (
        <p className="panel p-6 text-center text-sm text-muted-foreground">
          Nada encontrado. A busca do Mir4 é por nome exato — confira letras, espaços e símbolos.
        </p>
      )}
    </main>
  );
}
