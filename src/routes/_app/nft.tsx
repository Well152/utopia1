import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import {
  Loader2,
  Search,
  RefreshCw,
  ExternalLink,
  Sword,
  Shield,
  Heart,
  Zap,
  Sparkles,
  Filter,
  X,
  BookOpen,
  Dumbbell,
  Building2,
  Gem,
  Star,
} from "lucide-react";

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

const CLASSES: Record<number, { name: string; slug: string; color: string; accent: string }> = {
  1: { name: "Warrior", slug: "warrior", color: "text-red-400", accent: "from-red-900 via-red-700 to-orange-500" },
  2: { name: "Sorcerer", slug: "sorcerer", color: "text-blue-400", accent: "from-blue-900 via-blue-700 to-cyan-500" },
  3: { name: "Taoist", slug: "taoist", color: "text-emerald-400", accent: "from-emerald-900 via-emerald-700 to-teal-500" },
  4: { name: "Arbalist", slug: "arbalist", color: "text-amber-400", accent: "from-amber-900 via-amber-700 to-yellow-500" },
  5: { name: "Lancer", slug: "lancer", color: "text-purple-400", accent: "from-purple-900 via-purple-700 to-fuchsia-500" },
  6: { name: "Darkist", slug: "darkist", color: "text-pink-400", accent: "from-pink-900 via-pink-700 to-rose-500" },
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

const GRADE_TIERS: [number, number][] = [
  [500_000, 6],
  [300_000, 5],
  [150_000, 4],
  [80_000, 3],
  [30_000, 2],
];
function powerGrade(power: number): number {
  for (const [t, g] of GRADE_TIERS) if (power >= t) return g;
  return 1;
}
function cardUrl(cls: number, power: number) {
  const slug = CLASSES[cls]?.slug ?? "warrior";
  return `https://file.mir4global.com/xdraco/dist/img/common/card/${slug}-grade${powerGrade(power)}.webp`;
}

function fmt(n: number) {
  return new Intl.NumberFormat("en-US").format(n);
}

const STAT_KEYS = ["PHYS ATK", "PHYS DEF", "Spell ATK", "Spell DEF", "HP", "MP"] as const;
type StatKey = (typeof STAT_KEYS)[number];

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
  const [statMins, setStatMins] = useState<Record<StatKey, string>>({
    "PHYS ATK": "",
    "PHYS DEF": "",
    "Spell ATK": "",
    "Spell DEF": "",
    HP: "",
    MP: "",
  });
  const [showAdvanced, setShowAdvanced] = useState(false);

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
    return items.filter((i) => {
      if (q && !i.characterName.toLowerCase().includes(q)) return false;
      for (const k of STAT_KEYS) {
        const min = Number(statMins[k]);
        if (min > 0) {
          const v = i.stat.find((s) => s.statName === k)?.statValue ?? 0;
          if (v < min) return false;
        }
      }
      return true;
    });
  }, [items, query, statMins]);

  return (
    <main className="mx-auto max-w-7xl px-4 py-6">
      {/* Header */}
      <div className="panel p-4 mb-4 bg-gradient-to-br from-slate-950 to-slate-900 border-primary/20">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div>
            <h1 className="font-display text-2xl gold-text">Mir4 NFT Collection</h1>
            <p className="text-xs text-muted-foreground">
              {total > 0 ? `${fmt(total)} personagens à venda` : "Carregando..."}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowAdvanced((v) => !v)}
              className="inline-flex items-center gap-2 rounded-md border border-border bg-secondary/60 px-3 py-1.5 text-xs font-semibold hover:border-primary/60 transition"
            >
              <Filter className="h-3.5 w-3.5" />
              {showAdvanced ? "Ocultar filtros" : "Filtros avançados"}
            </button>
            <button
              onClick={() => load(1, false)}
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-md border border-primary/50 bg-primary/10 px-3 py-1.5 text-xs font-semibold text-primary hover:bg-primary/20 transition disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
              Atualizar
            </button>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="grid gap-4 lg:grid-cols-2 mb-5">
        {/* Basic */}
        <div className="panel p-4">
          <div className="text-xs font-bold uppercase tracking-widest text-primary mb-3">
            Filtros Normais
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            <div className="relative sm:col-span-2">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buscar por nome do personagem..."
                className="w-full rounded-md border border-border bg-input pl-9 pr-3 py-2 text-sm outline-none focus:border-primary"
              />
            </div>
            <Field label="Classe">
              <select
                value={classFilter}
                onChange={(e) => setClassFilter(Number(e.target.value))}
                className="w-full rounded-md border border-border bg-input px-3 py-2 text-sm outline-none focus:border-primary"
              >
                <option value={0}>Todas as classes</option>
                {Object.entries(CLASSES).map(([k, v]) => (
                  <option key={k} value={k}>{v.name}</option>
                ))}
              </select>
            </Field>
            <Field label="Ordenar por">
              <select
                value={sort}
                onChange={(e) => setSort(e.target.value)}
                className="w-full rounded-md border border-border bg-input px-3 py-2 text-sm outline-none focus:border-primary"
              >
                {SORTS.map((s) => (
                  <option key={s.key} value={s.key}>{s.label}</option>
                ))}
              </select>
            </Field>
            <RangeField label="Nível" min={levMin} max={levMax} onMin={setLevMin} onMax={setLevMax} />
            <RangeField
              label="Pontuação de Poder"
              min={powerMin}
              max={powerMax}
              onMin={setPowerMin}
              onMax={setPowerMax}
            />
            <RangeField
              label="Preço (US$)"
              min={priceMin}
              max={priceMax}
              onMin={setPriceMin}
              onMax={setPriceMax}
            />
            <div className="sm:col-span-2">
              <button
                onClick={() => load(1, false)}
                className="w-full inline-flex items-center justify-center gap-2 rounded-md border border-primary/50 bg-primary/10 px-3 py-2 text-xs font-semibold text-primary hover:bg-primary/20 transition"
              >
                <Filter className="h-3.5 w-3.5" />
                Aplicar filtros
              </button>
            </div>
          </div>
        </div>

        {/* Stats */}
        {showAdvanced && (
          <div className="panel p-4">
            <div className="text-xs font-bold uppercase tracking-widest text-primary mb-3">
              Filtros de Estatísticas <span className="text-muted-foreground">(mínimo)</span>
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              {STAT_KEYS.map((k) => (
                <Field key={k} label={statLabel(k)}>
                  <input
                    type="number"
                    value={statMins[k]}
                    onChange={(e) =>
                      setStatMins((prev) => ({ ...prev, [k]: e.target.value }))
                    }
                    placeholder="0"
                    className="w-full rounded-md border border-border bg-input px-3 py-2 text-sm outline-none focus:border-primary"
                  />
                </Field>
              ))}
              <div className="sm:col-span-2">
                <button
                  onClick={() =>
                    setStatMins({
                      "PHYS ATK": "",
                      "PHYS DEF": "",
                      "Spell ATK": "",
                      "Spell DEF": "",
                      HP: "",
                      MP: "",
                    })
                  }
                  className="w-full inline-flex items-center justify-center gap-2 rounded-md border border-border bg-secondary/60 px-3 py-2 text-xs font-semibold hover:border-primary/60 transition"
                >
                  <X className="h-3.5 w-3.5" />
                  Limpar estatísticas
                </button>
              </div>
              <p className="sm:col-span-2 text-[10px] text-muted-foreground italic">
                Filtros de estatísticas aplicam sobre os resultados carregados.
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Grid */}
      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {filtered.map((it) => {
          const cls = CLASSES[it.class] ?? { name: `#${it.class}`, color: "text-muted-foreground", accent: "" } as any;
          const hp = it.stat.find((s) => s.statName === "HP")?.statValue ?? 0;
          return (
            <button
              key={it.seq}
              onClick={() => setSelected(it)}
              className="group panel p-0 text-left overflow-hidden hover:border-primary/60 transition flex flex-col"
            >
              <div className={`relative bg-gradient-to-br ${cls.accent} aspect-[4/3] overflow-hidden`}>
                <img
                  src={cardUrl(it.class, it.powerScore)}
                  alt={cls.name}
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 h-full w-full object-contain drop-shadow-2xl group-hover:scale-105 transition"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/40" />
                <span className={`absolute top-2 left-2 chip !bg-black/60 !border-white/20 !text-white uppercase tracking-widest`}>
                  {cls.name}
                </span>
                <span className="absolute top-2 right-2 chip !bg-black/60 !border-amber-400/40 !text-amber-300">
                  Lv {it.lv}
                </span>
                <div className="absolute bottom-2 left-2 right-2 flex items-end justify-between">
                  <div className="font-display text-white text-lg drop-shadow truncate max-w-[60%]">
                    {it.characterName}
                  </div>
                  <div className="text-right">
                    <div className="text-[10px] text-white/60 uppercase tracking-widest">Preço</div>
                    <div className="font-bold text-primary text-lg drop-shadow">${fmt(it.price)}</div>
                  </div>
                </div>
              </div>
              <div className="p-2.5 grid grid-cols-2 gap-1 text-[11px]">
                <Stat icon={<Zap className="h-3 w-3" />} label="Poder" value={fmt(it.powerScore)} />
                <Stat icon={<Heart className="h-3 w-3" />} label="HP" value={fmt(hp)} />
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

function statLabel(k: StatKey) {
  return (
    {
      "PHYS ATK": "Ataque Físico",
      "PHYS DEF": "Defesa Física",
      "Spell ATK": "Ataque Mágico",
      "Spell DEF": "Defesa Mágica",
      HP: "HP",
      MP: "MP",
    } as Record<StatKey, string>
  )[k];
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <div className="text-[10px] uppercase tracking-widest text-muted-foreground mb-1">{label}</div>
      {children}
    </label>
  );
}

function RangeField({
  label,
  min,
  max,
  onMin,
  onMax,
}: {
  label: string;
  min: string;
  max: string;
  onMin: (v: string) => void;
  onMax: (v: string) => void;
}) {
  return (
    <Field label={label}>
      <div className="flex gap-1">
        <input
          value={min}
          onChange={(e) => onMin(e.target.value)}
          placeholder="min"
          className="w-full rounded-md border border-border bg-input px-2 py-2 text-xs outline-none focus:border-primary"
        />
        <input
          value={max}
          onChange={(e) => onMax(e.target.value)}
          placeholder="max"
          className="w-full rounded-md border border-border bg-input px-2 py-2 text-xs outline-none focus:border-primary"
        />
      </div>
    </Field>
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
type CodexRow = { codexName: string; totalCount: string; completed: string; inprogress: string };
type TrainingItem = { forceName: string; forceLevel: string };
type TrainingData = {
  items: TrainingItem[];
  constitutionLevel?: number;
  constitutionName?: string;
  collectName?: string;
  collectLevel?: number;
};
type BuildingItem = { buildingName: string; buildingLevel: string };
type HolyStuffRow = { HolyStuffName: string; Grade: string | null };
type MagicStone = {
  itemName: string;
  itemPath: string;
  grade: string;
  tranceStep: number;
  RefineStep: number;
};
type MysticalPiece = {
  itemName: string;
  itemPath: string;
  grade: string;
  tranceStep: number;
  refineStep: number;
};

const GRADE_COLORS: Record<string, string> = {
  "1": "border-slate-500",
  "2": "border-emerald-500",
  "3": "border-blue-500",
  "4": "border-purple-500",
  "5": "border-amber-500",
  "6": "border-rose-500",
};

type Tab =
  | "stats"
  | "items"
  | "skills"
  | "spirits"
  | "codex"
  | "training"
  | "buildings"
  | "magicstones"
  | "mystical"
  | "holystuff";

function DetailModal({ item, onClose }: { item: NftItem; onClose: () => void }) {
  const [tab, setTab] = useState<Tab>("stats");
  const [skills, setSkills] = useState<Skill[] | null>(null);
  const [inven, setInven] = useState<InvenItem[] | null>(null);
  const [spirits, setSpirits] = useState<Spirit[] | null>(null);
  const [codex, setCodex] = useState<CodexRow[] | null>(null);
  const [training, setTraining] = useState<TrainingData | null>(null);
  const [buildings, setBuildings] = useState<BuildingItem[] | null>(null);
  const [holy, setHoly] = useState<HolyStuffRow[] | null>(null);
  const [magicStones, setMagicStones] = useState<MagicStone[] | null>(null);
  const [mystical, setMystical] = useState<MysticalPiece[] | null>(null);
  const [invenFilter, setInvenFilter] = useState<number | "all">("all");

  const cls = CLASSES[item.class] ?? { name: `#${item.class}`, color: "text-muted-foreground", accent: "from-slate-800 to-slate-600" } as any;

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
    fetch(`${base}/codex?${q}`)
      .then((r) => r.json())
      .then((j) => setCodex(Object.values(j?.data ?? {}) as CodexRow[]));
    fetch(`${base}/training?${q}`)
      .then((r) => r.json())
      .then((j) => {
        const d = j?.data ?? {};
        const items: TrainingItem[] = [];
        for (const k of Object.keys(d)) {
          if (/^\d+$/.test(k)) items.push(d[k]);
        }
        setTraining({
          items,
          constitutionLevel: d.consitutionLevel,
          constitutionName: d.consitutionName,
          collectName: d.collectName,
          collectLevel: d.collectLevel,
        });
      });
    fetch(`${base}/building?${q}`)
      .then((r) => r.json())
      .then((j) => {
        const d = j?.data ?? {};
        const list: BuildingItem[] = [];
        for (const k of Object.keys(d)) {
          if (/^\d+$/.test(k)) list.push(d[k]);
        }
        setBuildings(list);
      });
    fetch(`${base}/holystuff?${q}`)
      .then((r) => r.json())
      .then((j) => setHoly(Object.values(j?.data ?? {}) as HolyStuffRow[]));
    fetch(`${base}/magicstone?${q}`)
      .then((r) => r.json())
      .then((j) => {
        const equip = j?.data?.equipItem ?? {};
        const list: MagicStone[] = [];
        for (const g of Object.values(equip) as Record<string, MagicStone>[]) {
          for (const s of Object.values(g)) list.push(s);
        }
        setMagicStones(list);
      });
    fetch(`${base}/mysticalpiece?${q}`)
      .then((r) => r.json())
      .then((j) => {
        const equip = j?.data?.equipItem ?? {};
        const list: MysticalPiece[] = [];
        for (const g of Object.values(equip) as Record<string, MysticalPiece>[]) {
          for (const s of Object.values(g)) list.push(s);
        }
        setMystical(list);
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

  const tabs: { key: Tab; label: string; icon: React.ReactNode }[] = [
    { key: "stats", label: "Stats", icon: <Sparkles className="h-3 w-3" /> },
    { key: "items", label: "Itens", icon: <Gem className="h-3 w-3" /> },
    { key: "skills", label: "Skills", icon: <Zap className="h-3 w-3" /> },
    { key: "spirits", label: "Espíritos", icon: <Star className="h-3 w-3" /> },
    { key: "magicstones", label: "Pedras Mágicas", icon: <Gem className="h-3 w-3" /> },
    { key: "mystical", label: "Peças Místicas", icon: <Sparkles className="h-3 w-3" /> },
    { key: "codex", label: "Códice", icon: <BookOpen className="h-3 w-3" /> },
    { key: "training", label: "Training", icon: <Dumbbell className="h-3 w-3" /> },
    { key: "buildings", label: "Edifícios", icon: <Building2 className="h-3 w-3" /> },
    { key: "holystuff", label: "Sagrados", icon: <Shield className="h-3 w-3" /> },
  ];

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-black/70 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="panel w-full max-w-4xl max-h-[92vh] overflow-y-auto p-0"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Portrait Header */}
        <div className={`relative bg-gradient-to-br ${cls.accent} p-5 pb-6 overflow-hidden`}>
          <button
            onClick={onClose}
            className="absolute right-3 top-3 z-10 grid place-items-center h-8 w-8 rounded-md bg-black/40 border border-white/20 text-white hover:bg-black/60 transition"
          >
            <X className="h-4 w-4" />
          </button>
          <div className="flex flex-col sm:flex-row items-center gap-5">
            <div className="relative shrink-0">
              <img
                src={cardUrl(item.class, item.powerScore)}
                alt={cls.name}
                referrerPolicy="no-referrer"
                className="h-40 w-40 object-contain drop-shadow-[0_10px_25px_rgba(0,0,0,0.6)]"
              />
              <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 chip !bg-black/60 !border-white/30 !text-white uppercase tracking-widest text-[10px]">
                {cls.name}
              </span>
            </div>
            <div className="flex-1 text-center sm:text-left">
              <div className="text-white/80 text-sm">LV.{item.lv}</div>
              <div className="font-display text-2xl text-white drop-shadow">{item.characterName}</div>
              <div className="font-display text-3xl text-primary drop-shadow mt-1">${fmt(item.price)}</div>
              <div className="text-[10px] text-white/60 mt-1">NFT #{item.nftID} · Seq {item.seq}</div>
            </div>
          </div>
        </div>

        <div className="p-5">
          <div className="grid grid-cols-3 gap-2 mb-4">
            <Big label="Poder" value={fmt(item.powerScore)} accent />
            <Big label="Mirage" value={fmt(item.MirageScore)} />
            <Big label="MiraX" value={fmt(item.MiraX)} />
          </div>

          {/* Tabs */}
          <div className="flex gap-1 mb-3 border-b border-border overflow-x-auto no-scrollbar">
            {tabs.map((t) => (
              <button
                key={t.key}
                onClick={() => setTab(t.key)}
                className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold uppercase tracking-widest transition border-b-2 -mb-px ${
                  tab === t.key
                    ? "border-primary text-primary"
                    : "border-transparent text-muted-foreground hover:text-foreground"
                }`}
              >
                {t.icon}
                {t.label}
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
                <Spinner />
              ) : inven.length === 0 ? (
                <Empty text="Sem itens no inventário." />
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
                  <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 gap-2 max-h-[420px] overflow-y-auto">
                    {invenFiltered.map((it) => (
                      <div
                        key={it.itemUID}
                        className={`relative aspect-square rounded-md border-2 ${
                          GRADE_COLORS[it.grade] ?? "border-border"
                        } bg-secondary/50 p-1`}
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
            skills === null ? <Spinner /> :
            skills.length === 0 ? <Empty text="Sem skills." /> :
            <div className="flex flex-wrap gap-1.5">
              {skills.map((s) => (
                <span key={s.skillName} className="rounded-md border border-border bg-secondary/50 px-2 py-1 text-xs">
                  {s.skillName} <span className="text-primary font-semibold">Lv{s.skillLevel}</span>
                </span>
              ))}
            </div>
          )}

          {tab === "spirits" && (
            spirits === null ? <Spinner /> :
            spirits.length === 0 ? <Empty text="Sem espíritos equipados." /> :
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {spirits.map((sp, i) => (
                <div
                  key={i}
                  className={`flex items-center gap-2 rounded-md border-2 ${
                    GRADE_COLORS[String(sp.grade)] ?? "border-border"
                  } bg-secondary/50 p-2`}
                >
                  <img src={sp.iconPath} alt={sp.petName} loading="lazy"
                    className="h-10 w-10 object-contain" referrerPolicy="no-referrer" />
                  <div className="min-w-0">
                    <div className="text-xs font-semibold truncate">{sp.petName}</div>
                    <div className="text-[10px] text-muted-foreground truncate">{sp.petOrigin}</div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {tab === "magicstones" && (
            magicStones === null ? <Spinner /> :
            magicStones.length === 0 ? <Empty text="Sem pedras mágicas." /> :
            <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 gap-2">
              {magicStones.map((m, i) => (
                <div key={i} className={`relative aspect-square rounded-md border-2 ${GRADE_COLORS[m.grade] ?? "border-border"} bg-secondary/50 p-1`} title={m.itemName}>
                  <img src={m.itemPath} alt={m.itemName} loading="lazy" className="w-full h-full object-contain" referrerPolicy="no-referrer" />
                  {m.RefineStep > 0 && (
                    <span className="absolute top-0 right-0.5 text-[10px] font-bold text-amber-400 drop-shadow">+{m.RefineStep}</span>
                  )}
                </div>
              ))}
            </div>
          )}

          {tab === "mystical" && (
            mystical === null ? <Spinner /> :
            mystical.length === 0 ? <Empty text="Sem peças místicas." /> :
            <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 gap-2">
              {mystical.map((m, i) => (
                <div key={i} className={`relative aspect-square rounded-md border-2 ${GRADE_COLORS[m.grade] ?? "border-border"} bg-secondary/50 p-1`} title={m.itemName}>
                  <img src={m.itemPath} alt={m.itemName} loading="lazy" className="w-full h-full object-contain" referrerPolicy="no-referrer" />
                  {m.refineStep > 0 && (
                    <span className="absolute top-0 right-0.5 text-[10px] font-bold text-amber-400 drop-shadow">+{m.refineStep}</span>
                  )}
                </div>
              ))}
            </div>
          )}

          {tab === "codex" && (
            codex === null ? <Spinner /> :
            codex.length === 0 ? <Empty text="Sem códice." /> :
            <div className="grid gap-2 sm:grid-cols-2">
              {codex.map((c) => {
                const total = Number(c.totalCount) || 0;
                const done = Number(c.completed) || 0;
                const pct = total > 0 ? Math.round((done / total) * 100) : 0;
                return (
                  <div key={c.codexName} className="rounded-md bg-secondary/50 border border-border p-2.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold">{c.codexName}</span>
                      <span className="text-muted-foreground">{done}/{total}</span>
                    </div>
                    <div className="mt-1.5 h-1.5 rounded bg-black/40 overflow-hidden">
                      <div className="h-full bg-primary" style={{ width: `${pct}%` }} />
                    </div>
                    <div className="mt-1 text-[10px] text-muted-foreground">{pct}% completo · {c.inprogress} em progresso</div>
                  </div>
                );
              })}
            </div>
          )}

          {tab === "training" && (
            training === null ? <Spinner /> :
            <div className="space-y-3">
              {(training.constitutionName || training.collectName) && (
                <div className="grid grid-cols-2 gap-2">
                  {training.constitutionName && (
                    <div className="rounded-md bg-secondary/50 border border-border p-2.5">
                      <div className="text-[10px] uppercase tracking-widest text-muted-foreground">{training.constitutionName}</div>
                      <div className="font-display text-primary">Lv {training.constitutionLevel}</div>
                    </div>
                  )}
                  {training.collectName && (
                    <div className="rounded-md bg-secondary/50 border border-border p-2.5">
                      <div className="text-[10px] uppercase tracking-widest text-muted-foreground">{training.collectName}</div>
                      <div className="font-display text-primary">Lv {training.collectLevel}</div>
                    </div>
                  )}
                </div>
              )}
              <div className="grid gap-1.5 sm:grid-cols-2">
                {training.items.map((f) => (
                  <div key={f.forceName} className="flex items-center gap-2 rounded-md bg-secondary/50 border border-border px-2 py-1.5 text-xs">
                    <Dumbbell className="h-3.5 w-3.5 text-primary" />
                    <span className="flex-1 truncate">{f.forceName}</span>
                    <span className="font-semibold text-primary">Lv {f.forceLevel}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === "buildings" && (
            buildings === null ? <Spinner /> :
            buildings.length === 0 ? <Empty text="Sem edifícios." /> :
            <div className="grid gap-1.5 sm:grid-cols-2">
              {buildings.map((b) => (
                <div key={b.buildingName} className="flex items-center gap-2 rounded-md bg-secondary/50 border border-border px-2 py-1.5 text-xs">
                  <Building2 className="h-3.5 w-3.5 text-primary" />
                  <span className="flex-1 truncate">{b.buildingName}</span>
                  <span className="font-semibold text-primary">Lv {b.buildingLevel}</span>
                </div>
              ))}
            </div>
          )}

          {tab === "holystuff" && (
            holy === null ? <Spinner /> :
            holy.length === 0 ? <Empty text="Sem itens sagrados." /> :
            <div className="grid gap-1.5 sm:grid-cols-2">
              {holy.map((h) => (
                <div key={h.HolyStuffName} className="flex items-center gap-2 rounded-md bg-secondary/50 border border-border px-2 py-1.5 text-xs">
                  <Shield className="h-3.5 w-3.5 text-primary" />
                  <span className="flex-1 truncate">{h.HolyStuffName}</span>
                  <span className="font-semibold text-primary">{h.Grade ?? "—"}</span>
                </div>
              ))}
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

function Spinner() {
  return (
    <div className="grid place-items-center py-6">
      <Loader2 className="h-4 w-4 animate-spin text-primary" />
    </div>
  );
}
function Empty({ text }: { text: string }) {
  return <p className="text-xs text-muted-foreground italic">{text}</p>;
}

function Big({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className="rounded-md border border-border bg-secondary/50 p-3 text-center">
      <div className="text-[10px] uppercase tracking-widest text-muted-foreground">{label}</div>
      <div className={`font-display text-lg ${accent ? "text-primary" : "gold-text"}`}>{value}</div>
    </div>
  );
}
