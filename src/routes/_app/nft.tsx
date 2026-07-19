import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { Loader2, Search, RefreshCw, ExternalLink, Sword, Shield, Heart, Zap, Sparkles, Filter, X } from "lucide-react";

export const Route = createFileRoute("/_app/nft")({
  head: () => ({
    meta: [
      { title: "NFT Mir4 — Boss Tracker" },
      { name: "description", content: "Explore personagens NFT Mir4 à venda em tempo real." },
    ],
  }),
  component: NftPage,
});

type NftStat = { statName: string; statValue: number };
type NftItem = {
  seq: number;
  transportID: number;
  nftID: string;
  sealedDT: number;
  characterName: string;
  class: number;
  lv: number;
  powerScore: number;
  price: number;
  MirageScore: number;
  MiraX: number;
  stat: NftStat[];
};

const CLASSES: Record<number, { name: string; color: string }> = {
  1: { name: "Warrior", color: "text-red-400" },
  2: { name: "Sorcerer", color: "text-blue-400" },
  3: { name: "Taoist", color: "text-emerald-400" },
  4: { name: "Arbalist", color: "text-amber-400" },
  5: { name: "Lancer", color: "text-purple-400" },
  6: { name: "Darkist", color: "text-pink-400" },
};

const SORTS = [
  { key: "latest", label: "Mais recentes" },
  { key: "oldest", label: "Mais antigos" },
  { key: "expensive", label: "Preço maior" },
  { key: "cheapest", label: "Preço menor" },
  { key: "highPower", label: "Poder maior" },
  { key: "lowPower", label: "Poder menor" },
  { key: "highLevel", label: "Level maior" },
  { key: "lowLevel", label: "Level menor" },
];

function fmt(n: number) {
  return new Intl.NumberFormat("en-US").format(n);
}

function NftPage() {
  const [items, setItems] = useState<NftItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(1);
  const [more, setMore] = useState(0);
  const [total, setTotal] = useState(0);
  const [classFilter, setClassFilter] = useState(0);
  const [sort, setSort] = useState("latest");
  const [priceMin, setPriceMin] = useState("");
  const [priceMax, setPriceMax] = useState("");
  const [powerMin, setPowerMin] = useState("");
  const [powerMax, setPowerMax] = useState("");
  const [levMin, setLevMin] = useState("");
  const [levMax, setLevMax] = useState("");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<NftItem | null>(null);

  async function load(p = 1, append = false) {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        listType: "sale",
        class: String(classFilter),
        levMin: levMin || "0",
        levMax: levMax || "0",
        powerMin: powerMin || "0",
        powerMax: powerMax || "0",
        priceMin: priceMin || "0",
        priceMax: priceMax || "0",
        sort,
        page: String(p),
        languageCode: "en",
      });
      const res = await fetch(`https://webapi.mir4global.com/nft/lists?${params}`);
      const json = await res.json();
      const list = (json?.data?.lists ?? []) as NftItem[];
      setMore(json?.data?.more ?? 0);
      setTotal(json?.data?.totalCount ?? 0);
      setItems((prev) => (append ? [...prev, ...list] : list));
      setPage(p);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load(1, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [classFilter, sort]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter((i) => i.characterName.toLowerCase().includes(q));
  }, [items, query]);

  return (
    <main className="mx-auto max-w-7xl px-4 py-6">
      <div className="panel p-4 mb-5">
        <div className="flex items-center justify-between gap-3 mb-3 flex-wrap">
          <div>
            <h1 className="font-display text-xl gold-text">Mir4 NFT Collection</h1>
            <p className="text-xs text-muted-foreground">
              {total > 0 ? `${fmt(total)} personagens à venda` : "Carregando..."}
            </p>
          </div>
          <button
            onClick={() => load(1, false)}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-md border border-border bg-secondary/60 px-3 py-1.5 text-xs font-semibold hover:border-primary/60 transition disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            Atualizar
          </button>
        </div>

        <div className="grid gap-2 md:grid-cols-6">
          <div className="relative md:col-span-2">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar por nome do personagem..."
              className="w-full rounded-md border border-border bg-input pl-9 pr-3 py-2 text-sm outline-none focus:border-primary"
            />
          </div>
          <select
            value={classFilter}
            onChange={(e) => setClassFilter(Number(e.target.value))}
            className="rounded-md border border-border bg-input px-3 py-2 text-sm outline-none focus:border-primary"
          >
            <option value={0}>Todas as classes</option>
            {Object.entries(CLASSES).map(([k, v]) => (
              <option key={k} value={k}>
                {v.name}
              </option>
            ))}
          </select>
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            className="rounded-md border border-border bg-input px-3 py-2 text-sm outline-none focus:border-primary"
          >
            {SORTS.map((s) => (
              <option key={s.key} value={s.key}>
                {s.label}
              </option>
            ))}
          </select>
          <div className="flex gap-1">
            <input
              value={levMin}
              onChange={(e) => setLevMin(e.target.value)}
              placeholder="Lv min"
              className="w-full rounded-md border border-border bg-input px-2 py-2 text-xs outline-none focus:border-primary"
            />
            <input
              value={levMax}
              onChange={(e) => setLevMax(e.target.value)}
              placeholder="max"
              className="w-full rounded-md border border-border bg-input px-2 py-2 text-xs outline-none focus:border-primary"
            />
          </div>
          <div className="flex gap-1">
            <input
              value={priceMin}
              onChange={(e) => setPriceMin(e.target.value)}
              placeholder="US$ min"
              className="w-full rounded-md border border-border bg-input px-2 py-2 text-xs outline-none focus:border-primary"
            />
            <input
              value={priceMax}
              onChange={(e) => setPriceMax(e.target.value)}
              placeholder="max"
              className="w-full rounded-md border border-border bg-input px-2 py-2 text-xs outline-none focus:border-primary"
            />
          </div>
          <div className="flex gap-1 md:col-span-2">
            <input
              value={powerMin}
              onChange={(e) => setPowerMin(e.target.value)}
              placeholder="Poder min"
              className="w-full rounded-md border border-border bg-input px-2 py-2 text-xs outline-none focus:border-primary"
            />
            <input
              value={powerMax}
              onChange={(e) => setPowerMax(e.target.value)}
              placeholder="Poder max"
              className="w-full rounded-md border border-border bg-input px-2 py-2 text-xs outline-none focus:border-primary"
            />
          </div>
          <button
            onClick={() => load(1, false)}
            className="md:col-span-2 inline-flex items-center justify-center gap-2 rounded-md border border-primary/50 bg-primary/10 px-3 py-2 text-xs font-semibold text-primary hover:bg-primary/20 transition"
          >
            <Filter className="h-3.5 w-3.5" />
            Aplicar filtros
          </button>
        </div>
      </div>

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {filtered.map((it) => {
          const cls = CLASSES[it.class] ?? { name: `#${it.class}`, color: "text-muted-foreground" };
          const hp = it.stat.find((s) => s.statName === "HP")?.statValue ?? 0;
          return (
            <button
              key={it.seq}
              onClick={() => setSelected(it)}
              className="panel p-3 text-left hover:border-primary/60 transition flex flex-col gap-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className={`chip ${cls.color}`}>{cls.name}</span>
                <span className="text-xs text-muted-foreground">Lv {it.lv}</span>
              </div>
              <div className="font-display text-base gold-text truncate">{it.characterName}</div>
              <div className="grid grid-cols-2 gap-1 text-[11px]">
                <Stat icon={<Zap className="h-3 w-3" />} label="Poder" value={fmt(it.powerScore)} />
                <Stat icon={<Heart className="h-3 w-3" />} label="HP" value={fmt(hp)} />
              </div>
              <div className="mt-1 flex items-center justify-between border-t border-border/60 pt-2">
                <span className="text-xs text-muted-foreground">NFT #{it.nftID}</span>
                <span className="font-bold text-primary">${fmt(it.price)}</span>
              </div>
            </button>
          );
        })}
        {loading && items.length === 0 && (
          <div className="col-span-full grid place-items-center py-16">
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
          </div>
        )}
        {!loading && filtered.length === 0 && (
          <div className="col-span-full panel p-10 text-center text-muted-foreground">
            Nenhum personagem encontrado.
          </div>
        )}
      </section>

      {more === 1 && (
        <div className="mt-5 flex justify-center">
          <button
            onClick={() => load(page + 1, true)}
            disabled={loading}
            className="rounded-md border border-primary/50 bg-primary/10 px-6 py-2 text-sm font-semibold text-primary hover:bg-primary/20 transition disabled:opacity-50"
          >
            {loading ? "Carregando..." : "Carregar mais"}
          </button>
        </div>
      )}

      {selected && <DetailModal item={selected} onClose={() => setSelected(null)} />}
    </main>
  );
}

function Stat({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="flex items-center gap-1 rounded bg-secondary/50 px-1.5 py-1">
      <span className="text-muted-foreground">{icon}</span>
      <span className="text-muted-foreground">{label}</span>
      <span className="ml-auto font-semibold">{value}</span>
    </div>
  );
}

type Skill = { skillLevel: string; skillName: string };
type InvenItem = {
  itemUID: string;
  itemName: string;
  itemPath: string;
  grade: string;
  enhance: number;
  stack: number;
  tabCategory: number;
};
type Spirit = { petName: string; petOrigin: string; iconPath: string; grade: number; transcend: number };

const CLASS_GRADIENTS: Record<number, string> = {
  1: "from-red-900 via-red-700 to-orange-600",
  2: "from-blue-900 via-blue-700 to-cyan-500",
  3: "from-emerald-900 via-emerald-700 to-teal-500",
  4: "from-amber-900 via-amber-700 to-yellow-500",
  5: "from-purple-900 via-purple-700 to-fuchsia-500",
  6: "from-pink-900 via-pink-700 to-rose-500",
};
const GRADE_COLORS: Record<string, string> = {
  "1": "border-slate-500",
  "2": "border-emerald-500",
  "3": "border-blue-500",
  "4": "border-purple-500",
  "5": "border-amber-500",
  "6": "border-rose-500",
};

function DetailModal({ item, onClose }: { item: NftItem; onClose: () => void }) {
  const [tab, setTab] = useState<"stats" | "items" | "skills" | "spirits">("stats");
  const [skills, setSkills] = useState<Skill[] | null>(null);
  const [inven, setInven] = useState<InvenItem[] | null>(null);
  const [spirits, setSpirits] = useState<Spirit[] | null>(null);
  const [invenFilter, setInvenFilter] = useState<number | "all">("all");

  const cls = CLASSES[item.class] ?? { name: `#${item.class}`, color: "text-muted-foreground" };
  const gradient = CLASS_GRADIENTS[item.class] ?? "from-slate-800 to-slate-600";

  useEffect(() => {
    const base = `https://webapi.mir4global.com/nft/character`;
    const q = `transportID=${item.transportID}&class=${item.class}&languageCode=en`;
    fetch(`${base}/skills?${q}`).then((r) => r.json()).then((j) => setSkills(j?.data ?? []));
    fetch(`${base}/inven?${q}`).then((r) => r.json()).then((j) => setInven(j?.data ?? []));
    fetch(`${base}/spirit?${q}`)
      .then((r) => r.json())
      .then((j) => {
        const equip = j?.data?.equip ?? {};
        const list: Spirit[] = [];
        for (const g of Object.values(equip) as Record<string, Spirit>[]) {
          for (const s of Object.values(g)) list.push(s);
        }
        setSpirits(list);
      });
  }, [item]);

  const iconFor = (name: string) => {
    if (/ATK/i.test(name)) return <Sword className="h-3.5 w-3.5" />;
    if (/DEF/i.test(name)) return <Shield className="h-3.5 w-3.5" />;
    if (/HP|MP/i.test(name)) return <Heart className="h-3.5 w-3.5" />;
    return <Sparkles className="h-3.5 w-3.5" />;
  };

  const invenCategories = useMemo(() => {
    if (!inven) return [] as number[];
    return Array.from(new Set(inven.map((i) => i.tabCategory))).sort();
  }, [inven]);
  const invenFiltered = useMemo(() => {
    if (!inven) return [];
    if (invenFilter === "all") return inven;
    return inven.filter((i) => i.tabCategory === invenFilter);
  }, [inven, invenFilter]);
  const catName = (c: number) =>
    ({ 1: "Equipamento", 2: "Materiais", 3: "Consumíveis", 4: "Diversos", 5: "Especial" } as Record<number, string>)[c] ??
    `Cat ${c}`;

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-black/70 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="panel w-full max-w-3xl max-h-[90vh] overflow-y-auto p-0"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Portrait Header */}
        <div className={`relative bg-gradient-to-br ${gradient} p-5 pb-6`}>
          <button
            onClick={onClose}
            className="absolute right-3 top-3 grid place-items-center h-8 w-8 rounded-md bg-black/40 border border-white/20 text-white hover:bg-black/60 transition"
          >
            <X className="h-4 w-4" />
          </button>
          <div className="flex flex-col items-center text-center">
            <div className="relative mb-3">
              <div className="h-32 w-32 rotate-45 rounded-lg bg-black/40 border-2 border-white/30 shadow-xl grid place-items-center overflow-hidden">
                <div className="-rotate-45 font-display text-4xl text-white/90 drop-shadow-lg">
                  {cls.name[0]}
                </div>
              </div>
              <span className="absolute -bottom-2 left-1/2 -translate-x-1/2 chip !bg-black/60 !border-white/30 !text-white uppercase tracking-widest">
                {cls.name}
              </span>
            </div>
            <div className="text-white/80 text-sm mt-3">LV.{item.lv}</div>
            <div className="font-display text-3xl text-white drop-shadow">${fmt(item.price)}</div>
            <div className="text-white/90 font-semibold mt-1">{item.characterName}</div>
            <div className="text-[10px] text-white/60 mt-1">NFT #{item.nftID} · Seq {item.seq}</div>
          </div>
        </div>

        <div className="p-5">
          <div className="grid grid-cols-3 gap-2 mb-4">
            <Big label="Poder" value={fmt(item.powerScore)} accent />
            <Big label="Mirage" value={fmt(item.MirageScore)} />
            <Big label="MiraX" value={fmt(item.MiraX)} />
          </div>

          {/* Tabs */}
          <div className="flex gap-1 mb-3 border-b border-border">
            {(["stats", "items", "skills", "spirits"] as const).map((t) => (
              <button
                key={t}
                onClick={() => setTab(t)}
                className={`px-3 py-2 text-xs font-semibold uppercase tracking-widest transition border-b-2 -mb-px ${
                  tab === t
                    ? "border-primary text-primary"
                    : "border-transparent text-muted-foreground hover:text-foreground"
                }`}
              >
                {t === "stats" ? "Stats" : t === "items" ? "Itens" : t === "skills" ? "Skills" : "Espíritos"}
              </button>
            ))}
          </div>

          {tab === "stats" && (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
              {item.stat.map((s) => (
                <div
                  key={s.statName}
                  className="flex items-center gap-2 rounded-md bg-secondary/50 px-2 py-1.5 text-xs"
                >
                  <span className="text-primary">{iconFor(s.statName)}</span>
                  <span className="text-muted-foreground flex-1">{s.statName}</span>
                  <span className="font-semibold">{fmt(s.statValue)}</span>
                </div>
              ))}
            </div>
          )}

          {tab === "items" && (
            <div>
              {inven === null ? (
                <div className="grid place-items-center py-6">
                  <Loader2 className="h-4 w-4 animate-spin text-primary" />
                </div>
              ) : inven.length === 0 ? (
                <p className="text-xs text-muted-foreground italic">Sem itens no inventário.</p>
              ) : (
                <>
                  <div className="flex flex-wrap gap-1 mb-3">
                    <button
                      onClick={() => setInvenFilter("all")}
                      className={`chip cursor-pointer ${invenFilter === "all" ? "!text-primary !border-primary" : ""}`}
                    >
                      Todos ({inven.length})
                    </button>
                    {invenCategories.map((c) => (
                      <button
                        key={c}
                        onClick={() => setInvenFilter(c)}
                        className={`chip cursor-pointer ${invenFilter === c ? "!text-primary !border-primary" : ""}`}
                      >
                        {catName(c)} ({inven.filter((i) => i.tabCategory === c).length})
                      </button>
                    ))}
                  </div>
                  <div className="grid grid-cols-4 sm:grid-cols-6 gap-2 max-h-[400px] overflow-y-auto">
                    {invenFiltered.map((it) => (
                      <div
                        key={it.itemUID}
                        className={`relative aspect-square rounded-md border-2 ${
                          GRADE_COLORS[it.grade] ?? "border-border"
                        } bg-secondary/50 p-1 group`}
                        title={`${it.itemName}${it.enhance ? ` +${it.enhance}` : ""}`}
                      >
                        <img
                          src={it.itemPath}
                          alt={it.itemName}
                          loading="lazy"
                          className="w-full h-full object-contain"
                          referrerPolicy="no-referrer"
                        />
                        {it.enhance > 0 && (
                          <span className="absolute top-0 right-0.5 text-[10px] font-bold text-amber-400 drop-shadow">
                            +{it.enhance}
                          </span>
                        )}
                        {it.stack > 1 && (
                          <span className="absolute bottom-0 right-0.5 text-[10px] font-bold text-white drop-shadow">
                            {it.stack}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}

          {tab === "skills" && (
            <div>
              {skills === null ? (
                <div className="grid place-items-center py-6">
                  <Loader2 className="h-4 w-4 animate-spin text-primary" />
                </div>
              ) : skills.length === 0 ? (
                <p className="text-xs text-muted-foreground italic">Sem skills.</p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {skills.map((s) => (
                    <span
                      key={s.skillName}
                      className="rounded-md border border-border bg-secondary/50 px-2 py-1 text-xs"
                    >
                      {s.skillName}{" "}
                      <span className="text-primary font-semibold">Lv{s.skillLevel}</span>
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === "spirits" && (
            <div>
              {spirits === null ? (
                <div className="grid place-items-center py-6">
                  <Loader2 className="h-4 w-4 animate-spin text-primary" />
                </div>
              ) : spirits.length === 0 ? (
                <p className="text-xs text-muted-foreground italic">Sem espíritos equipados.</p>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {spirits.map((sp, i) => (
                    <div
                      key={i}
                      className={`flex items-center gap-2 rounded-md border-2 ${
                        GRADE_COLORS[String(sp.grade)] ?? "border-border"
                      } bg-secondary/50 p-2`}
                    >
                      <img
                        src={sp.iconPath}
                        alt={sp.petName}
                        loading="lazy"
                        className="h-10 w-10 object-contain"
                        referrerPolicy="no-referrer"
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold truncate">{sp.petName}</div>
                        <div className="text-[10px] text-muted-foreground truncate">
                          {sp.petOrigin}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          <a
            href={`https://xdraco.com/nft/trade/${item.seq}`}
            target="_blank"
            rel="noreferrer"
            className="mt-5 inline-flex items-center gap-2 rounded-md border border-primary/50 bg-primary/10 px-3 py-2 text-xs font-semibold text-primary hover:bg-primary/20 transition"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            Ver no XDRACO
          </a>
        </div>
      </div>
    </div>
  );
}


function Big({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className="rounded-md border border-border bg-secondary/50 p-3 text-center">
      <div className="text-[10px] uppercase tracking-widest text-muted-foreground">{label}</div>
      <div className={`font-display text-lg ${accent ? "text-primary" : "gold-text"}`}>{value}</div>
    </div>
  );
}
