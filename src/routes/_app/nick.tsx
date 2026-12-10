import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import {
  searchMir4Character,
  getMir4Profile,
  getMir4ServerContext,
  type Mir4Char,
  type Mir4Profile,
  type Mir4RankRow,
} from "@/lib/mir4.functions";
import { supabase } from "@/integrations/supabase/client";
import { autoCrawlMir4Server, getMir4LocalHistory } from "@/lib/mir4-crawl.functions";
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
  X,
  Copy,
  Share2,
  Clock3,
  Trophy,
  Sparkles,
  ArrowUp,
  ArrowDown,
  Star,
  GitCompare,
  Medal,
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

/** número curto: 1.234.567 -> 1,23M */
function fmtShort(n: number) {
  const a = Math.abs(n);
  if (a >= 1e9) return `${(n / 1e9).toLocaleString("pt-BR", { maximumFractionDigits: 2 })}B`;
  if (a >= 1e6) return `${(n / 1e6).toLocaleString("pt-BR", { maximumFractionDigits: 2 })}M`;
  if (a >= 1e3) return `${(n / 1e3).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}K`;
  return fmt(n);
}

function fmtDay(ms: number) {
  if (!ms) return "—";
  return new Date(ms).toLocaleDateString("pt-BR", { day: "2-digit", month: "short" });
}

/** gráfico de evolução do poder: área com gradiente, pontos e valores de início/fim */
function PowerChart({ points }: { points: { power: number; at: number }[] }) {
  const [hover, setHover] = useState<number | null>(null);
  if (points.length < 2) return null;
  const W = 600, H = 150, P = 10;
  const values = points.map((p) => p.power);
  // escala com folga mínima de 3% do poder: variações pequenas não viram "picos" falsos
  const pad = Math.max(0, Math.max(...values) * 0.03 - (Math.max(...values) - Math.min(...values))) / 2;
  const min = Math.min(...values) - pad;
  const max = Math.max(...values) + pad;
  const span = max - min || 1;
  const xy = points.map((p, i) => [P + (i / (points.length - 1)) * (W - 2 * P), H - P - ((p.power - min) / span) * (H - 2 * P - 14)] as const);
  const line = xy.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  const area = `${line} L${xy[xy.length - 1][0].toFixed(1)},${H - P} L${xy[0][0].toFixed(1)},${H - P} Z`;
  const h = hover ?? points.length - 1;
  return (
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="h-40 w-full" preserveAspectRatio="none" onMouseLeave={() => setHover(null)}>
        <defs>
          <linearGradient id="pw-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="currentColor" stopOpacity=".35" />
            <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
          </linearGradient>
        </defs>
        <g className="text-primary">
          <path d={area} fill="url(#pw-fill)" />
          <path d={line} fill="none" stroke="currentColor" strokeWidth="2.2" vectorEffect="non-scaling-stroke" />
          {xy.map(([x, y], i) => (
            <g key={i}>
              <rect x={x - (W / points.length) / 2} y={0} width={W / points.length} height={H} fill="transparent" onMouseEnter={() => setHover(i)} />
              <circle cx={x} cy={y} r={i === h ? 5 : 2.6} fill={i === h ? "#fff" : "currentColor"} stroke="currentColor" strokeWidth="2" vectorEffect="non-scaling-stroke" />
            </g>
          ))}
        </g>
      </svg>
      <div className="mt-1 flex items-center justify-between text-[11px] text-muted-foreground">
        <span>{fmtDay(points[0].at)} · {fmtShort(points[0].power)}</span>
        <span className="rounded-md border border-primary/30 bg-primary/10 px-2 py-0.5 font-semibold text-primary">
          {fmtDate(points[h].at)} — {fmt(points[h].power)}
        </span>
        <span>{fmtDay(points[points.length - 1].at)} · {fmtShort(points[points.length - 1].power)}</span>
      </div>
    </div>
  );
}

const FAV_KEY = "nick-favoritos";
type Fav = { name: string; power: number; className: string; icon: string | null; at: number };
function readFavs(): Fav[] {
  try { return JSON.parse(localStorage.getItem(FAV_KEY) ?? "[]"); } catch { return []; }
}

/** linha de ranking clicável */
function RankLine({ r, me, onOpen }: { r: Mir4RankRow; me?: boolean; onOpen: (n: string) => void }) {
  const medal = r.rank === 1 ? "text-amber-300" : r.rank === 2 ? "text-slate-300" : r.rank === 3 ? "text-orange-400" : "text-muted-foreground";
  return (
    <button
      type="button"
      onClick={() => onOpen(r.name)}
      className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition hover:bg-primary/10 ${me ? "border border-primary/50 bg-primary/15" : ""}`}
    >
      <span className={`w-10 shrink-0 font-bold tabular-nums ${medal}`}>#{r.rank ?? "?"}</span>
      <span className="min-w-0 flex-1 truncate font-medium">{r.name}</span>
      <span className="hidden max-w-[40%] truncate text-[11px] text-muted-foreground sm:block">{r.clan ?? ""}</span>
      <span className="w-16 shrink-0 text-right font-semibold tabular-nums">{fmtShort(r.power)}</span>
    </button>
  );
}

const RECENT_KEY = "nick-recentes";
function readRecent(): string[] {
  try { return JSON.parse(localStorage.getItem(RECENT_KEY) ?? "[]").slice(0, 8); } catch { return []; }
}

function NickPage() {
  const search = useServerFn(searchMir4Character);
  const loadProfile = useServerFn(getMir4Profile);
  const loadContext = useServerFn(getMir4ServerContext);
  const autoCrawl = useServerFn(autoCrawlMir4Server);
  const loadAlias = useServerFn(getMir4LocalHistory);
  const [alias, setAlias] = useState<{
    names: string[];
    links: { oldName: string; newName: string; server: string | null; clan: string | null; confidence: number; detectedAt: string }[];
    clans: string[];
  } | null>(null);
  const [ctx, setCtx] = useState<{ top: Mir4RankRow[]; around: Mir4RankRow[]; clan: Mir4RankRow[] } | null>(null);
  const [ctxLoading, setCtxLoading] = useState(false);
  const [favs, setFavs] = useState<Fav[]>([]);
  const [cmp, setCmp] = useState<Mir4Profile | null>(null);

  const [nick, setNick] = useState("");
  const [loading, setLoading] = useState(false);
  const [profileLoading, setProfileLoading] = useState(false);
  const [matches, setMatches] = useState<{ active: Mir4Char[]; old: Mir4Char[] } | null>(null);
  const [profile, setProfile] = useState<Mir4Profile | null>(null);
  const [recent, setRecent] = useState<string[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);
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
        // nicks antigos da nossa base + varredura automática do servidor (segundo plano)
        setAlias(null);
        loadAlias({ data: { nick: res.profile.name } })
          .then((r) => setAlias(r.history as never))
          .catch(() => setAlias({ names: [], links: [], clans: [] }));
        if (res.profile.server)
          void autoCrawl({ data: { region: res.profile.region ?? "", server: res.profile.server } })
            .then((r) => { if (!r.ran) console.info("[nick] varredura:", r.why); else console.info("[nick] varredura ok", r); })
            .catch((err) => console.warn("[nick] varredura falhou", err));
        // ranking do servidor ao redor (em segundo plano)
        setCtx(null);
        setCtxLoading(true);
        loadContext({ data: { region: res.profile.region ?? "", server: res.profile.server ?? "", rank: res.profile.rank, clan: res.profile.clan } })
          .then((c) => setCtx(c))
          .catch(() => setCtx({ top: [], around: [], clan: [] }))
          .finally(() => setCtxLoading(false));
        // guarda nas buscas recentes e deixa o link compartilhável (?q=nick)
        setRecent((prev) => {
          const next = [res.profile!.name, ...prev.filter((x) => x.toLowerCase() !== res.profile!.name.toLowerCase())].slice(0, 8);
          try { localStorage.setItem(RECENT_KEY, JSON.stringify(next)); } catch { /* */ }
          return next;
        });
        try { window.history.replaceState(null, "", `?q=${encodeURIComponent(res.profile.name)}`); } catch { /* */ }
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
    [loadProfile, loadContext, loadAlias, autoCrawl, record],
  );

  async function run(e?: React.FormEvent, forced?: string) {
    e?.preventDefault();
    const q = (forced ?? nick).trim();
    if (forced) setNick(forced);
    if (q.length < 2) return toast.error("Digite pelo menos 2 letras do nick");
    setLoading(true);
    setProfile(null);
    setMatches(null);
    try {
      const res = await search({ data: { nick: q } });
      setMatches(res);
      const total = res.active.length + res.old.length;
      if (total === 0) toast.error("Nenhum personagem encontrado");
      else {
        // abre direto quando há só um, ou quando o nick digitado bate exatamente
        const exact = res.active.find((c) => c.name.toLowerCase() === q.toLowerCase());
        if (res.active.length === 1) await openProfile(res.active[0].name);
        else if (exact) await openProfile(exact.name);
      }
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
  /** Todos os nicks da conta: API (nome antigo) + trocas detectadas pela nossa base. */
  const allNicks = (() => {
    if (!profile) return [] as { name: string; current: boolean; source: string; at?: string; conf?: number }[];
    const map = new Map<string, { name: string; current: boolean; source: string; at?: string; conf?: number }>();
    const add = (name: string, source: string, at?: string, conf?: number) => {
      const k = name.trim().toLowerCase();
      if (!k) return;
      const cur = map.get(k);
      if (!cur) map.set(k, { name: name.trim(), current: k === profile.name.toLowerCase(), source, at, conf });
      else if (at && !cur.at) Object.assign(cur, { at, conf });
    };
    add(profile.name, "atual");
    for (const n of profile.knownNames) add(n, "Mirkit");
    for (const l of alias?.links ?? []) {
      add(l.oldName, "detectado", l.detectedAt, l.confidence);
      add(l.newName, "detectado", l.detectedAt, l.confidence);
    }
    for (const n of alias?.names ?? []) add(n, "nossa base");
    return [...map.values()].sort((a, b) => Number(b.current) - Number(a.current) || (a.at ?? "").localeCompare(b.at ?? ""));
  })();
  /** Clãs com período: entrada, saída e quanto tempo ficou. */
  const clanPeriods = (() => {
    if (!profile) return [] as { name: string; from: number | null; to: number | null; current: boolean }[];
    const out: { name: string; from: number | null; to: number | null; current: boolean }[] = [];
    const changes = [...profile.logs].filter((l) => l.clanFrom !== l.clanTo).sort((a, b) => a.at - b.at);
    let open: { name: string; from: number | null } | null = null;
    for (const l of changes) {
      const fromName = (l.clanFrom ?? "").trim();
      if (open && open.name === fromName) out.push({ ...open, to: l.at, current: false });
      else if (fromName) out.push({ name: fromName, from: null, to: l.at, current: false });
      const toName = (l.clanTo ?? "").trim();
      open = toName ? { name: toName, from: l.at } : null;
    }
    const current = (profile.clan ?? "").trim();
    if (open && open.name === current) out.push({ ...open, to: null, current: true });
    else {
      if (open) out.push({ ...open, to: null, current: false });
      if (current) out.push({ name: current, from: null, to: null, current: true });
    }
    // clãs vistos só pela nossa base (snapshots / histórico próprio)
    const known = new Set(out.map((c) => c.name));
    const seen = new Map<string, { a: number; b: number }>();
    for (const sn of localHistory) {
      const n = (sn.clan ?? "").trim();
      if (!n || known.has(n)) continue;
      const t = new Date(sn.created_at).getTime();
      const e = seen.get(n);
      seen.set(n, e ? { a: Math.min(e.a, t), b: Math.max(e.b, t) } : { a: t, b: t });
    }
    for (const [name, r] of seen) out.push({ name, from: r.a, to: r.b, current: false });
    for (const n of alias?.clans ?? []) if (n && !out.some((c) => c.name === n)) out.push({ name: n, from: null, to: null, current: false });
    return out.sort((a, b) => Number(b.current) - Number(a.current) || (b.to ?? b.from ?? 0) - (a.to ?? a.from ?? 0));
  })();
  const dur = (a: number | null, b: number | null) => {
    if (!a) return null;
    const d = Math.max(0, Math.round(((b ?? Date.now()) - a) / 86_400_000));
    return d >= 365 ? `${(d / 365).toFixed(1).replace(".", ",")} ano(s)` : d >= 30 ? `${Math.round(d / 30)} mês(es)` : `${d} dia(s)`;
  };
  const powerDelta =
    profile && profile.powerHistory.length > 1
      ? profile.power - profile.powerHistory[0].power
      : 0;

  // link compartilhado (?q=nick) e buscas recentes
  useEffect(() => {
    setRecent(readRecent());
    setFavs(readFavs());
    const q = new URLSearchParams(window.location.search).get("q");
    if (q && q.trim().length >= 2) void run(undefined, q.trim());
    else inputRef.current?.focus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const results = matches ? [...matches.active, ...matches.old].sort((a, b) => (a.mode === b.mode ? b.power - a.power : a.mode === "active" ? -1 : 1)) : [];
  const rankDelta = profile && profile.rank && profile.prevRank ? profile.prevRank - profile.rank : 0;

  const isFav = !!profile && favs.some((f) => f.name.toLowerCase() === profile.name.toLowerCase());
  function toggleFav() {
    if (!profile) return;
    const next = isFav
      ? favs.filter((f) => f.name.toLowerCase() !== profile.name.toLowerCase())
      : [{ name: profile.name, power: profile.power, className: profile.className, icon: profile.classIcon, at: Date.now() }, ...favs].slice(0, 20);
    setFavs(next);
    try { localStorage.setItem(FAV_KEY, JSON.stringify(next)); } catch { /* */ }
    toast.success(isFav ? "Removido dos favoritos" : "Salvo nos favoritos");
  }
  // estatísticas do poder no período
  const stats = (() => {
    const h = profile?.powerHistory ?? [];
    if (h.length < 2) return null;
    const days = Math.max(1, (h[h.length - 1].at - h[0].at) / 86_400_000);
    let best = 0, bestAt = 0;
    for (let i = 1; i < h.length; i++) { const d = h[i].power - h[i - 1].power; if (d > best) { best = d; bestAt = h[i].at; } }
    const total = h[h.length - 1].power - h[0].power;
    return { perDay: total / days, total, best, bestAt, days: Math.round(days) };
  })();

  function copyNick() {
    if (!profile) return;
    void navigator.clipboard?.writeText(profile.name).then(() => toast.success("Nick copiado"));
  }
  function shareLink() {
    if (!profile) return;
    const url = `${window.location.origin}/nick?q=${encodeURIComponent(profile.name)}`;
    void navigator.clipboard?.writeText(url).then(() => toast.success("Link do perfil copiado"));
  }

  return (
    <main className="mx-auto max-w-4xl px-4 py-6">
      {/* ---------- busca ---------- */}
      <section className="command-panel nick-hero relative mb-5 overflow-hidden p-5 sm:p-6">
        <div className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-primary/20 blur-3xl" />
        <p className="mb-1 text-[11px] font-semibold uppercase tracking-[0.2em] text-primary">Ferramenta Mir4</p>
        <h1 className="font-display text-2xl gold-text sm:text-3xl">Buscar Nick</h1>
        <p className="mb-4 mt-1 max-w-2xl text-xs text-muted-foreground sm:text-sm">
          Digite parte do nick. Achamos nicks atuais e também nicks antigos de quem renomeou, com poder, rank, servidor, clã,
          transferências e trocas de clã.
        </p>
        <form onSubmit={(e) => run(e)} className="flex flex-col gap-2 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              ref={inputRef}
              value={nick}
              onChange={(e) => setNick(e.target.value)}
              placeholder="Ex: PATRON"
              autoComplete="off"
              spellCheck={false}
              className="w-full rounded-xl border border-border bg-background/60 py-3 pl-10 pr-10 text-sm outline-none transition focus:border-primary/70 focus:ring-4 focus:ring-primary/15"
            />
            {nick && (
              <button type="button" onClick={() => { setNick(""); inputRef.current?.focus(); }} className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-muted-foreground hover:bg-white/10 hover:text-foreground" aria-label="Limpar">
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
          <button type="submit" disabled={loading} className="btn btn-primary justify-center rounded-xl px-6 py-3">
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
            Buscar
          </button>
        </form>
        {recent.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            <span className="mr-1 inline-flex items-center gap-1 text-[11px] text-muted-foreground"><Clock3 className="h-3 w-3" /> Recentes:</span>
            {recent.map((r) => (
              <button key={r} type="button" onClick={() => run(undefined, r)} className="rounded-full border border-border/70 bg-secondary/40 px-2.5 py-1 text-[11px] font-medium text-foreground/90 transition hover:border-primary/60 hover:bg-primary/10">
                {r}
              </button>
            ))}
            <button type="button" onClick={() => { setRecent([]); try { localStorage.removeItem(RECENT_KEY); } catch { /* */ } }} className="ml-1 text-[11px] text-muted-foreground underline-offset-2 hover:underline">limpar</button>
          </div>
        )}
      </section>

      {favs.length > 0 && (
        <section className="mb-5">
          <p className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground"><Star className="h-3.5 w-3.5 text-amber-300" /> Favoritos</p>
          <div className="flex gap-2 overflow-x-auto pb-1">
            {favs.map((f) => (
              <button key={f.name} type="button" onClick={() => run(undefined, f.name)} className={`command-panel flex min-w-[170px] shrink-0 items-center gap-2.5 p-2.5 text-left transition hover:-translate-y-0.5 hover:border-primary/60 ${profile?.name === f.name ? "border-primary/60" : ""}`}>
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-border/60 bg-black/30">
                  {f.icon ? <img src={f.icon} alt="" referrerPolicy="no-referrer" className="h-7 w-7" /> : <Swords className="h-4 w-4 text-primary" />}
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-xs font-semibold">{f.name}</span>
                  <span className="text-[11px] text-muted-foreground">{fmtShort(f.power)} · {f.className}</span>
                </span>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* ---------- carregando ---------- */}
      {loading && (
        <section className="command-panel mb-5 grid gap-2 p-5 sm:grid-cols-2">
          {Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-14 animate-pulse rounded-xl bg-secondary/40" />)}
        </section>
      )}

      {/* ---------- resultados ---------- */}
      {!loading && results.length > 0 && (
        <section className="command-panel mb-5 p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold">Resultados</h2>
            <span className="text-[11px] text-muted-foreground">{matches!.active.length} atuais · {matches!.old.length} nicks antigos</span>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            {results.map((c) => {
              const sel = profile?.name === c.name;
              return (
                <button
                  key={`${c.mode}-${c.name}`}
                  onClick={() => openProfile(c.name)}
                  className={`group flex items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition hover:-translate-y-0.5 hover:border-primary/60 hover:bg-primary/5 ${
                    sel ? "border-primary/70 bg-primary/10" : c.mode === "old" ? "border-border/50 opacity-80" : "border-border"
                  }`}
                >
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg border border-border/60 bg-black/30">
                    {c.classIcon ? <img src={c.classIcon} alt={c.className} referrerPolicy="no-referrer" className="h-8 w-8" /> : <Swords className="h-5 w-5 text-primary" />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">{c.name}</span>
                    <span className="text-[11px] text-muted-foreground">{c.className}</span>
                  </span>
                  <span className="text-right">
                    <span className="block text-sm font-bold tabular-nums text-foreground">{fmtShort(c.power)}</span>
                    {c.mode === "old" ? (
                      <span className="inline-flex items-center gap-1 text-[10px] uppercase text-muted-foreground"><Tag className="h-3 w-3" /> nick antigo</span>
                    ) : (
                      <span className="text-[10px] uppercase text-muted-foreground">poder</span>
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {profileLoading && (
        <section className="command-panel mb-5 space-y-3 p-5">
          <div className="flex items-center gap-4">
            <div className="h-16 w-16 animate-pulse rounded-xl bg-secondary/50" />
            <div className="flex-1 space-y-2"><div className="h-5 w-40 animate-pulse rounded bg-secondary/50" /><div className="h-3 w-64 animate-pulse rounded bg-secondary/40" /></div>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-16 animate-pulse rounded-xl bg-secondary/40" />)}</div>
          <p className="flex items-center justify-center gap-2 text-xs text-muted-foreground"><Loader2 className="h-3.5 w-3.5 animate-spin" /> Carregando histórico...</p>
        </section>
      )}

      {profile && (
        <>
          {/* ---------- cartão do personagem ---------- */}
          <article className="command-panel relative overflow-hidden border-primary/25 p-0">
            <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(124,92,255,.22),transparent_60%)]" />
            <div className="relative flex flex-wrap items-center gap-4 p-5">
              <span className="grid h-20 w-20 shrink-0 place-items-center rounded-2xl border border-primary/40 bg-black/40 shadow-[0_0_30px_rgba(124,92,255,.25)]">
                {profile.classIcon ? (
                  <img src={profile.classIcon} alt={profile.className} referrerPolicy="no-referrer" className="h-16 w-16 object-contain" />
                ) : (
                  <Swords className="h-8 w-8 text-primary" />
                )}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="truncate font-display text-2xl">{profile.name}</h2>
                  <span className="rounded-md border border-primary/40 bg-primary/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-primary">{profile.className}</span>
                </div>
                {profile.knownNames.length > 1 && (
                  <p className="mt-1 flex flex-wrap items-center gap-1 text-[11px] text-muted-foreground">
                    <Tag className="h-3 w-3" /> também conhecido como {profile.knownNames.filter((n) => n !== profile.name).join(", ")}
                  </p>
                )}
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <button onClick={copyNick} className="inline-flex items-center gap-1 rounded-lg border border-border/70 bg-secondary/40 px-2.5 py-1 text-[11px] font-medium hover:border-primary/60"><Copy className="h-3 w-3" /> Copiar nick</button>
                  <button onClick={shareLink} className="inline-flex items-center gap-1 rounded-lg border border-border/70 bg-secondary/40 px-2.5 py-1 text-[11px] font-medium hover:border-primary/60"><Share2 className="h-3 w-3" /> Compartilhar</button>
                  <button onClick={toggleFav} className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-medium hover:border-amber-300/70 ${isFav ? "border-amber-300/60 bg-amber-300/10 text-amber-200" : "border-border/70 bg-secondary/40"}`}><Star className={`h-3 w-3 ${isFav ? "fill-current" : ""}`} /> {isFav ? "Favorito" : "Favoritar"}</button>
                  {cmp?.name !== profile.name && (
                    <button onClick={() => { setCmp(profile); toast.success("Agora abra outro personagem para comparar"); }} className="inline-flex items-center gap-1 rounded-lg border border-border/70 bg-secondary/40 px-2.5 py-1 text-[11px] font-medium hover:border-primary/60"><GitCompare className="h-3 w-3" /> Comparar</button>
                  )}
                </div>
              </div>
            </div>
            <div className="relative grid grid-cols-2 gap-px border-t border-border/60 bg-border/40 sm:grid-cols-4">
              <div className="bg-card/90 p-3.5">
                <p className="flex items-center gap-1 text-[10px] uppercase tracking-widest text-muted-foreground"><Sparkles className="h-3 w-3" /> Poder</p>
                <p className="mt-0.5 font-display text-xl gold-text">{fmt(profile.power)}</p>
                {powerDelta !== 0 && (
                  <p className={`inline-flex items-center gap-1 text-[11px] ${powerDelta > 0 ? "text-emerald-400" : "text-red-400"}`}>
                    {powerDelta > 0 ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
                    {powerDelta > 0 ? "+" : ""}{fmtShort(powerDelta)}
                  </p>
                )}
              </div>
              <div className="bg-card/90 p-3.5">
                <p className="flex items-center gap-1 text-[10px] uppercase tracking-widest text-muted-foreground"><Trophy className="h-3 w-3" /> Rank</p>
                <p className="mt-0.5 text-xl font-bold tabular-nums">{profile.rank ? `#${fmt(profile.rank)}` : "—"}</p>
                {rankDelta !== 0 && (
                  <p className={`inline-flex items-center gap-1 text-[11px] ${rankDelta > 0 ? "text-emerald-400" : "text-red-400"}`}>
                    {rankDelta > 0 ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />}
                    {Math.abs(rankDelta)} posições
                  </p>
                )}
              </div>
              <div className="bg-card/90 p-3.5">
                <p className="flex items-center gap-1 text-[10px] uppercase tracking-widest text-muted-foreground"><Server className="h-3 w-3" /> Servidor</p>
                <p className="mt-0.5 truncate text-base font-bold">{profile.server ?? "—"}</p>
                {profile.region && <p className="text-[11px] text-muted-foreground">{profile.region}</p>}
              </div>
              <div className="bg-card/90 p-3.5">
                <p className="flex items-center gap-1 text-[10px] uppercase tracking-widest text-muted-foreground"><Users2 className="h-3 w-3" /> Clã</p>
                <p className="mt-0.5 truncate text-base font-bold">{profile.clan ?? "Sem clã"}</p>
                <p className="text-[11px] text-muted-foreground">{clanHistory.length > 1 ? `${clanHistory.length} clãs no histórico` : "\u00a0"}</p>
              </div>
            </div>
            <a
              href={`https://forum.mir4global.com/rank?ranktype=1&searchname=${encodeURIComponent(profile.name)}`}
              target="_blank"
              rel="noreferrer"
              className="relative flex items-center justify-center gap-2 border-t border-border/60 bg-black/30 px-4 py-2.5 text-xs font-semibold text-primary transition hover:bg-primary/10"
            >
              Ver no ranking oficial <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </article>

          {cmp && cmp.name !== profile.name && (
            <section className="command-panel mt-5 p-5">
              <h2 className="mb-3 flex items-center gap-2 font-semibold">
                <GitCompare className="h-4 w-4 text-primary" /> Comparação
                <button onClick={() => setCmp(null)} className="ml-auto inline-flex items-center gap-1 text-[11px] font-normal text-muted-foreground hover:text-foreground"><X className="h-3 w-3" /> tirar</button>
              </h2>
              <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-x-3 gap-y-2 text-xs">
                <p className="truncate text-right font-display text-base">{cmp.name}</p><span className="text-[10px] uppercase text-muted-foreground">vs</span><p className="truncate font-display text-base">{profile.name}</p>
                {([
                  ["Poder", cmp.power, profile.power, true],
                  ["Rank", cmp.rank ?? 0, profile.rank ?? 0, false],
                ] as const).map(([label, a, b, higher]) => {
                  const aWin = higher ? a > b : a > 0 && (b === 0 || a < b);
                  const bWin = higher ? b > a : b > 0 && (a === 0 || b < a);
                  const max = Math.max(a, b) || 1;
                  return (
                    <div key={label} className="contents">
                      <div className="flex items-center justify-end gap-2">
                        <span className={`font-bold tabular-nums ${aWin ? "text-emerald-400" : ""}`}>{label === "Rank" ? (a ? `#${fmt(a)}` : "—") : fmt(a)}</span>
                        {label === "Poder" && <span className="h-2 rounded-full bg-primary/70" style={{ width: `${(a / max) * 90}px` }} />}
                      </div>
                      <span className="text-center text-[10px] uppercase text-muted-foreground">{label}</span>
                      <div className="flex items-center gap-2">
                        {label === "Poder" && <span className="h-2 rounded-full bg-primary/70" style={{ width: `${(b / max) * 90}px` }} />}
                        <span className={`font-bold tabular-nums ${bWin ? "text-emerald-400" : ""}`}>{label === "Rank" ? (b ? `#${fmt(b)}` : "—") : fmt(b)}</span>
                      </div>
                    </div>
                  );
                })}
                {([["Classe", cmp.className, profile.className], ["Servidor", cmp.server ?? "—", profile.server ?? "—"], ["Clã", cmp.clan ?? "Sem clã", profile.clan ?? "Sem clã"]] as const).map(([l, a, b]) => (
                  <div key={l} className="contents">
                    <p className="truncate text-right font-medium">{a}</p><span className="text-center text-[10px] uppercase text-muted-foreground">{l}</span><p className="truncate font-medium">{b}</p>
                  </div>
                ))}
              </div>
              <p className="mt-3 text-center text-[11px] text-muted-foreground">
                Diferença de poder: <b className="text-foreground">{fmt(Math.abs(cmp.power - profile.power))}</b> ({profile.power >= cmp.power ? profile.name : cmp.name} na frente)
              </p>
            </section>
          )}

          {(ctxLoading || (ctx && (ctx.top.length > 0 || ctx.around.length > 0))) && (
            <section className="command-panel mt-5 p-5">
              <h2 className="mb-1 flex items-center gap-2 font-semibold"><Medal className="h-4 w-4 text-primary" /> No ranking do {profile.server}</h2>
              <p className="mb-3 text-xs text-muted-foreground">Clique num nome para abrir o perfil.</p>
              {ctxLoading ? (
                <div className="grid gap-2 sm:grid-cols-2">{Array.from({ length: 2 }).map((_, i) => <div key={i} className="h-40 animate-pulse rounded-xl bg-secondary/40" />)}</div>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">Top 5 do servidor</p>
                    <div className="space-y-0.5">{ctx!.top.map((r) => <RankLine key={r.name} r={r} me={r.name === profile.name} onOpen={openProfile} />)}</div>
                  </div>
                  {ctx!.around.length > 0 && (
                    <div>
                      <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">Perto da posição dele</p>
                      <div className="space-y-0.5">{ctx!.around.map((r) => <RankLine key={r.name} r={r} me={r.name === profile.name} onOpen={openProfile} />)}</div>
                    </div>
                  )}
                </div>
              )}
              {ctx && ctx.clan.length > 0 && (
                <div className="mt-4 border-t border-border/50 pt-4">
                  <p className="mb-1.5 flex flex-wrap items-center gap-2 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
                    <Users2 className="h-3.5 w-3.5 text-primary" /> {profile.clan} no top 300
                    <span className="normal-case tracking-normal">· {ctx.clan.length} membro(s) · {fmtShort(ctx.clan.reduce((a, r) => a + r.power, 0))} de poder somado</span>
                  </p>
                  <div className="grid gap-x-4 sm:grid-cols-2">{ctx.clan.slice(0, 20).map((r) => <RankLine key={r.name} r={r} me={r.name === profile.name} onOpen={openProfile} />)}</div>
                </div>
              )}
            </section>
          )}

          {profile.powerHistory.length > 1 && (
            <section className="command-panel mt-5 p-5">
              <h2 className="mb-3 flex items-center gap-2 font-semibold">
                <TrendingUp className="h-4 w-4 text-primary" /> Evolução de poder
                <span className="ml-auto text-[11px] font-normal text-muted-foreground">passe o mouse nos pontos</span>
              </h2>
              {stats && (
                <div className="mb-3 grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-lg border border-border/60 bg-secondary/30 p-2"><p className="text-[10px] uppercase text-muted-foreground">No período ({stats.days}d)</p><p className={`font-bold tabular-nums ${stats.total >= 0 ? "text-emerald-400" : "text-red-400"}`}>{stats.total >= 0 ? "+" : ""}{fmtShort(stats.total)}</p></div>
                  <div className="rounded-lg border border-border/60 bg-secondary/30 p-2"><p className="text-[10px] uppercase text-muted-foreground">Média por dia</p><p className="font-bold tabular-nums">{stats.perDay >= 0 ? "+" : ""}{fmtShort(Math.round(stats.perDay))}</p></div>
                  <div className="rounded-lg border border-border/60 bg-secondary/30 p-2"><p className="text-[10px] uppercase text-muted-foreground">Maior subida</p><p className="font-bold tabular-nums text-primary">{stats.best > 0 ? `+${fmtShort(stats.best)}` : "—"}</p>{stats.best > 0 && <p className="text-[10px] text-muted-foreground">{fmtDay(stats.bestAt)}</p>}</div>
                </div>
              )}
              <PowerChart points={profile.powerHistory} />
            </section>
          )}

          <section className="command-panel mt-5 p-5">
            <h2 className="mb-1 flex items-center gap-2 font-semibold"><Tag className="h-4 w-4 text-primary" /> Dossiê da conta</h2>
            <p className="mb-4 text-xs text-muted-foreground">
              {allNicks.length} nick(s) · {clanPeriods.length} clã(s) · {serverHistory.length} servidor(es) já usados por esta conta
            </p>
            <div className="grid gap-5 lg:grid-cols-2">
              <div>
                <p className="mb-2 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">Nicks antigos</p>
                {alias === null && <div className="h-16 animate-pulse rounded-lg bg-secondary/40" />}
                <ol className="space-y-1.5">
                  {allNicks.map((n) => (
                    <li key={n.name}>
                      <button type="button" disabled={n.current} onClick={() => openProfile(n.name)} className={`flex w-full items-center gap-2 rounded-lg border px-3 py-2 text-left text-xs transition ${n.current ? "border-primary/50 bg-primary/10" : "border-border/60 bg-secondary/30 hover:border-primary/50"}`}>
                        <Tag className={`h-3.5 w-3.5 shrink-0 ${n.current ? "text-primary" : "text-muted-foreground"}`} />
                        <span className="min-w-0 flex-1 truncate font-semibold">{n.name}</span>
                        {n.current ? (
                          <span className="rounded bg-primary/20 px-1.5 py-0.5 text-[9px] font-bold uppercase text-primary">atual</span>
                        ) : (
                          <span className="text-[10px] text-muted-foreground">
                            {n.at ? `trocou ~${fmtDay(new Date(n.at).getTime())}` : n.source}
                            {n.conf ? ` · ${Math.round(n.conf * 100)}%` : ""}
                          </span>
                        )}
                      </button>
                    </li>
                  ))}
                </ol>
                {allNicks.length <= 1 && alias !== null && (
                  <p className="mt-2 text-[11px] text-muted-foreground">Nenhum nick antigo encontrado ainda. A base deste site lê o ranking do servidor sozinha quando alguém busca um perfil, então trocas futuras de nick serão detectadas.</p>
                )}
              </div>
              <div>
                <p className="mb-2 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">Todos os clãs</p>
                <ol className="space-y-1.5">
                  {clanPeriods.length === 0 && <li className="text-xs text-muted-foreground">Nenhum clã registrado.</li>}
                  {clanPeriods.map((c, i) => (
                    <li key={`${c.name}-${i}`} className={`rounded-lg border px-3 py-2 text-xs ${c.current ? "border-primary/50 bg-primary/10" : "border-border/60 bg-secondary/30"}`}>
                      <div className="flex items-center gap-2">
                        <Users2 className={`h-3.5 w-3.5 shrink-0 ${c.current ? "text-primary" : "text-muted-foreground"}`} />
                        <span className="min-w-0 flex-1 truncate font-semibold">{c.name}</span>
                        {c.current && <span className="rounded bg-primary/20 px-1.5 py-0.5 text-[9px] font-bold uppercase text-primary">atual</span>}
                        {dur(c.from, c.to) && <span className="text-[10px] font-semibold text-foreground/80">{dur(c.from, c.to)}</span>}
                      </div>
                      {(c.from || c.to) && (
                        <p className="mt-0.5 pl-5 text-[10px] text-muted-foreground">
                          {c.from ? `entrou ${fmtDay(c.from)}` : "entrada desconhecida"} · {c.current ? "até hoje" : c.to ? `saiu ${fmtDay(c.to)}` : "saída desconhecida"}
                        </p>
                      )}
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          </section>

          <Mir4LocalHistory nick={profile.name} />

          {serverHistory.length > 0 && (
            <section className="command-panel mt-5 p-5">
              <div className="grid gap-5">
                <div className="hidden">
                  <h2 className="mb-1 flex items-center gap-2 font-semibold"><Users2 className="h-4 w-4 text-primary" /> Clãs por onde passou</h2>
                  <p className="mb-3 text-xs text-muted-foreground">{clanHistory.length} clã(s) no histórico deste nick.</p>
                  <div className="flex flex-wrap gap-1.5">
                    {clanHistory.length === 0 && <span className="text-xs text-muted-foreground">Nenhum clã registrado.</span>}
                    {clanHistory.map((c) => (
                      <span key={c.name} className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold ${c.current ? "border-primary/50 bg-primary/10 text-primary" : "border-border bg-secondary/40 text-muted-foreground"}`}>
                        <Users2 className="h-3 w-3" /> {c.name}
                        {c.current && <span className="text-[9px] uppercase">atual</span>}
                      </span>
                    ))}
                  </div>
                </div>
                <div>
                  <h2 className="mb-1 flex items-center gap-2 font-semibold"><Server className="h-4 w-4 text-primary" /> Servidores</h2>
                  <p className="mb-3 text-xs text-muted-foreground">{serverHistory.length} servidor(es).</p>
                  <div className="flex flex-wrap gap-1.5">
                    {serverHistory.map((sv) => (
                      <span key={sv} className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold ${sv === profile.server ? "border-primary/50 bg-primary/10 text-primary" : "border-border bg-secondary/40 text-muted-foreground"}`}>
                        <Server className="h-3 w-3" /> {sv}
                        {sv === profile.server && <span className="text-[9px] uppercase">atual</span>}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
              {!profile.fullHistoryAvailable && (
                <p className="mt-4 rounded-lg border border-border bg-secondary/30 px-3 py-2 text-[11px] text-muted-foreground">
                  A API pública do Mirkit limita a ligação entre nicks antigos. Mostramos todas as mudanças públicas e os clãs juntados pelas buscas deste site.
                </p>
              )}
            </section>
          )}

          {/* ---------- linha do tempo ---------- */}
          <section className="command-panel mt-5 p-5">
            <h2 className="mb-1 flex items-center gap-2 font-semibold"><History className="h-4 w-4 text-primary" /> Linha do tempo</h2>
            <p className="mb-4 text-xs text-muted-foreground">
              {serverChanges.length} transferência(s) de servidor · {clanChanges.length} troca(s) de clã
            </p>
            {profile.logs.length === 0 ? (
              <p className="text-xs text-muted-foreground">Nenhuma mudança registrada para este personagem.</p>
            ) : (
              <ol className="relative ml-2 space-y-3 border-l border-primary/30 pl-5">
                {[...profile.logs].reverse().map((l) => {
                  const sv = l.serverFrom !== l.serverTo;
                  const cl = l.clanFrom !== l.clanTo;
                  return (
                    <li key={`${l.at}-${l.serverTo}-${l.clanTo}`} className="relative">
                      <span className={`absolute -left-[27px] top-1 grid h-3.5 w-3.5 place-items-center rounded-full border-2 border-card ${sv ? "bg-amber-400" : "bg-primary"}`} />
                      <p className="text-[11px] text-muted-foreground">{fmtDate(l.at)}</p>
                      <div className="mt-1 space-y-1 rounded-lg border border-border/60 bg-secondary/30 px-3 py-2 text-xs">
                        {sv && (
                          <p className="flex flex-wrap items-center gap-1 font-medium">
                            <Server className="h-3 w-3 text-amber-400" /> Mudou de servidor: {l.serverFrom ?? "?"} <ArrowRight className="h-3 w-3" /> <b>{l.serverTo ?? "?"}</b>
                          </p>
                        )}
                        {cl && (
                          <p className="flex flex-wrap items-center gap-1 font-medium">
                            <Users2 className="h-3 w-3 text-primary" /> {l.clanTo ? (l.clanFrom ? "Trocou de clã:" : "Entrou no clã:") : "Saiu do clã:"} {l.clanFrom || "sem clã"} <ArrowRight className="h-3 w-3" /> <b>{l.clanTo || "sem clã"}</b>
                          </p>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
          </section>
        </>
      )}

      {matches && matches.active.length === 0 && matches.old.length === 0 && !loading && (
        <section className="command-panel p-8 text-center">
          <Search className="mx-auto mb-2 h-8 w-8 text-muted-foreground/50" />
          <p className="text-sm font-semibold">Nenhum personagem encontrado</p>
          <p className="mt-1 text-xs text-muted-foreground">Tente só um pedaço do nick (ex.: 3 ou 4 letras) ou confira a grafia.</p>
        </section>
      )}

      {!matches && !profile && !loading && !profileLoading && (
        <section className="grid gap-3 sm:grid-cols-3">
          {[
            { i: <Tag className="h-4 w-4" />, t: "Nicks antigos", d: "Acha quem trocou de nome e liga ao nick atual." },
            { i: <History className="h-4 w-4" />, t: "Histórico", d: "Transferências de servidor e trocas de clã com data." },
            { i: <TrendingUp className="h-4 w-4" />, t: "Poder", d: "Evolução do poder de combate e posição no rank." },
          ].map((x) => (
            <div key={x.t} className="command-panel p-4">
              <p className="flex items-center gap-2 text-sm font-semibold text-foreground"><span className="text-primary">{x.i}</span> {x.t}</p>
              <p className="mt-1 text-xs text-muted-foreground">{x.d}</p>
            </div>
          ))}
        </section>
      )}
    </main>
  );
}
