import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Link } from "@tanstack/react-router";
import {
  Coins, FlaskConical, Hammer, Lock, RefreshCw, Shield, Sparkles, Swords, Heart, Zap, Crosshair, Wand2, Trash2, MapPin, Check,
  Flame, Timer, Skull, Crown, Star, RotateCcw, Shirt, X, ChevronLeft, ChevronRight, Unlock, Gift, Box, LockOpen,
  Anvil, Crown as OwnerIcon, Scale, Users, PawPrint, Backpack, Store, ScrollText, Trophy, Map as MapIcon, UserRound, ArrowUp, Wand, BarChart3, Megaphone,
} from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  BAG_SIZE, CHESTS, COSMETICS, DAILY, ACHIEVEMENTS, PETS, PET_RARITIES, PET_MAX_STARS, PITY_LEGEND, petById, petPower, summonCost, type PetDef, HEROES, HERO_IDS, recPower, UPGRADES, UPGRADE_ROW_REQ, upgradeCost, upgradeOpen, upTotal, upMods, gradeOf, ROMAN_GRADE, cubeCost, MAX_PLUS, RARITIES, SCENARIOS, SLOTS, STAGES_PER_SCENARIO, TIER_REQ, TREE,
  CRAFT_MATS, CRAFT_RECIPES, craftGold, cubeChance, salvageOf, type CraftBag, type CraftMat,
  chestOdds, chestPrice, setInfo, breakChance, NORMAL_MAX_R, HERO_SKINS, skinPrice, bagCost, BAG_STEP, BAG_MAX_EXTRA, RARITY_SET, PLUS_SET, cosById, cosPrice, eff, enhanceChance, enhanceCost, fmt, itemScore, pointsLeft, potionPrice, sellPrice, treeSpent, unit,
  type AdvStore, type ChestKind, type CosKind, type Cosmetic, type HeroId, type Item, type Slot,
} from "@/game/adventure";
import { SLOT_ICON } from "@/game/sprites";
import { ChestArt, CubeArt, ItemIcon } from "@/game/ItemArt";
import { sfx } from "@/game/sfx";
import { HeroFace, HeroSprite, lookOf } from "@/game/heroes";
import { PetSprite } from "@/game/pets";
import { MountList } from "@/game/mounts";
import { SOURCE_LABEL, useFeed } from "@/game/feed";
import { Avatar } from "@/components/Avatar";
import { useAuth } from "@/hooks/use-auth";
import { useRoles } from "@/hooks/use-roles";

// carregados só quando a aba abre
const MarketModal = lazy(() => import("@/components/GameSocial").then((m) => ({ default: m.MarketModal })));
const AdventureOwner = lazy(() => import("@/components/AdventureOwner").then((m) => ({ default: m.AdventureOwner })));

export type AdvTab = "gear" | "bag" | "shop" | "map" | "profile" | "daily" | "upgrades" | "cube" | "ach" | "pets" | "summon" | "feed" | "craft" | "market" | "owner";

type Reveal = { title: string; color: string; name: string; sub: string; it?: Item; cos?: Cosmetic; kind?: string; cube?: boolean };

/** itens do menu do jogo (na versão grande vira um menu lateral) */
const MENU: { id: AdvTab; label: string; icon: typeof Coins; badge?: (st: AdvStore) => number }[] = [
  { id: "gear", label: "Heróis", icon: Users, badge: (st) => (HERO_IDS.some((h) => st.canRecruit(h)) ? 1 : pointsLeft(st.s)) },
  { id: "pets", label: "Pets", icon: PawPrint },
  { id: "summon", label: "Invocação", icon: Sparkles, badge: (st) => st.s.pets.tickets },
  { id: "bag", label: "Mochila", icon: Backpack, badge: (st) => Object.values(st.s.chests).reduce((a, b) => a + b, 0) },
  { id: "craft", label: "Oficina", icon: Anvil, badge: (st) => (CRAFT_RECIPES.some((r) => r.r >= 3 && st.canCraftItem(r.r)) ? 1 : 0) },
  { id: "cube", label: "Cubo", icon: Box },
  { id: "shop", label: "Loja", icon: Store },
  { id: "market", label: "Mercado", icon: Scale },
  { id: "upgrades", label: "Melhorias", icon: Hammer },
  { id: "daily", label: "Missões", icon: ScrollText, badge: (st) => st.dailyReady },
  { id: "ach", label: "Conquistas", icon: Trophy, badge: (st) => st.achReady },
  { id: "map", label: "Mapa", icon: MapIcon },
  { id: "profile", label: "Perfil", icon: UserRound },
  { id: "feed", label: "Mural", icon: Megaphone },
  { id: "owner", label: "Painel do dono", icon: OwnerIcon },
];

function PanelBody({ store, tab, onTab, setReveal }: { store: AdvStore; tab: AdvTab; onTab: (t: AdvTab | null) => void; setReveal: (r: Reveal) => void }) {
  switch (tab) {
    case "gear": return <HeroesTab store={store} />;
    case "pets": return <PetsTab store={store} onTab={onTab} />;
    case "summon": return <SummonTab store={store} />;
    case "profile": return <ProfileTab store={store} />;
    case "feed": return <FeedTab />;
    case "daily": return <DailyTab store={store} />;
    case "ach": return <AchTab store={store} />;
    case "upgrades": return <UpgradesTab store={store} />;
    case "craft": return <CraftTab store={store} onReveal={setReveal} />;
    case "market": return <MarketTab store={store} />;
    case "owner": return <OwnerTab store={store} />;
    case "cube": return <CubeTab store={store} onReveal={setReveal} />;
    case "bag": return <BagTab store={store} onReveal={setReveal} />;
    case "shop": return <ShopTab store={store} onReveal={setReveal} />;
    case "map": return <MapTab store={store} onDone={() => onTab(null)} />;
  }
}

export function LissAdventurePanel({ store, tab, onTab, inline }: { store: AdvStore; tab: AdvTab | null; onTab: (t: AdvTab | null) => void; inline?: boolean }) {
  const s = store.s;
  const [reveal, setReveal] = useState<Reveal | null>(null);
  const { user } = useAuth();
  const { topRole } = useRoles();
  const owner = topRole(user?.id) === "owner";
  useEffect(() => {
    if (tab === "shop") store.ensureShop();
  }, [tab, store]);

  const header = (
    <div className="adv-menu-head">
      <div>
        <p className="adv-menu-title">Aventura da Guilda <span>Nv {s.lvl}</span></p>
        <p className="adv-menu-sub">⚡ Poder {fmt(store.power)} · Fase {s.stage} (recorde {s.best}) · {fmt(s.total)} monstros · {s.bosses} chefes</p>
      </div>
      <div className="adv-menu-wallet">
        <span title="Moedas"><Coins className="h-4 w-4" /> {fmt(s.gold)}</span>
        <span title="Pergaminhos de invocação" className="text-[#c084fc]">📜 {s.pets.tickets}</span>
        <span title="Poções" className="text-[#ff7ac6]"><FlaskConical className="h-4 w-4" /> {s.potions}</span>
      </div>
    </div>
  );
  const nav = (vertical: boolean) => (
    <nav className={vertical ? "adv-menu-nav" : "adv-menu-tabs"}>
      {MENU.filter((m) => m.id !== "owner" || owner).map((m) => {
        const b = m.badge?.(store) ?? 0;
        return (
          <button key={m.id} className={(tab ?? "gear") === m.id ? "on" : ""} onClick={() => { sfx("click"); onTab(m.id); }}>
            <m.icon className="h-4 w-4" />
            <span>{m.label}</span>
            {b > 0 && <i>{b}</i>}
          </button>
        );
      })}
    </nav>
  );

  if (inline) {
    return (
      <section className="adv-menu adv-menu-inline">
        {header}
        <div className="adv-menu-grid">
          {nav(true)}
          <div className="adv-menu-body">
            <PanelBody store={store} tab={tab ?? "gear"} onTab={(t) => onTab(t ?? "gear")} setReveal={setReveal} />
          </div>
        </div>
        {reveal && <ChestReveal r={reveal} onClose={() => setReveal(null)} />}
      </section>
    );
  }

  return (
    <Dialog open={!!tab} onOpenChange={(o) => !o && onTab(null)}>
      <DialogContent className="adv-panel adv-menu max-h-[90vh] max-w-3xl overflow-y-auto">
        <DialogHeader className="sr-only">
          <DialogTitle>Aventura da Guilda</DialogTitle>
          <DialogDescription>Menu do jogo</DialogDescription>
        </DialogHeader>
        {header}
        {nav(false)}
        {tab && <PanelBody store={store} tab={tab} onTab={onTab} setReveal={setReveal} />}
        {reveal && <ChestReveal r={reveal} onClose={() => setReveal(null)} />}
      </DialogContent>
    </Dialog>
  );
}

/* ---------------- pets ---------------- */
function Stars({ n, max = PET_MAX_STARS }: { n: number; max?: number }) {
  return (
    <span className="adv-stars">
      {Array.from({ length: max }, (_, i) => (
        <i key={i} className={i < n ? "on" : ""}>★</i>
      ))}
    </span>
  );
}

function PetsTab({ store, onTab }: { store: AdvStore; onTab: (t: AdvTab | null) => void }) {
  const s = store.s;
  const active = petById(s.pets.active);
  return (
    <div className="space-y-3 pt-2">
      <div className="adv-pet-hero" style={{ ["--rc" as string]: active ? PET_RARITIES[active.r].color : "#888" }}>
        {active ? (
          <>
            <div className="adv-pet-big"><PetSprite species={active.species} size={120} glow={PET_RARITIES[active.r].color} /></div>
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-wider" style={{ color: PET_RARITIES[active.r].color }}>Pet ativo · {PET_RARITIES[active.r].name}</p>
              <p className="text-lg font-bold">{active.name}</p>
              <Stars n={s.pets.owned[active.id] ?? 1} />
              <p className="mt-1 text-xs text-muted-foreground">{active.desc} · bônus ×{petPower(s.pets.owned[active.id] ?? 1).toFixed(2)} pelas estrelas</p>
            </div>
          </>
        ) : (
          <p className="text-sm text-muted-foreground">Você ainda não tem pet. Faça uma <button className="font-bold text-primary underline" onClick={() => onTab("summon")}>Invocação</button>! Você começa com 3 pergaminhos.</p>
        )}
      </div>
      <p className="text-[11px] text-muted-foreground">O pet ativo segue o grupo e dá bônus para todos os heróis (também na Arena). Pets repetidos sobem estrelas (até 5★, cada uma +25% de bônus).</p>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
        {PETS.map((p) => {
          const stars = s.pets.owned[p.id] ?? 0;
          const rc = PET_RARITIES[p.r].color;
          return (
            <button
              key={p.id}
              className={`adv-pet-card ${stars ? "" : "is-locked"} ${s.pets.active === p.id ? "is-on" : ""}`}
              style={{ ["--rc" as string]: rc }}
              disabled={!stars}
              onClick={() => { store.setPet(p.id); sfx("click"); toast.success(`${p.name} agora acompanha o grupo!`); }}
              title={p.desc}
            >
              <span className="adv-pet-r">{PET_RARITIES[p.r].name}</span>
              <PetSprite species={p.species} size={64} />
              <b>{stars ? p.name : "???"}</b>
              {stars ? <Stars n={stars} /> : <small>Não invocado</small>}
              <small className="line-clamp-2">{p.desc}</small>
            </button>
          );
        })}
      </div>
      <div>
        <p className="mir-sec mb-2">🐎 Montarias</p>
        <p className="mb-2 text-[11.5px] text-muted-foreground">Conquiste na Exploração (Chefe Mundial e Líderes dos spots). A montaria ativa dá bônus de ataque e vida para todos os heróis, aqui e na Arena.</p>
        <MountList store={store} />
      </div>
    </div>
  );
}

type SummonRes = { pet: PetDef; isNew: boolean; stars: number; gold: number };
function SummonTab({ store }: { store: AdvStore }) {
  const s = store.s;
  const [res, setRes] = useState<SummonRes[] | null>(null);
  const [flip, setFlip] = useState(0);
  const pull = (n: number, tickets: boolean) => {
    const r = store.summon(n, tickets);
    if (!("out" in r)) return toast.error(r.err);
    setRes(r.out);
    setFlip(0);
    sfx("cube");
    r.out.forEach((o, i) =>
      setTimeout(() => {
        setFlip(i + 1);
        sfx(o.pet.r >= 4 ? "legend" : o.pet.r >= 3 ? "chest" : "item");
      }, 900 + i * 260),
    );
  };
  const c1 = summonCost(1, s.best), c10 = summonCost(10, s.best);
  return (
    <div className="space-y-3 pt-2">
      <div className="adv-summon-banner">
        <div className="adv-summon-pets">
          <PetSprite species="cat" size={92} glow="#fb923c" />
          <PetSprite species="tiger" size={80} glow="#fb923c" />
          <PetSprite species="dragon" size={70} glow="#c084fc" />
        </div>
        <div>
          <p className="adv-summon-title">Invocação de Pets</p>
          <p className="text-xs text-white/75">Lendários: <b className="text-[#fb923c]">Gato Celestial</b> (ressuscita) e <b className="text-[#fb923c]">Tigre Branco</b>. 10 tiros garantem um Raro ou melhor.</p>
          <p className="mt-1 text-[11px] text-white/60">Garantia de Lendário em {PITY_LEGEND - s.pets.pity} tiros · Pergaminhos 📜 caem dos chefes</p>
        </div>
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        <div className="adv-summon-box">
          <b>1 tiro</b>
          <div className="flex flex-wrap gap-1.5">
            <button className={btnP} disabled={s.pets.tickets < 1} onClick={() => pull(1, true)}>📜 1 pergaminho</button>
            <button className={btnS} disabled={s.gold < c1} onClick={() => pull(1, false)}><Coins className="h-3 w-3" /> {fmt(c1)}</button>
          </div>
        </div>
        <div className="adv-summon-box is-10">
          <b>10 tiros <small>(desconto + Raro garantido)</small></b>
          <div className="flex flex-wrap gap-1.5">
            <button className={btnP} disabled={s.pets.tickets < 10} onClick={() => pull(10, true)}>📜 10 pergaminhos</button>
            <button className={btnS} disabled={s.gold < c10} onClick={() => pull(10, false)}><Coins className="h-3 w-3" /> {fmt(c10)}</button>
          </div>
        </div>
      </div>
      {res && (
        <div className={`adv-summon-res ${res.length > 1 ? "is-10" : ""}`}>
          {res.map((o, i) => (
            <div key={i} className={`adv-summon-card ${flip > i ? "is-open" : ""} r${o.pet.r}`} style={{ ["--rc" as string]: PET_RARITIES[o.pet.r].color }}>
              <div className="front">✦</div>
              <div className="back">
                <PetSprite species={o.pet.species} size={56} glow={o.pet.r >= 3 ? PET_RARITIES[o.pet.r].color : undefined} />
                <b>{o.pet.name}</b>
                <small>{o.isNew ? "NOVO!" : o.gold ? `+${fmt(o.gold)} 🪙` : `${o.stars}★`}</small>
              </div>
            </div>
          ))}
        </div>
      )}
      <div className="adv-rates">
        {PET_RARITIES.map((r) => (
          <span key={r.name} style={{ color: r.color }}>{r.name} {r.rate}%</span>
        ))}
      </div>
    </div>
  );
}

/* ---------------- abrir caixa (animação) ---------------- */
function ChestReveal({ r, onClose }: { r: Reveal; onClose: () => void }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    sfx(r.cube ? "cube" : "chestShake");
    const t = setTimeout(() => {
      setOpen(true);
      sfx(r.it && r.it.r >= 4 ? "legend" : "chest");
    }, r.cube ? 1500 : 1100);
    return () => clearTimeout(t);
  }, []);
  return (
    <div className="adv-reveal" onClick={() => open && onClose()} style={{ ["--rc" as string]: r.color }}>
      {!open ? (
        <div className="adv-reveal-box">{r.cube ? <CubeArt size={110} color={r.color} spinning /> : <ChestArt kind={r.kind ?? "c"} size={90} />}</div>
      ) : (
        <div className="adv-reveal-item">
          <div className="adv-reveal-rays" />
          <p className="text-[11px] font-bold uppercase tracking-[.2em]" style={{ color: r.color }}>{r.title}</p>
          {r.it ? <ItemTile it={r.it} /> : <span className="adv-reveal-cos"><Shirt className="h-7 w-7" style={{ color: r.color }} /></span>}
          <p className="mt-1 text-base font-bold" style={{ color: r.color }}>{r.name}</p>
          <p className="text-xs text-white/70">{r.sub}</p>
          <button className={`${btnP} mt-3`} onClick={onClose}>Pegar!</button>
        </div>
      )}
    </div>
  );
}

/* ---------------- peças ---------------- */
export function ItemTile({ it, onClick, active, empty }: { it?: Item | null; onClick?: () => void; active?: boolean; empty?: Slot }) {
  if (!it) {
    const Icon = empty ? SLOT_ICON[empty] : Sparkles;
    return (
      <button onClick={onClick} className={`adv-tile adv-tile-empty ${active ? "is-active" : ""}`} title={empty ? SLOTS.find((x) => x.id === empty)?.label : ""}>
        <Icon className="h-5 w-5 opacity-30" />
      </button>
    );
  }
  const r = RARITIES[it.r];
  return (
    <button onClick={onClick} className={`adv-tile ${active ? "is-active" : ""} ${it.r >= 4 ? "is-shiny" : ""}`} style={{ ["--rc" as string]: r.color }} title={it.name}>
      {it.slot === "weapon" && it.cls ? <span className="adv-tile-cls"><HeroFace id={it.cls} size={16} /></span> : null}
      <ItemIcon it={it} size={32} />
      {it.plus > 0 && <span className="adv-tile-plus">+{it.plus}</span>}
      {it.lock && <span className="adv-tile-lock">🔒</span>}
      {it.trade && <span className="adv-tile-trade" title="Negociável: pode vender no Mercado">⚖️</span>}
      <span className="adv-tile-lvl">{it.lvl}</span>
      <span className="adv-tile-grade">{ROMAN_GRADE[gradeOf(it.lvl)]}</span>
    </button>
  );
}

function StatLines({ it, cmp }: { it: Item; cmp?: Item | null }) {
  const e = eff(it);
  const c = cmp ? eff(cmp) : null;
  const rows: [string, number, number | undefined, string][] = [
    ["Ataque", e.atk, c?.atk, ""],
    ["Vida", e.hp, c?.hp, ""],
    ["Defesa", e.def, c?.def, ""],
    ["Crítico", e.crit, c?.crit, "%"],
    ["Velocidade", e.spd, c?.spd, "%"],
    ["Ouro extra", e.gold, c?.gold, "%"],
  ];
  return (
    <ul className="space-y-0.5 text-xs">
      {rows
        .filter(([, v, cv]) => v > 0 || (cv ?? 0) > 0)
        .map(([k, v, cv, u]) => {
          const d = cv === undefined ? 0 : v - cv;
          return (
            <li key={k} className="flex justify-between gap-3">
              <span className="text-muted-foreground">{k}</span>
              <span className="font-semibold tabular-nums">
                {u ? v.toFixed(1) : fmt(v)}{u}
                {cmp && Math.abs(d) > 0.05 && (
                  <span className={d > 0 ? "ml-1 text-emerald-400" : "ml-1 text-rose-400"}>
                    {d > 0 ? "▲" : "▼"}{u ? Math.abs(d).toFixed(1) : fmt(Math.abs(d))}
                  </span>
                )}
              </span>
            </li>
          );
        })}
    </ul>
  );
}

export function ItemCard({ it, children, cmp, cmpLabel }: { it: Item; children?: React.ReactNode; cmp?: Item | null; cmpLabel?: string }) {
  const r = RARITIES[it.r];
  return (
    <div className="rounded-xl border p-3" style={{ borderColor: r.color + "66", background: `linear-gradient(160deg, ${r.color}1f, transparent 60%)` }}>
      <div className="mb-1 flex items-start gap-2">
        <ItemTile it={it} />
        <div className="min-w-0">
          <p className="truncate text-sm font-bold" style={{ color: r.color }}>
            {it.name} {it.plus > 0 && `+${it.plus}`}
          </p>
          <p className="text-[11px] text-muted-foreground">
            {it.trade ? "⚖️ Negociável · " : ""}{r.name} · Grau {ROMAN_GRADE[gradeOf(it.lvl)]} · {SLOTS.find((x) => x.id === it.slot)?.label}
            {it.cls ? ` de ${HEROES[it.cls].cls}` : ""} · nível {it.lvl}
          </p>
        </div>
      </div>
      <StatLines it={it} cmp={cmp} />
      {cmpLabel && <p className="mt-1 text-[10.5px] text-muted-foreground">{cmpLabel}</p>}
      {children && <div className="mt-2 flex flex-wrap gap-1.5">{children}</div>}
    </div>
  );
}

const btn = "inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-bold transition disabled:cursor-not-allowed disabled:opacity-40";
const btnP = `${btn} bg-primary text-primary-foreground hover:opacity-90`;
const btnS = `${btn} border border-border bg-card hover:bg-muted`;

function bestUser(store: AdvStore, it: Item): HeroId | null {
  const order = store.lineup.concat(store.owned.filter((h) => !store.s.party.includes(h)));
  return order.find((h) => store.canUse(h, it)) ?? null;
}

/* ---------------- heróis ---------------- */
function HeroPicker({ store, hero, onPick }: { store: AdvStore; hero: HeroId; onPick: (h: HeroId) => void }) {
  const s = store.s;
  return (
    <div className="flex flex-wrap items-center gap-2">
      {HERO_IDS.map((h) => {
        const d = HEROES[h];
        const o = s.heroes[h].owned;
        return (
          <button key={h} onClick={() => onPick(h)} className={`adv-hero-pick ${hero === h ? "is-active" : ""} ${o ? "" : "is-locked"}`} style={{ ["--hc" as string]: d.color }}>
            <HeroFace id={h} size={30} look={o ? lookOf(s, h).look : undefined} />
            <span className="text-left leading-tight">
              <b className="block text-xs">{d.name}</b>
              <small className="text-[10px] text-muted-foreground">{o ? d.cls : d.special ? "💖 especial" : store.canRecruit(h) ? "pode liberar!" : `⚡${fmt(d.req.power)}`}</small>
            </span>
            {s.party.includes(h) && <Check className="h-3.5 w-3.5 text-emerald-400" />}
            {!o && (store.canRecruit(h) ? <Unlock className="h-3 w-3 text-emerald-400" /> : <Lock className="h-3 w-3 opacity-60" />)}
          </button>
        );
      })}
    </div>
  );
}

function HeroesTab({ store }: { store: AdvStore }) {
  const s = store.s;
  const [hero, setHero] = useState<HeroId>(store.lineup[0] ?? "liss");
  const [sub, setSub] = useState<"equip" | "attr" | "tree" | "look">("equip");
  const [sel, setSel] = useState<Slot>("weapon");
  const pts = pointsLeft(s);

  return (
    <div className="space-y-3 pt-2">
      <div className="adv-formation">
        <span className="adv-formation-lbl">Formação</span>
        <small className="text-[10px] text-muted-foreground">trás</small>
        {[...store.lineup].reverse().map((h, ri) => {
          const i = store.lineup.length - 1 - ri;
          return (
            <div key={h} className={`adv-slot ${hero === h ? "is-on" : ""}`} style={{ ["--hc" as string]: HEROES[h].color }} onClick={() => setHero(h)}>
              <button disabled={i === store.lineup.length - 1} onClick={(e) => { e.stopPropagation(); store.moveParty(h, 1); }} title="Mover para trás"><ChevronLeft className="h-3 w-3" /></button>
              <HeroFace id={h} size={28} look={lookOf(s, h).look} />
              <button disabled={i === 0} onClick={(e) => { e.stopPropagation(); store.moveParty(h, -1); }} title="Mover para a frente"><ChevronRight className="h-3 w-3" /></button>
              <i>{i === 0 ? "Frente" : `${i + 1}º`}</i>
            </div>
          );
        })}
        <small className="text-[10px] text-muted-foreground">frente ⚔️</small>
        <span className="ml-auto max-w-[260px] text-[10.5px] leading-tight text-muted-foreground">O da frente leva os golpes (o Tora puxa para ele). Coloque quem aguenta mais na frente e quem ataca de longe atrás.</span>
      </div>
      <HeroPicker store={store} hero={hero} onPick={setHero} />

      <div className="mir-sheet">
        <CharSheet store={store} hero={hero} sel={sel} onSel={(x) => { setSel(x); setSub("equip"); }} />

        <div className="min-w-0 space-y-3">
          <div className="adv-seg">
            <button className={sub === "equip" ? "on" : ""} onClick={() => setSub("equip")}>Equipamento</button>
            <button className={sub === "attr" ? "on" : ""} onClick={() => setSub("attr")}>Atributos</button>
            <button className={sub === "tree" ? "on" : ""} onClick={() => setSub("tree")}>
              Árvore {pts > 0 && <span className="adv-dot-inline">{pts}</span>}
            </button>
            <button className={sub === "look" ? "on" : ""} onClick={() => setSub("look")}>Visual</button>
          </div>
          {sub === "equip" && <EquipPane store={store} hero={hero} sel={sel} />}
          {sub === "attr" && <AttrPane store={store} hero={hero} />}
          {sub === "tree" && <TreePane store={store} hero={hero} />}
          {sub === "look" && <LookPane store={store} hero={hero} />}
        </div>
      </div>
    </div>
  );
}

/** Ficha do personagem estilo MIR4: equipamentos ao redor do boneco, Poder de Combate em destaque */
function CharSheet({ store, hero, sel, onSel }: { store: AdvStore; hero: HeroId; sel: Slot; onSel: (s: Slot) => void }) {
  const s = store.s;
  const def = HEROES[hero];
  const owned = s.heroes[hero].owned;
  const st = store.stats(hero);
  const lk = lookOf(s, hero);
  const set = setInfo(s, hero);
  const left = SLOTS.slice(0, 4), right = SLOTS.slice(4);
  const upgradable = owned ? SLOTS.filter((x) => store.bestFor(hero, x.id)).length : 0;
  const slot = (x: (typeof SLOTS)[number]) => {
    const better = owned && !!store.bestFor(hero, x.id);
    return (
      <div key={x.id} className="mir-slot">
        <ItemTile it={s.heroes[hero].eq[x.id]} empty={x.id} active={owned && sel === x.id} onClick={() => owned && onSel(x.id)} />
        {better && <span className="mir-better" title="Tem item melhor na mochila"><ArrowUp className="h-2.5 w-2.5" /></span>}
        <span className="mir-slot-lbl">{x.label}</span>
      </div>
    );
  };
  return (
    <div className="mir-char" style={{ ["--hc" as string]: def.color }}>
      <div className="mir-char-head">
        <div className="min-w-0">
          <p className="mir-name" style={{ color: def.color }}>{def.name}</p>
          <p className="mir-cls">{def.cls} · {def.role} · Nv {s.lvl}</p>
        </div>
        {owned && (
          <div className="mir-cp" title="Poder de Combate deste herói">
            <small>Poder de Combate</small>
            <b>{st.power.toLocaleString("pt-BR")}</b>
          </div>
        )}
      </div>

      <div className="mir-doll">
        <div className="mir-col">{left.map(slot)}</div>
        <div className={`mir-fig ${owned ? "" : "grayscale opacity-50"}`}>
          <span className="mir-aura" />
          <div className="mir-fig-in"><HeroSprite id={hero} pose="idle" weapon={lk.weapon} wr={lk.wr} look={lk.look} /></div>
          {owned && (
            <div className="mir-sets">
              <span className={`mir-set ${set.rSet ? "on" : ""}`} style={set.rSet ? { ["--rc" as string]: RARITIES[set.rSet.r].color } : undefined} title="Conjunto de raridade: todos os 7 itens com a mesma raridade ou maior">
                {set.rSet ? `${RARITIES[set.rSet.r].name} +${set.rSet.pct}%` : "Sem conjunto"}
              </span>
              <span className={`mir-set ${set.pSet ? "on" : ""}`} style={set.pSet ? { ["--rc" as string]: "#f3d98c" } : undefined} title="Soma dos aprimoramentos (+) dos 7 itens">
                +{set.plusTotal}{set.pSet ? ` · +${set.pSet.pct}%` : ""}
              </span>
            </div>
          )}
        </div>
        <div className="mir-col">{right.map(slot)}</div>
      </div>

      {owned && (
        <div className="mir-skins">
          <span className="mir-skins-lbl">Skin</span>
          <button className={`mir-skin ${!s.cos.eq[hero]?.skin ? "is-on" : ""}`} onClick={() => store.wearCos(hero, null, "skin")} title="Visual padrão">Padrão</button>
          {HERO_SKINS.filter((k) => k.hero === hero).map((k) => {
            const have = s.cos.owned.includes(k.id);
            return (
              <button key={k.id} className={`mir-skin ${s.cos.eq[hero]?.skin === k.id ? "is-on" : ""} ${have ? "" : "is-locked"}`} style={{ ["--rc" as string]: RARITIES[k.r].color }}
                onClick={() => (have ? store.wearCos(hero, k.id, "skin") : toast(k.exclusive ? `${k.name}: vem no pacote de apoio ao site 💖` : `${k.name}: compre na Loja → Skins`))} title={have ? k.name : k.exclusive ? `${k.name} (apoio ao site)` : `${k.name} (Loja → Skins)`}>
                <i style={{ background: `linear-gradient(135deg, ${k.o1}, ${k.o2})` }} />{have ? "" : "🔒"}
              </button>
            );
          })}
        </div>
      )}

      {owned ? (
        <>
          <div className="mir-stats">
            <span><Swords className="h-3 w-3" /> Ataque <b>{fmt(st.atk)}</b></span>
            <span><Heart className="h-3 w-3" /> Vida <b>{fmt(st.hp)}</b></span>
            <span><Shield className="h-3 w-3" /> Defesa <b>{fmt(st.def)}</b></span>
            <span><Crosshair className="h-3 w-3" /> Crítico <b>{st.crit.toFixed(0)}%</b></span>
            <span><Zap className="h-3 w-3" /> Vel. <b>{st.aspd.toFixed(2)}/s</b></span>
            <span className="text-[#ff8a3d]"><Flame className="h-3 w-3" /> DPS <b>{fmt(st.dps)}</b></span>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            <button className={`${btnS} justify-center`} onClick={() => {
              const r = store.enhanceAll(hero);
              if (!r.ok && !r.fail && !r.broke) return toast.error("Sem ouro, tudo no máximo ou peças +5 sem Pedra de Proteção");
              sfx(r.broke ? "defeat" : r.ok ? "level" : "click");
              toast(`Aprimorar tudo: ${r.ok} subiram, ${r.fail} falharam${r.broke ? `, ${r.broke} QUEBRARAM 💥` : ""} (gastou ${fmt(r.spent)})`);
            }} title="Tenta aprimorar uma vez cada peça equipada (peças +5 ou mais só se tiver Pedra de Proteção)"><Hammer className="h-3.5 w-3.5" /> Aprimorar tudo</button>
            <button className={`${btnS} justify-center`} onClick={() => { const n = store.unequipAll(hero); toast(n ? `${n} peças voltaram para a mochila` : "Nada para tirar (ou mochila cheia)"); }} title="Tira todos os equipamentos deste herói">
              <X className="h-3.5 w-3.5" /> Tirar tudo
            </button>
            <button
              className={`${btnP} justify-center`}
              disabled={!upgradable}
              onClick={() => {
                const before = st.power;
                const n = store.autoEquipHero(hero);
                const after = store.stats(hero).power;
                sfx("item");
                toast.success(`${n} ${n === 1 ? "item trocado" : "itens trocados"} · Poder ${fmt(before)} → ${fmt(after)}`);
              }}
              title="Equipa automaticamente o melhor da mochila neste herói"
            >
              <Wand className="h-3.5 w-3.5" /> Equipar melhor{upgradable ? ` (${upgradable})` : ""}
            </button>
            <button
              className={`${s.party.includes(hero) ? btnS : btnP} justify-center`}
              onClick={() => {
                const inP = s.party.includes(hero);
                if (!store.toggleParty(hero)) toast.error(inP ? "O grupo precisa de pelo menos 1 herói" : "Grupo cheio (4 heróis). Tire alguém primeiro.");
              }}
            >
              {s.party.includes(hero) ? `Tirar do grupo` : `Pôr no grupo`} ({s.party.length}/4)
            </button>
          </div>
        </>
      ) : (
        def.special ? (
        <div className="w-full space-y-2 text-xs">
          <p className="text-center font-bold text-[#fb7185]">💖 Heroína especial — não se libera com ouro</p>
          <div className="special-ways">
            <Link to="/apoiar" className="special-way"><b>1. Apoie o site</b><span>Doe pelo LivePix e ganhe a {def.name} + skin exclusiva + pacote de bônus.</span></Link>
            <span className="special-way"><b>2. Sala Secreta</b><span>Quando o GM abrir a Sala Secreta na Exploração, o chefe lá dentro tem 5% de chance de dar a Caixa da {def.name}.</span></span>
            <span className="special-way"><b>3. Presente</b><span>O dono da guilda pode enviar a {def.name} de presente.</span></span>
          </div>
        </div>
        ) : (
        <div className="w-full space-y-2 text-xs">
          <p className="text-center text-muted-foreground"><Lock className="mr-1 inline h-3 w-3" /> Herói bloqueado. Requisitos:</p>
          <Req label="Poder do grupo" icon="⚡" have={store.power} need={def.req.power} />
          <Req label="Moedas" icon="🪙" have={s.gold} need={def.req.gold} />
          <button
            className={`${btnP} w-full justify-center`}
            disabled={!store.canRecruit(hero)}
            onClick={() => {
              const r = store.recruit(hero);
              if (r === "ok") toast.success(`${def.name} foi liberado e entrou para o grupo! 🎉`);
              else toast.error(r === "power" ? "Poder do grupo insuficiente: melhore os equipamentos e a árvore" : "Moedas insuficientes");
            }}
          >
            <Unlock className="h-3.5 w-3.5" /> Liberar por {fmt(def.req.gold)} moedas
          </button>
        </div>
        )
      )}
    </div>
  );
}

function EquipPane({ store, hero, sel }: { store: AdvStore; hero: HeroId; sel: Slot }) {
  const s = store.s;
  const owned = s.heroes[hero].owned;
  const it = s.heroes[hero].eq[sel];
  const def = HEROES[hero];
  const better = owned ? store.bestFor(hero, sel) : null;
  const slotLabel = SLOTS.find((x) => x.id === sel)?.label;
  const enhance = () => {
    const r = store.enhance(hero, sel);
    if (r === "gold") toast.error("Ouro insuficiente");
    else if (r === "ok") { sfx("level"); toast.success(`Sucesso! Agora está +${s.heroes[hero].eq[sel]?.plus}`); }
    else if (r === "fail") { sfx("click"); toast.error("O aprimoramento falhou…"); }
    else if (r === "saved") { sfx("shield"); toast("🛡️ Falhou e ia QUEBRAR, mas a Pedra de Proteção salvou o item!"); }
    else if (r === "broke") { sfx("defeat"); toast.error(`💥 O item QUEBROU e foi destruído!`, { duration: 6000 }); }
  };
  const enhanceAuto = () => {
    const r = store.enhanceUntil(hero, sel, 10);
    if (!r.n) return toast.error("Ouro insuficiente");
    if (r.ok) { sfx("level"); toast.success(`Subiu para +${s.heroes[hero].eq[sel]?.plus} na ${r.n}ª tentativa (gastou ${fmt(r.spent)})`); }
    else if ("broke" in r && r.broke) { sfx("defeat"); toast.error(`💥 Na ${r.n}ª tentativa o item QUEBROU e foi destruído!`, { duration: 6000 }); }
    else toast.error(`${r.n} tentativas sem sucesso (gastou ${fmt(r.spent)})`);
  };
  return (
    <div className="space-y-3">
      {!owned && <p className="text-xs text-muted-foreground">Libere o herói para equipar itens.</p>}
      {owned && (
        <>
          <p className="mir-sec">{slotLabel} equipado</p>
          {it ? (
            <ItemCard it={it}>
              <button className={btnP} disabled={it.plus >= MAX_PLUS || s.gold < enhanceCost(it)} onClick={() => {
                if (breakChance(it) && !(s.useProtect && s.protect > 0) && !window.confirm(`Sem Pedra de Proteção: se falhar, ${breakChance(it)}% de chance de QUEBRAR o item para sempre. Continuar?`)) return;
                enhance();
              }}>
                <Hammer className="h-3.5 w-3.5" />
                {it.plus >= MAX_PLUS ? "Máximo" : `Aprimorar +${it.plus + 1} · ${fmt(enhanceCost(it))} · ${enhanceChance(it)}%`}
              </button>
              {it.plus < MAX_PLUS && (
                <div className={`enh-risk ${breakChance(it) ? "is-risk" : ""}`}>
                  <span>Sucesso <b>{enhanceChance(it)}%</b></span>
                  <span>Quebrar ao falhar <b>{breakChance(it)}%</b></span>
                  <label title="Gasta 1 Pedra de Proteção quando o item ia quebrar">
                    <input type="checkbox" checked={s.useProtect} onChange={(e) => store.setUseProtect(e.target.checked)} /> 🛡️ Usar proteção ({s.protect})
                  </label>
                </div>
              )}
              {it.plus < MAX_PLUS && (
                <button className={btnS} disabled={s.gold < enhanceCost(it)} onClick={() => {
                  if (breakChance(it) && !(s.useProtect && s.protect > 0) && !window.confirm(`Sem Pedra de Proteção: cada falha tem ${breakChance(it)}% de chance de QUEBRAR o item para sempre. Continuar?`)) return;
                  enhanceAuto();
                }} title="Tenta até 10 vezes seguidas e para quando conseguir">
                  <RefreshCw className="h-3.5 w-3.5" /> Tentar até conseguir (×10)
                </button>
              )}
              <button className={btnS} onClick={() => { if (!store.unequip(hero, sel)) toast.error("Mochila cheia"); }}>Tirar</button>
            </ItemCard>
          ) : (
            <p className="rounded-xl border border-dashed border-border p-4 text-center text-xs text-muted-foreground">
              Nada equipado em {slotLabel}. Pegue itens na Mochila, na Loja ou abrindo baús.
            </p>
          )}
          {better && (
            <>
              <p className="mir-sec text-emerald-400"><ArrowUp className="mr-1 inline h-3 w-3" />Melhor na mochila</p>
              <ItemCard it={better} cmp={it} cmpLabel={it ? "Verde = melhor que o equipado agora" : undefined}>
                <button className={btnP} onClick={() => { store.equip(hero, better.id); sfx("item"); toast.success(`${better.name} equipado`); }}>
                  <Check className="h-3.5 w-3.5" /> Equipar
                </button>
              </ItemCard>
            </>
          )}
        </>
      )}
      <p className="mir-sec">Habilidades</p>
      <div className="space-y-1.5">
        {def.skills.map((k) => (
          <div key={k.name} className="adv-skill" style={{ ["--hc" as string]: def.color }}>
            <span className="adv-skill-ic">{k.icon}</span>
            <span>
              <b className="text-[12.5px]">{k.name}</b> <small className="text-muted-foreground">· recarga {Math.max(4, k.cd - store.stats(hero).mods.cdr)}s</small>
              <span className="block text-[11.5px] text-muted-foreground">{k.desc}</span>
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Atributos detalhados + bônus de conjunto (estilo MIR4) */
function AttrPane({ store, hero }: { store: AdvStore; hero: HeroId }) {
  const s = store.s;
  if (!s.heroes[hero].owned) return <p className="text-xs text-muted-foreground">Libere o herói para ver os atributos.</p>;
  const st = store.stats(hero);
  const set = setInfo(s, hero);
  const U = upMods(s);
  const t = st.mods;
  const rows: [string, string][] = [
    ["Poder de Combate", st.power.toLocaleString("pt-BR")],
    ["Ataque", fmt(st.atk)], ["Vida", fmt(st.hp)], ["Defesa", fmt(st.def)],
    ["Chance de crítico", `${st.crit.toFixed(1)}%`], ["Ataques por segundo", st.aspd.toFixed(2)],
    ["Dano por segundo (DPS)", fmt(st.dps)], ["Bônus de ouro", `+${st.gold.toFixed(0)}%`],
  ];
  const srcs: [string, string][] = [
    ["Árvore de habilidades", `Atq +${t.atkPct}% · Vida +${t.hpPct}% · Def +${t.defPct}%`],
    ["Mapa de melhorias", `Atq +${U.atk}% · Vida +${U.hp}% · Def +${U.def}%`],
    ["Conjunto de raridade", set.rSet ? `+${set.rSet.pct}% em tudo (${RARITIES[set.rSet.r].name})` : "inativo"],
    ["Conjunto de aprimoramento", set.pSet ? `+${set.pSet.pct}% em tudo (+${set.plusTotal})` : `inativo (+${set.plusTotal})`],
  ];
  return (
    <div className="space-y-3">
      <div className="mir-attr">
        {rows.map(([k, v], i) => (
          <div key={k} className={i === 0 ? "is-cp" : ""}><span>{k}</span><b>{v}</b></div>
        ))}
      </div>

      <p className="mir-sec">Bônus de conjunto</p>
      <div className="grid gap-2 sm:grid-cols-2">
        <div className="mir-setcard">
          <p className="font-bold">Conjunto de raridade</p>
          <p className="text-[11px] text-muted-foreground">Os 7 itens com a mesma raridade (ou maior) dão bônus em ataque, vida e defesa.</p>
          <div className="mt-2 space-y-1">
            {RARITY_SET.map((x) => (
              <div key={x.r} className={`mir-tier ${set.rSet && set.rSet.r >= x.r ? "on" : ""}`} style={{ ["--rc" as string]: RARITIES[x.r].color }}>
                <span>7× {RARITIES[x.r].name}</span><b>+{x.pct}%</b>
              </div>
            ))}
          </div>
          {set.rNext && <p className="mt-2 text-[11px]">Próximo: <b style={{ color: RARITIES[set.rNext.r].color }}>{RARITIES[set.rNext.r].name}</b> — {set.rNextHave}/7 itens</p>}
        </div>
        <div className="mir-setcard">
          <p className="font-bold">Conjunto de aprimoramento</p>
          <p className="text-[11px] text-muted-foreground">Some os + de todos os itens equipados. Quanto mais aprimorado, maior o bônus.</p>
          <div className="mt-2 space-y-1">
            {PLUS_SET.map((x) => (
              <div key={x.plus} className={`mir-tier ${set.plusTotal >= x.plus ? "on" : ""}`} style={{ ["--rc" as string]: "#f3d98c" }}>
                <span>Total +{x.plus}</span><b>+{x.pct}%</b>
              </div>
            ))}
          </div>
          {set.pNext && (
            <>
              <p className="mt-2 text-[11px]">Próximo: total <b>+{set.pNext.plus}</b> — você tem +{set.plusTotal}</p>
              <span className="adv-dmgbar mt-1 block"><span style={{ width: `${Math.min(100, (set.plusTotal / set.pNext.plus) * 100)}%`, background: "#f3d98c" }} /></span>
            </>
          )}
        </div>
      </div>

      <p className="mir-sec">De onde vem o bônus</p>
      <div className="mir-attr">
        {srcs.map(([k, v]) => <div key={k}><span>{k}</span><b className="text-right">{v}</b></div>)}
      </div>
    </div>
  );
}

function TreePane({ store, hero }: { store: AdvStore; hero: HeroId }) {
  const s = store.s;
  const owned = s.heroes[hero].owned;
  const spent = treeSpent(s, hero);
  const pts = pointsLeft(s);
  const learn = (id: string) => {
    const r = store.learn(hero, id);
    if (r === "points") toast.error("Sem pontos. Você ganha 1 por nível e 1 por Chefe do Mapa.");
    else if (r === "tier") toast.error("Gaste mais pontos nas linhas de cima para liberar esta.");
  };
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span>
          Pontos livres: <b className="text-primary">{pts}</b> · gastos em {HEROES[hero].name}: {spent}
        </span>
        <button className={btnS} disabled={!spent || s.gold < unit(s.best) * 20} onClick={() => store.resetTree(hero) ? toast.success("Pontos devolvidos") : toast.error("Ouro insuficiente")}>
          <RotateCcw className="h-3 w-3" /> Refazer · {fmt(unit(s.best) * 20)}
        </button>
      </div>
      {([1, 2, 3] as const).map((tier) => {
        const open = spent >= TIER_REQ[tier];
        return (
          <div key={tier} className={`adv-tier ${open ? "" : "is-locked"}`}>
            <span className="adv-tier-lbl">{tier === 3 ? "Suprema" : `Linha ${tier}`}{!open && ` · ${TIER_REQ[tier]} pts`}</span>
            <div className="flex flex-wrap gap-2">
              {TREE[hero].filter((n) => n.tier === tier).map((n) => {
                const r = s.tree[hero]?.[n.id] ?? 0;
                const can = owned && open && r < n.max && pts > 0;
                return (
                  <button key={n.id} onClick={() => learn(n.id)} className={`adv-node ${r ? "has" : ""} ${r >= n.max ? "max" : ""} ${can ? "can" : ""}`} style={{ ["--hc" as string]: HEROES[hero].color }} title={n.desc}>
                    <span className="adv-node-ic">{n.icon}</span>
                    <span className="min-w-0 text-left">
                      <b className="block truncate text-[12px]">{n.name}</b>
                      <small className="block text-[10.5px] leading-tight text-muted-foreground">{n.desc}</small>
                    </span>
                    <span className="adv-node-rank">{r}/{n.max}</span>
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function LookPane({ store, hero }: { store: AdvStore; hero: HeroId }) {
  const s = store.s;
  const eqd = s.cos.eq[hero] ?? {};
  const kinds: { k: CosKind; label: string }[] = [
    { k: "outfit", label: "Roupas" },
    { k: "head", label: "Acessórios de cabeça" },
    { k: "back", label: "Costas" },
  ];
  if (!s.heroes[hero].owned) return <p className="text-xs text-muted-foreground">Libere o herói para trocar o visual.</p>;
  return (
    <div className="space-y-3">
      {kinds.map(({ k, label }) => {
        const mine = COSMETICS.filter((c) => c.kind === k && s.cos.owned.includes(c.id));
        return (
          <div key={k}>
            <p className="mb-1 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">{label}</p>
            <div className="flex flex-wrap gap-1.5">
              <button className={`adv-cos ${!eqd[k] ? "is-on" : ""}`} onClick={() => store.wearCos(hero, null, k)}>
                <X className="h-3 w-3" /> Padrão
              </button>
              {mine.map((c) => (
                <button key={c.id} className={`adv-cos ${eqd[k] === c.id ? "is-on" : ""}`} style={{ ["--rc" as string]: RARITIES[c.r].color }} onClick={() => store.wearCos(hero, c.id, k)}>
                  <span className="adv-cos-sw" style={{ background: `linear-gradient(135deg, ${c.c1}, ${c.c2})` }} /> {c.name}
                </button>
              ))}
              {!mine.length && <span className="text-[11px] text-muted-foreground">Compre na Loja → Visual.</span>}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function Req({ label, icon, have, need }: { label: string; icon: string; have: number; need: number }) {
  const ok = have >= need;
  return (
    <div>
      <div className="flex justify-between"><span>{icon} {label}</span><b className={ok ? "text-emerald-400" : "text-rose-400"}>{fmt(have)} / {fmt(need)}</b></div>
      <span className="adv-dmgbar mt-0.5 block"><span style={{ width: `${Math.min(100, (have / Math.max(1, need)) * 100)}%`, background: ok ? "#34d399" : "#f87171" }} /></span>
    </div>
  );
}

function AchTab({ store }: { store: AdvStore }) {
  const done = ACHIEVEMENTS.filter((a) => store.s.ach.includes(a.id)).length;
  return (
    <div className="space-y-2 pt-2">
      <p className="text-xs text-muted-foreground">
        Conquistas para a vida toda: {done}/{ACHIEVEMENTS.length} concluídas.
      </p>
      <div className="grid gap-2 sm:grid-cols-2">
        {ACHIEVEMENTS.map((a) => {
          const st = store.achState(a);
          return (
            <div key={a.id} className={`adv-mission ${st.got ? "is-got" : st.done ? "is-done" : ""}`}>
              <span className="adv-mission-ic">{a.icon}</span>
              <span className="min-w-0 flex-1">
                <b className="block text-[13px]">{a.name}</b>
                <small className="block text-[11px] text-muted-foreground">{a.desc} · {a.label}</small>
                <span className="adv-dmgbar mt-1 block"><span style={{ width: `${(st.have / a.goal) * 100}%`, background: st.done ? "#34d399" : "var(--color-primary)" }} /></span>
              </span>
              <button
                className={btnP}
                disabled={!st.done || st.got}
                onClick={() => {
                  const r = store.claimAch(a.id);
                  if (r) {
                    sfx("level");
                    toast.success(`Conquista: ${r.name}! ${r.label}`);
                  }
                }}
              >
                {st.got ? "✓" : <Gift className="h-3.5 w-3.5" />}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function DailyTab({ store }: { store: AdvStore }) {
  const s = store.s;
  return (
    <div className="space-y-2 pt-2">
      <p className="text-xs text-muted-foreground">As missões renovam todo dia à meia-noite.</p>
      {DAILY.map((m) => {
        const have = s.daily[m.key];
        const done = have >= m.goal;
        const got = s.daily.claimed.includes(m.id);
        const shown = m.key === "time" ? `${Math.floor(Math.min(have, m.goal) / 60)}/${m.goal / 60} min` : `${Math.min(have, m.goal)}/${m.goal}`;
        return (
          <div key={m.id} className={`adv-mission ${got ? "is-got" : done ? "is-done" : ""}`}>
            <span className="adv-mission-ic">{got ? "✅" : done ? "🎁" : "📜"}</span>
            <span className="min-w-0 flex-1">
              <b className="block text-[13px]">{m.name}</b>
              <small className="text-[11px] text-muted-foreground">Prêmio: {m.label}</small>
              <span className="adv-dmgbar mt-1 block"><span style={{ width: `${Math.min(100, (have / m.goal) * 100)}%`, background: done ? "#34d399" : "var(--color-primary)" }} /></span>
            </span>
            <span className="w-20 text-right text-xs tabular-nums">{shown}</span>
            <button
              className={btnP}
              disabled={!done || got}
              onClick={() => {
                const r = store.claimDaily(m.id);
                if (r) toast.success(`Missão concluída! ${r.label}`);
              }}
            >
              <Gift className="h-3.5 w-3.5" /> {got ? "Pego" : "Pegar"}
            </button>
          </div>
        );
      })}
    </div>
  );
}

/* ---------------- oficina ---------------- */
const matTxt = (b: CraftBag) => (Object.keys(CRAFT_MATS) as CraftMat[]).filter((k) => b[k] > 0).map((k) => `${CRAFT_MATS[k].icon} ${fmt(b[k])}`).join(" ") || "nada";

function CraftTab({ store, onReveal }: { store: AdvStore; onReveal: (r: Reveal) => void }) {
  const s = store.s;
  const [slot, setSlot] = useState<Slot>("weapon");
  const [cls, setCls] = useState<HeroId>(store.lineup[0] ?? "liss");
  const [r, setR] = useState(2);
  const rc = CRAFT_RECIPES.find((x) => x.r === r)!;
  const gold = craftGold(rc.gold, s.best);
  const weak = store.weakIds(1);
  const go = () => {
    const res = store.craftItem(slot, r, cls);
    if (!res.item) return toast.error(res.err);
    const it = res.item;
    sfx("cube");
    onReveal({ cube: true, title: "Fabricado na Oficina", color: RARITIES[it.r].color, name: it.name, sub: `${RARITIES[it.r].name} · Grau ${ROMAN_GRADE[gradeOf(it.lvl)]} · nível ${it.lvl} · ⚖️ negociável`, it });
  };
  return (
    <div className="space-y-4 pt-2">
      <p className="text-xs text-muted-foreground">Escolha a peça e a raridade e fabrique com materiais. O item sai no nível do seu recorde (fase {s.best}) e pode ser vendido no Mercado.</p>
      <div className="craft-mats">
        {(Object.keys(CRAFT_MATS) as CraftMat[]).map((k) => (
          <div key={k} style={{ ["--rc" as string]: CRAFT_MATS[k].color }}>
            <span>{CRAFT_MATS[k].icon}</span>
            <p><b>{fmt(s.mats[k])}</b> {CRAFT_MATS[k].name}<small>Vem de {CRAFT_MATS[k].from}</small></p>
          </div>
        ))}
      </div>
      <button className={btnS} disabled={!weak.length} onClick={() => { const x = store.salvage(weak); sfx("cube"); toast.success(`${x.n} itens desmontados: ${matTxt(x.got)}`); }}>
        <Hammer className="h-3.5 w-3.5" /> Desmontar {weak.length} itens fracos
      </button>

      <section>
        <p className="mir-sec">Peça</p>
        <div className="flex flex-wrap gap-1.5">
          {SLOTS.map((x) => <button key={x.id} aria-pressed={slot === x.id} className={slot === x.id ? btnP : btnS} onClick={() => setSlot(x.id)}>{x.label}</button>)}
        </div>
        {slot === "weapon" && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {store.owned.map((h) => <button key={h} aria-pressed={cls === h} className={`xi-hero ${cls === h ? "is-on" : ""}`} style={{ ["--hc" as string]: HEROES[h].color }} onClick={() => setCls(h)}>{HEROES[h].name}</button>)}
          </div>
        )}
      </section>

      <section>
        <p className="mir-sec">Receita</p>
        <div className="grid gap-2 sm:grid-cols-2">
          {CRAFT_RECIPES.map((x) => (
            <button key={x.r} aria-pressed={r === x.r} className={`craft-rec ${r === x.r ? "is-on" : ""}`} style={{ ["--rc" as string]: RARITIES[x.r].color }} onClick={() => setR(x.r)}>
              <b>{RARITIES[x.r].name}</b>
              <span>
                {(Object.keys(x.need) as CraftMat[]).filter((k) => x.need[k] > 0).map((k) => (
                  <i key={k} className={s.mats[k] >= x.need[k] ? "ok" : ""}>{CRAFT_MATS[k].icon} {fmt(s.mats[k])}/{x.need[k]}</i>
                ))}
                <i className={s.gold >= craftGold(x.gold, s.best) ? "ok" : ""}>🪙 {fmt(craftGold(x.gold, s.best))}</i>
              </span>
            </button>
          ))}
        </div>
      </section>
      <button className={`${btnP} w-full justify-center`} disabled={!store.canCraftItem(r)} onClick={go}>
        <Anvil className="h-4 w-4" /> {store.canCraftItem(r) ? `Fabricar ${SLOTS.find((x) => x.id === slot)?.label} ${RARITIES[r].name} · ${fmt(gold)} de ouro` : "Faltam materiais ou ouro"}
      </button>
    </div>
  );
}

function MarketTab({ store }: { store: AdvStore }) {
  const { user } = useAuth();
  if (!user) return <p className="p-6 text-center text-xs text-muted-foreground">Entre na sua conta para usar o Mercado.</p>;
  return <Suspense fallback={<p className="p-6 text-center text-xs text-muted-foreground">Abrindo o Mercado…</p>}><MarketModal store={store} me={user.id} inline onClose={() => undefined} /></Suspense>;
}

function OwnerTab({ store }: { store: AdvStore }) {
  const { user } = useAuth();
  const { topRole } = useRoles();
  if (!user || topRole(user.id) !== "owner") return null;
  return <Suspense fallback={<p className="p-6 text-center text-xs text-muted-foreground">Abrindo o painel…</p>}><AdventureOwner store={store} me={user.id} /></Suspense>;
}

function CubeTab({ store, onReveal }: { store: AdvStore; onReveal: (r: Reveal) => void }) {
  const s = store.s;
  const [sel, setSel] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const picked = sel.map((id) => s.inv.find((x) => x.id === id)).filter(Boolean) as Item[];
  const r = picked[0]?.r;
  const list = useMemo(
    () => [...s.inv].filter((x) => !x.lock && (r === undefined || x.r === r) && x.r < NORMAL_MAX_R).sort((a, b) => a.r - b.r || a.slot.localeCompare(b.slot) || b.lvl - a.lvl),
    [s.inv, r, store.ver], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const cost = r !== undefined ? cubeCost(r, s.best) : 0;
  const sameSlot = picked.length === 3 && picked.every((x) => x.slot === picked[0].slot);
  const toggle = (id: string) => {
    sfx("click");
    setSel((l) => (l.includes(id) ? l.filter((x) => x !== id) : l.length >= 3 ? l : [...l, id]));
  };
  const go = () => {
    setBusy(true);
    const res = store.combine(sel);
    if ("fail" in res && res.fail) {
      sfx("defeat");
      setSel([]);
      setTimeout(() => setBusy(false), 500);
      return toast.error(`A fusão falhou: ${res.fail.name} se perdeu`, { description: "Os outros dois itens continuam na mochila." });
    }
    if (!("item" in res) || !res.item) {
      setBusy(false);
      return toast.error(res.err);
    }
    const it = res.item;
    onReveal({ cube: true, title: res.lucky ? "Fusão PERFEITA! (+2 raridades)" : "Cubo de Fusão", color: RARITIES[it.r].color, name: it.name, sub: `${RARITIES[it.r].name} · Grau ${ROMAN_GRADE[gradeOf(it.lvl)]} · nível ${it.lvl}`, it });
    setSel([]);
    setTimeout(() => setBusy(false), 1600);
  };
  return (
    <div className="space-y-3 pt-2">
      <div className="adv-cube">
        <div className="adv-cube-slots">
          {[0, 1, 2].map((i) => (
            <button key={i} className={`adv-cube-slot ${picked[i] ? "has" : ""}`} style={{ ["--rc" as string]: picked[i] ? RARITIES[picked[i].r].color : "transparent" }} onClick={() => picked[i] && toggle(picked[i].id)}>
              {picked[i] ? <ItemIcon it={picked[i]} size={40} /> : <span className="text-xl opacity-30">+</span>}
            </button>
          ))}
        </div>
        <div className={`adv-cube-center ${picked.length === 3 ? "ready" : ""}`}>
          <CubeArt size={96} color={r !== undefined ? RARITIES[Math.min(r + 1, NORMAL_MAX_R)].color : "#a855f7"} spinning={picked.length === 3} />
        </div>
        <div className="adv-cube-info">
          {r === undefined ? (
            <p>Escolha <b>3 itens da mesma raridade</b> para fundir em <b>1 item da raridade seguinte</b>.</p>
          ) : (
            <>
              <p>
                <span style={{ color: RARITIES[r].color }}>{RARITIES[r].name}</span> ×3 → <b style={{ color: RARITIES[r + 1].color }}>{RARITIES[r + 1].name}</b>
              </p>
              <p className={cubeChance(r) < 60 ? "text-rose-300" : ""}>Chance de dar certo: <b>{cubeChance(r)}%</b>{cubeChance(r) < 100 && <small> · se falhar, você perde o pior dos 3</small>}</p>
              <small className="block text-muted-foreground">
                {sameSlot ? `Mesma peça (${SLOTS.find((x) => x.id === picked[0].slot)?.label}): o resultado será dessa peça.` : "Peças diferentes: o resultado é uma peça aleatória."} Nível do resultado = o maior dos 3. {r < 4 ? "5% de chance de fusão perfeita (+2 raridades)." : ""}
              </small>
            </>
          )}
          <button className={`${btnP} mt-2`} disabled={picked.length !== 3 || s.gold < cost || busy} onClick={go}>
            <Box className="h-3.5 w-3.5" /> Fundir {picked.length === 3 && <>· <Coins className="h-3 w-3" /> {fmt(cost)}</>}
          </button>
          <button
            className={`${btnS} mt-2`}
            onClick={() => {
              const n = store.autoCombine(1);
              toast[n ? "success" : "error"](n ? `${n} fusões feitas com itens Comuns e Incomuns fracos` : "Sem trios de itens fracos (ou moedas) para fundir");
              if (n) sfx("cube");
            }}
          >
            Fundir fracos automaticamente
          </button>
        </div>
      </div>
      <p className="text-[11px] text-muted-foreground">Itens com 🔒 não aparecem aqui. {r !== undefined && "Mostrando só itens da mesma raridade."}</p>
      <div className="grid grid-cols-6 gap-1.5 sm:grid-cols-10">
        {list.map((x) => (
          <ItemTile key={x.id} it={x} active={sel.includes(x.id)} onClick={() => toggle(x.id)} />
        ))}
        {!list.length && <p className="col-span-full text-xs text-muted-foreground">Nenhum item disponível.</p>}
      </div>
    </div>
  );
}

function UpgradesTab({ store }: { store: AdvStore }) {
  const s = store.s;
  const total = upTotal(s);
  const um = upMods(s);
  const rows = [0, 1, 2, 3];
  return (
    <div className="space-y-3 pt-2">
      <p className="text-xs text-muted-foreground">
        Melhorias permanentes para <b>todos os heróis</b>, compradas com moedas. Cada linha libera quando você tiver comprado níveis suficientes nas de cima.
        Total: <b className="text-primary">{total}</b> níveis · Ataque +{um.atk}% · Vida +{um.hp}% · Defesa +{um.def}%
      </p>
      <div className="adv-upmap">
        {rows.map((row) => {
          const open = total >= UPGRADE_ROW_REQ[row];
          return (
            <div key={row} className={`adv-uprow ${open ? "" : "is-locked"}`}>
              {!open && <span className="adv-uprow-lock"><Lock className="h-3 w-3" /> {UPGRADE_ROW_REQ[row]} níveis no total</span>}
              {UPGRADES.filter((u) => u.row === row).map((u) => {
                const lv = s.up[u.id] ?? 0;
                const cost = upgradeCost(u, lv);
                const can = upgradeOpen(s, u) && lv < u.max && s.gold >= cost;
                return (
                  <button
                    key={u.id}
                    className={`adv-upnode ${lv ? "has" : ""} ${lv >= u.max ? "max" : ""} ${can ? "can" : ""}`}
                    disabled={!upgradeOpen(s, u) || lv >= u.max}
                    onClick={() => {
                      const r = store.buyUpgrade(u.id);
                      if (r === "gold") toast.error("Moedas insuficientes");
                    }}
                    title={`${u.name}: ${u.desc} por nível`}
                  >
                    <span className="adv-upnode-ic">{u.icon}</span>
                    <b>{u.name}</b>
                    <small>{u.desc}</small>
                    <span className="adv-upnode-lv">{lv}/{u.max}</span>
                    <span className="adv-dmgbar"><span style={{ width: `${(lv / u.max) * 100}%`, background: "var(--color-primary)" }} /></span>
                    <span className="adv-upnode-cost">{lv >= u.max ? "Máximo" : <><Coins className="inline h-3 w-3" /> {fmt(cost)}</>}</span>
                  </button>
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ---------------- perfil ---------------- */
function ProfileTab({ store }: { store: AdvStore }) {
  const s = store.s;
  const totalDps = s.party.reduce((a, h) => a + store.stats(h).dps, 0);
  const hrs = Math.floor(s.rec.time / 3600), mins = Math.floor((s.rec.time % 3600) / 60);
  const cards = [
    { icon: Flame, k: "DPS do grupo", v: fmt(totalDps) },
    { icon: Star, k: "Poder", v: fmt(store.power) },
    { icon: Swords, k: "Monstros", v: fmt(s.total) },
    { icon: Crown, k: "Chefes de mapa", v: fmt(s.rec.mapBosses) },
    { icon: Sparkles, k: "Elites", v: fmt(s.rec.elites) },
    { icon: Skull, k: "Derrotas", v: fmt(s.rec.wipes) },
    { icon: MapPin, k: "Melhor fase", v: String(s.best) },
    { icon: Timer, k: "Tempo jogando", v: `${hrs}h ${mins}m` },
  ];
  const maxDmg = Math.max(1, ...HERO_IDS.map((h) => s.rec.dmg[h] ?? 0));
  return (
    <div className="space-y-4 pt-2">
      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
        {cards.map((x) => (
          <div key={x.k} className="rounded-lg border border-border bg-card/60 p-2">
            <p className="flex items-center gap-1 text-[10.5px] text-muted-foreground"><x.icon className="h-3 w-3" /> {x.k}</p>
            <p className="text-sm font-bold tabular-nums">{x.v}</p>
          </div>
        ))}
      </div>
      <div className="space-y-2">
        {HERO_IDS.filter((h) => s.heroes[h].owned).map((h) => {
          const d = HEROES[h];
          const st = store.stats(h);
          const lk = lookOf(s, h);
          return (
            <div key={h} className="adv-prof" style={{ ["--hc" as string]: d.color }}>
              <div className="adv-prof-fig"><HeroSprite id={h} pose="idle" weapon={lk.weapon} wr={lk.wr} look={lk.look} /></div>
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-2 text-sm font-bold">
                  <span style={{ color: d.color }}>{d.name}</span>
                  <small className="font-normal text-muted-foreground">{d.cls}</small>
                  {!s.party.includes(h) && <small className="rounded bg-muted px-1.5 text-[10px]">reserva</small>}
                  <span className="ml-auto text-xs text-[#ff8a3d]"><Flame className="inline h-3 w-3" /> {fmt(st.dps)} DPS</span>
                </p>
                <div className="mt-1 grid grid-cols-3 gap-x-3 gap-y-0.5 text-[11px] sm:grid-cols-6">
                  <span>⚔️ {fmt(st.atk)}</span>
                  <span>❤️ {fmt(st.hp)}</span>
                  <span>🛡️ {fmt(st.def)}</span>
                  <span>🎯 {st.crit.toFixed(0)}%</span>
                  <span>⚡ {st.aspd.toFixed(2)}/s</span>
                  <span>💪 {fmt(st.power)}</span>
                </div>
                <div className="mt-1.5 flex items-center gap-2 text-[10.5px] text-muted-foreground">
                  <span className="w-28 shrink-0">Dano total {fmt(s.rec.dmg[h] ?? 0)}</span>
                  <span className="adv-dmgbar"><span style={{ width: `${((s.rec.dmg[h] ?? 0) / maxDmg) * 100}%`, background: d.color }} /></span>
                  <span className="shrink-0">Maior golpe {fmt(s.rec.best[h] ?? 0)}</span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ---------------- mochila ---------------- */
function BagTab({ store, onReveal }: { store: AdvStore; onReveal: (r: Reveal) => void }) {
  const s = store.s;
  const [sel, setSel] = useState<string | null>(null);
  const [multi, setMulti] = useState(false);
  const [picks, setPicks] = useState<string[]>([]);
  const pickSet = new Set(picks);
  const pickGold = s.inv.filter((x) => pickSet.has(x.id) && !x.lock).reduce((a, x) => a + sellPrice(x), 0);
  const selectRarity = (r: number) => setPicks((p) => Array.from(new Set([...p, ...s.inv.filter((x) => x.r === r && !x.lock).map((x) => x.id)])));
  const it = s.inv.find((x) => x.id === sel) ?? null;
  const sorted = useMemo(() => [...s.inv].sort((a, b) => b.r - a.r || itemScore(b) - itemScore(a)), [s.inv, store.ver]); // eslint-disable-line react-hooks/exhaustive-deps
  const user = it ? bestUser(store, it) : null;
  const users = it ? store.owned.filter((h) => store.canUse(h, it)) : [];

  const open = (k: ChestKind) => {
    const got = store.openChest(k);
    if (!got) return toast.error("Mochila cheia! Venda alguns itens.");
    onReveal({ kind: k, title: CHESTS[k].name, color: RARITIES[got.r].color, name: got.name, sub: `${RARITIES[got.r].name} · ${SLOTS.find((x) => x.id === got.slot)?.label}${got.cls ? ` de ${HEROES[got.cls].cls}` : ""} · nível ${got.lvl}`, it: got });
    setSel(got.id);
  };

  return (
    <div className="space-y-4 pt-2">
      <div className="flex flex-wrap gap-2">
        {(Object.keys(CHESTS) as ChestKind[]).map((k) =>
          s.chests[k] > 0 ? (
            <button key={k} onClick={() => open(k)} className="adv-chest" style={{ ["--cc" as string]: CHESTS[k].color }}>
              <ChestArt kind={k} size={24} /> {CHESTS[k].name} <b>×{s.chests[k]}</b>
            </button>
          ) : null,
        )}
        <span className="flex items-center gap-1 rounded-lg border border-border px-2.5 py-1.5 text-xs">
          <FlaskConical className="h-3.5 w-3.5 text-[#ff7ac6]" /> {s.potions} poções
        </span>
        <label className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-border px-2.5 py-1.5 text-xs">
          <input type="checkbox" checked={s.autoPot} onChange={(e) => store.setAutoPot(e.target.checked)} /> Usar poção sozinho
        </label>
        <label className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-border px-2.5 py-1.5 text-xs" title="Sempre que pegar um item melhor, ele é equipado sozinho">
          <input type="checkbox" checked={s.autoEq} onChange={(e) => store.setAutoEq(e.target.checked)} /> Equipar melhores sozinho
        </label>
        <label className="flex items-center gap-1.5 rounded-lg border border-border px-2.5 py-1.5 text-xs" title="Itens piores que os equipados são vendidos na hora, sem ocupar a mochila">
          Venda automática
          <select className="rounded bg-muted px-1 py-0.5 text-xs" value={s.autoSell} onChange={(e) => store.setAutoSell(Number(e.target.value))}>
            <option value={-1}>Desligada</option>
            <option value={0}>Comum</option>
            <option value={1}>Até Incomum</option>
            <option value={2}>Até Raro</option>
          </select>
        </label>
      </div>

      <div className="grid gap-4 md:grid-cols-[1fr_270px]">
        <div>
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
            <span className="flex items-center gap-2">
              <span className={s.inv.length >= store.bagMax - 5 ? "font-bold text-rose-400" : ""}>{s.inv.length}/{store.bagMax} itens</span>
              {(s.bagExtra ?? 0) < BAG_MAX_EXTRA && (
                <button className={btnS} disabled={s.gold < bagCost(s.bagExtra ?? 0, s.best)} onClick={() => { const r = store.buyBag(); if (r === "ok") { sfx("coin"); toast.success(`Mochila maior: agora cabem ${store.bagMax} itens`); } else toast.error("Ouro insuficiente"); }} title="Comprar mais espaço na mochila">
                  <Backpack className="h-3.5 w-3.5" /> +{BAG_STEP} espaços · {fmt(bagCost(s.bagExtra ?? 0, s.best))}
                </button>
              )}
            </span>
            <span className="flex gap-1.5">
              <button className={btnS} onClick={() => { const n = store.autoEquip(); toast.success(n ? `${n} item(ns) melhores equipados` : "Todos já estão com o melhor"); }}>
                <Wand2 className="h-3.5 w-3.5" /> Equipar melhores
              </button>
              <button className={btnS} onClick={() => { const r = store.sellJunk(1); toast.success(r.n ? `Vendeu ${r.n} itens por ${fmt(r.g)} de ouro` : "Nada para vender"); setSel(null); }}>
                <Trash2 className="h-3.5 w-3.5" /> Vender fracos
              </button>
              <button className={btnS} title="Desmonta itens Comuns e Incomuns piores que os equipados" onClick={() => { const r = store.salvage(store.weakIds(1)); toast[r.n ? "success" : "error"](r.n ? `${r.n} itens desmontados: ${matTxt(r.got)}` : "Nada para desmontar"); setSel(null); }}>
                <Hammer className="h-3.5 w-3.5" /> Desmontar fracos
              </button>
            </span>
          </div>
          <div className="mb-2 flex flex-wrap items-center gap-1.5">
            <button className={multi ? btnP : btnS} onClick={() => { setMulti((m) => !m); setPicks([]); }}>
              <Check className="h-3.5 w-3.5" /> {multi ? "Selecionando…" : "Selecionar vários"}
            </button>
            {multi && (
              <>
                {RARITIES.map((r, i) =>
                  s.inv.some((x) => x.r === i && !x.lock) ? (
                    <button key={i} className="adv-rpick" style={{ ["--rc" as string]: r.color }} onClick={() => selectRarity(i)}>
                      + {r.name}
                    </button>
                  ) : null,
                )}
                <button className={btnS} onClick={() => setPicks(s.inv.filter((x) => !x.lock).map((x) => x.id))}>Todos</button>
                <button className={btnS} onClick={() => setPicks([])}>Limpar</button>
                <button
                  className={`${btn} bg-rose-500 text-white hover:opacity-90`}
                  disabled={!picks.length}
                  onClick={() => {
                    const r = store.sellMany(picks);
                    setPicks([]);
                    setSel(null);
                    sfx("coin");
                    toast.success(`Vendeu ${r.n} itens por ${fmt(r.g)} de ouro`);
                  }}
                >
                  <Trash2 className="h-3.5 w-3.5" /> Vender {picks.length} · {fmt(pickGold)}
                </button>
                <button className={btnS} disabled={!picks.length} onClick={() => { const r = store.salvage(picks); setPicks([]); setSel(null); sfx("cube"); toast.success(`${r.n} itens desmontados: ${matTxt(r.got)}`); }}>
                  <Hammer className="h-3.5 w-3.5" /> Desmontar {picks.length}
                </button>
              </>
            )}
          </div>
          <div className="grid grid-cols-6 gap-1.5 sm:grid-cols-8">
            {sorted.map((x) => (
              <span key={x.id} className={`relative ${multi && pickSet.has(x.id) ? "adv-picked" : ""}`}>
                <ItemTile
                  it={x}
                  active={!multi && x.id === sel}
                  onClick={() => {
                    if (multi) {
                      if (x.lock) return toast("Item protegido 🔒 (destrave para vender)");
                      setPicks((p) => (p.includes(x.id) ? p.filter((y) => y !== x.id) : [...p, x.id]));
                    } else setSel(x.id);
                  }}
                />
              </span>
            ))}
            {Array.from({ length: Math.max(0, 16 - sorted.length) }, (_, i) => (
              <div key={i} className="adv-tile adv-tile-empty" />
            ))}
          </div>
        </div>
        <div>
          {it ? (
            <ItemCard it={it} cmp={user ? s.heroes[user].eq[it.slot] ?? null : null} cmpLabel={user ? `Comparado com o de ${HEROES[user].name}` : `Libere ${it.cls ? HEROES[it.cls].name : "um herói"} para usar`}>
              {users.map((h) => (
                <button key={h} className={btnP} onClick={() => { store.equip(h, it.id); setSel(null); toast.success(`${HEROES[h].name} equipou ${it.name}`); }}>
                  Equipar em {HEROES[h].name}
                </button>
              ))}
              <button className={btnS} disabled={it.lock} onClick={() => { const g = store.sell(it.id); setSel(null); toast(`Vendido por ${fmt(g)} de ouro`); }}>
                Vender · {fmt(sellPrice(it))}
              </button>
              <button className={btnS} disabled={it.lock} onClick={() => { const r = store.salvage([it.id]); setSel(null); sfx("cube"); toast.success(`Desmontado: ${matTxt(r.got)}`); }}>
                Desmontar · {matTxt(salvageOf(it))}
              </button>
              <button className={btnS} onClick={() => store.toggleLock(it.id)} title="Protegido não é vendido nem usado no cubo">
                {it.lock ? <><LockOpen className="h-3.5 w-3.5" /> Destravar</> : <><Lock className="h-3.5 w-3.5" /> Proteger</>}
              </button>
            </ItemCard>
          ) : (
            <p className="rounded-xl border border-dashed border-border p-4 text-center text-xs text-muted-foreground">
              Clique num item para ver os detalhes. Armas são de uma classe (o rostinho no canto mostra de quem).
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

/* ---------------- loja ---------------- */
function Odds({ k }: { k: ChestKind }) {
  const o = chestOdds(k);
  return (
    <span className="adv-odds" title={o.map((v, i) => (v > 0 ? `${RARITIES[i].name}: ${v.toFixed(v < 1 ? 2 : 1)}%` : "")).filter(Boolean).join("\n")}>
      {o.map((v, i) => (v > 0 ? <i key={i} style={{ flexGrow: Math.max(v, 1.5), background: RARITIES[i].color }} /> : null))}
    </span>
  );
}

function ShopTab({ store, onReveal }: { store: AdvStore; onReveal: (r: Reveal) => void }) {
  const s = store.s;
  const [sel, setSel] = useState<string | null>(null);
  const [part, setPart] = useState<"items" | "boxes" | "look" | "skins" | "special">("boxes");
  const [skinHero, setSkinHero] = useState<HeroId>(store.lineup[0] ?? "liss");
  const it = s.shop.items.find((x) => x.id === sel) ?? null;
  const pp = potionPrice(s.best);
  const left = Math.max(0, 10 * 60 * 1000 - (Date.now() - s.shop.at));
  const user = it ? bestUser(store, it) : null;
  const boxPrice = unit(s.best) * 40;

  const buyOpen = (k: ChestKind) => {
    if (!store.buyChest(k)) return toast.error("Ouro insuficiente");
    const got = store.openChest(k);
    if (!got) return toast("Mochila cheia: a caixa foi guardada na mochila.");
    onReveal({ kind: k, title: CHESTS[k].name, color: RARITIES[got.r].color, name: got.name, sub: `${RARITIES[got.r].name} · ${SLOTS.find((x) => x.id === got.slot)?.label}${got.cls ? ` de ${HEROES[got.cls].cls}` : ""} · nível ${got.lvl}`, it: got });
  };

  return (
    <div className="space-y-4 pt-2">
      <div className="adv-seg">
        <button className={part === "boxes" ? "on" : ""} onClick={() => setPart("boxes")}>Caixas</button>
        <button className={part === "items" ? "on" : ""} onClick={() => setPart("items")}>Ferreiro</button>
        <button className={part === "skins" ? "on" : ""} onClick={() => setPart("skins")}>✨ Skins</button>
        <button className={part === "look" ? "on" : ""} onClick={() => setPart("look")}>Acessórios</button>
        <button className={part === "special" ? "on" : ""} onClick={() => setPart("special")}>Especiais</button>
      </div>

      {part === "skins" && (
        <section className="space-y-3">
          <div className="flex flex-wrap gap-1.5">
            {HERO_IDS.map((h) => (
              <button key={h} className={`xi-hero ${skinHero === h ? "is-on" : ""}`} style={{ ["--hc" as string]: HEROES[h].color }} onClick={() => setSkinHero(h)}>
                {HEROES[h].name}
              </button>
            ))}
          </div>
          <p className="text-[11.5px] text-muted-foreground">Cada herói tem skins próprias: muda a roupa, o acessório da cabeça, as costas e algumas têm aura brilhante. Ao comprar, já veste.</p>
          <div className="shop-skins">
            {HERO_SKINS.filter((k) => k.hero === skinHero).map((k) => {
              const have = s.cos.owned.includes(k.id);
              const on = s.cos.eq[k.hero]?.skin === k.id;
              const price = skinPrice(k);
              return (
                <div key={k.id} className={`shop-skin ${on ? "is-on" : ""}`} style={{ ["--rc" as string]: RARITIES[k.r].color }}>
                  <span className="shop-skin-r">{RARITIES[k.r].name}</span>
                  <span className="shop-skin-fig">
                    <HeroSprite id={k.hero} pose="idle" look={{ o1: k.o1, o2: k.o2, head: k.head, hc1: k.hc1, hc2: k.hc2, back: k.back, bc1: k.bc1, bc2: k.bc2, aura: k.aura }} weapon={RARITIES[k.r].color} wr={k.r} />
                  </span>
                  <b style={{ color: RARITIES[k.r].color }}>{k.name}</b>
                  <small className="text-muted-foreground">{HEROES[k.hero].name}{k.aura ? " · com aura" : ""}</small>
                  {have ? (
                    <button className={on ? btnS : btnP} onClick={() => { store.wearCos(k.hero, on ? null : k.id, "skin"); sfx("item"); }}>
                      {on ? "Tirar skin" : "Vestir"}
                    </button>
                  ) : (
                    k.exclusive ? (
                      <span className="shop-skin-excl">💖 Só para quem apoia o site</span>
                    ) : (
                    <button className={btnP} disabled={s.gold < price || !s.heroes[k.hero].owned} onClick={() => { if (store.buySkin(k.id)) { sfx("legend"); toast.success(`${k.name} comprada e vestida!`); } else toast.error("Ouro insuficiente"); }}>
                      <Coins className="h-3 w-3" /> {fmt(price)}
                    </button>
                    )
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {part === "special" && (
        <section className="space-y-2">
          <div className="adv-shop-row">
            <span>🎒 Mochila maior <small>+{BAG_STEP} espaços ({store.bagMax} agora{(s.bagExtra ?? 0) >= BAG_MAX_EXTRA ? " · máximo" : ""})</small></span>
            <button className={btnP} disabled={(s.bagExtra ?? 0) >= BAG_MAX_EXTRA || s.gold < bagCost(s.bagExtra ?? 0, s.best)} onClick={() => { const r = store.buyBag(); if (r === "ok") { sfx("coin"); toast.success(`Agora cabem ${store.bagMax} itens`); } else toast.error(r === "max" ? "Mochila no máximo" : "Ouro insuficiente"); }}>
              <Coins className="h-3 w-3" /> {(s.bagExtra ?? 0) >= BAG_MAX_EXTRA ? "Máximo" : fmt(bagCost(s.bagExtra ?? 0, s.best))}
            </button>
          </div>
          {([
            ["tickets", "📜 10 Pergaminhos de Invocação", "para invocar pets"],
            ["xp", "✨ Poção de Experiência", "ganha metade de um nível na hora"],
            ["mats", "🧺 Cesta de Materiais", "20 Minérios e 3 Cristais para a Oficina"],
            ["protect", `🛡️ Pedra de Proteção (você tem ${s.protect})`, "evita que o item quebre ao falhar o aprimoramento (+5 ou mais)"],
          ] as const).map(([k, name, desc]) => (
            <div key={k} className="adv-shop-row">
              <span>{name} <small>{desc}</small></span>
              <button className={btnP} disabled={s.gold < store.specialPrice(k)} onClick={() => { if (store.buySpecial(k)) { sfx("coin"); toast.success("Comprado!"); } else toast.error("Ouro insuficiente"); }}>
                <Coins className="h-3 w-3" /> {fmt(store.specialPrice(k))}
              </button>
            </div>
          ))}
        </section>
      )}

      {part === "boxes" && (
        <section className="space-y-2">
          <div className="adv-shop-row">
            <span>🧪 Poção de Cura <small>cura 45% do herói mais ferido</small></span>
            <span className="flex gap-1">
              <button className={btnS} disabled={s.gold < pp} onClick={() => store.buyPotions(1) || toast.error("Ouro insuficiente")}>×1 · {fmt(pp)}</button>
              <button className={btnS} disabled={s.gold < pp * 5} onClick={() => store.buyPotions(5) || toast.error("Ouro insuficiente")}>×5 · {fmt(pp * 5)}</button>
            </span>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            {(["c", "f", "r", "e", "d", "m"] as ChestKind[]).map((k) => (
              <div key={k} className="adv-box" style={{ ["--cc" as string]: CHESTS[k].color }}>
                <div className="flex items-center gap-2">
                  <span className="adv-box-ic"><ChestArt kind={k} size={34} /></span>
                  <span className="min-w-0">
                    <b className="block text-[13px]">{CHESTS[k].name}</b>
                    <small className="text-[10.5px] text-muted-foreground">Mínimo {RARITIES[CHESTS[k].minR].name} · passe o mouse nas cores para ver as chances</small>
                  </span>
                </div>
                <Odds k={k} />
                <div className="flex gap-1.5">
                  <button className={btnP} disabled={s.gold < chestPrice(k, s.best)} onClick={() => buyOpen(k)}>
                    Abrir · <Coins className="h-3 w-3" /> {fmt(chestPrice(k, s.best))}
                  </button>
                  <button className={btnS} disabled={s.gold < chestPrice(k, s.best)} onClick={() => store.buyChest(k) ? toast.success("Guardado na mochila") : toast.error("Ouro insuficiente")}>
                    Guardar
                  </button>
                </div>
              </div>
            ))}
            <div className="adv-box" style={{ ["--cc" as string]: "#ff7ac6" }}>
              <div className="flex items-center gap-2">
                <span className="adv-box-ic">👗</span>
                <span>
                  <b className="block text-[13px]">Caixa de Visual</b>
                  <small className="text-[10.5px] text-muted-foreground">Uma roupa ou acessório que você ainda não tem</small>
                </span>
              </div>
              <span className="adv-odds">{RARITIES.slice(1).map((r, i) => <i key={i} style={{ flexGrow: r.w, background: r.color }} />)}</span>
              <button
                className={btnP}
                disabled={s.gold < boxPrice || s.cos.owned.length >= COSMETICS.length}
                onClick={() => {
                  const c = store.openCosBox();
                  if (!c) return toast.error(s.cos.owned.length >= COSMETICS.length ? "Você já tem todos!" : "Ouro insuficiente");
                  onReveal({ title: "Caixa de Visual", color: RARITIES[c.r].color, name: c.name, sub: `${RARITIES[c.r].name} · troque em Heróis → Visual`, cos: c });
                }}
              >
                Abrir · <Coins className="h-3 w-3" /> {fmt(boxPrice)}
              </button>
            </div>
          </div>
        </section>
      )}

      {part === "items" && (
        <section>
          <div className="mb-2 flex items-center justify-between">
            <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Novos itens em {Math.ceil(left / 60000)} min</h4>
            <button className={btnS} disabled={s.gold < unit(s.best) * 5} onClick={() => store.rerollShop() || toast.error("Ouro insuficiente")}>
              <RefreshCw className="h-3.5 w-3.5" /> Trocar · {fmt(unit(s.best) * 5)}
            </button>
          </div>
          <div className="grid gap-4 md:grid-cols-[1fr_260px]">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {s.shop.items.map((x) => (
                <button key={x.id} onClick={() => setSel(x.id)} className={`adv-offer ${sel === x.id ? "is-active" : ""}`} style={{ ["--rc" as string]: RARITIES[x.r].color }}>
                  <ItemTile it={x} />
                  <span className="line-clamp-2 text-[11px] font-semibold" style={{ color: RARITIES[x.r].color }}>{x.name}</span>
                  <span className="text-[10px] text-muted-foreground">{RARITIES[x.r].name}{x.cls ? ` · ${HEROES[x.cls].cls}` : ""}</span>
                  <span className="flex items-center gap-1 text-[11px] font-bold text-[#ffd34d]"><Coins className="h-3 w-3" /> {fmt(store.offerPrice(x))}</span>
                </button>
              ))}
              {!s.shop.items.length && <p className="col-span-full text-xs text-muted-foreground">Esgotado! Volte depois ou troque o estoque.</p>}
            </div>
            {it ? (
              <ItemCard it={it} cmp={user ? s.heroes[user].eq[it.slot] ?? null : null} cmpLabel={user ? `Comparado com o de ${HEROES[user].name}` : undefined}>
                <button
                  className={btnP}
                  disabled={s.gold < store.offerPrice(it)}
                  onClick={() => {
                    if (store.buyOffer(it.id)) { toast.success(`${it.name} foi para a mochila`); setSel(null); }
                    else toast.error("Ouro insuficiente ou mochila cheia");
                  }}
                >
                  Comprar · {fmt(store.offerPrice(it))}
                </button>
              </ItemCard>
            ) : (
              <p className="rounded-xl border border-dashed border-border p-4 text-center text-xs text-muted-foreground">Clique num item para comparar com o equipado.</p>
            )}
          </div>
        </section>
      )}

      {part === "look" && (
        <section className="grid gap-2 sm:grid-cols-2">
          {COSMETICS.map((c) => {
            const have = s.cos.owned.includes(c.id);
            const price = cosPrice(c);
            return (
              <div key={c.id} className="adv-shop-row" style={{ borderColor: RARITIES[c.r].color + "66" }}>
                <span className="flex items-center gap-2">
                  <span className="adv-cos-prev">
                    <HeroSprite id="liss" pose="idle" look={{ o1: c.kind === "outfit" ? c.c1 : undefined, o2: c.kind === "outfit" ? c.c2 : undefined, head: c.kind === "head" ? c.id : undefined, hc1: c.c1, hc2: c.c2, back: c.kind === "back" ? c.id : undefined, bc1: c.c1, bc2: c.c2 }} />
                  </span>
                  <span>
                    <span style={{ color: RARITIES[c.r].color }}>{c.name}</span>
                    <small>{RARITIES[c.r].name} · {c.kind === "outfit" ? "Roupa" : c.kind === "head" ? "Cabeça" : "Costas"}</small>
                  </span>
                </span>
                {have ? (
                  <span className="text-xs font-bold text-emerald-400"><Check className="inline h-3.5 w-3.5" /> Seu</span>
                ) : (
                  <button className={btnS} disabled={s.gold < price} onClick={() => store.buyCos(c.id) ? toast.success(`${c.name} comprado! Vista em Heróis → Visual`) : toast.error("Ouro insuficiente")}>
                    <Coins className="h-3 w-3 text-[#ffd34d]" /> {fmt(price)}
                  </button>
                )}
              </div>
            );
          })}
        </section>
      )}
    </div>
  );
}

/* ---------------- mapa ---------------- */
function MapTab({ store, onDone }: { store: AdvStore; onDone: () => void }) {
  const s = store.s;
  const cycles = Math.floor((s.best - 1) / (STAGES_PER_SCENARIO * SCENARIOS.length)) + 1;
  const list = Array.from({ length: cycles * SCENARIOS.length }, (_, i) => i).filter((i) => i * STAGES_PER_SCENARIO + 1 <= s.best + STAGES_PER_SCENARIO * 2);

  return (
    <div className="space-y-3 pt-2">
      <div className="adv-seg">
        <button className={s.mode === "advance" ? "on" : ""} onClick={() => store.setMode("advance")}>➡️ Avançar</button>
        <button className={s.mode === "stage" ? "on" : ""} onClick={() => store.setMode("stage")}>🔂 Repetir fase</button>
        <button className={s.mode === "map" ? "on" : ""} onClick={() => store.setMode("map")}>🔁 Repetir mapa</button>
      </div>
      <p className="text-[11px] text-muted-foreground">
        {s.mode === "advance" ? "Depois de vencer o chefe, o grupo vai para a próxima fase." : s.mode === "stage" ? "O grupo fica farmando esta fase sem parar." : "Depois do Chefe do Mapa, o grupo volta para a 1ª fase do mesmo mapa e repete tudo."}
      </p>
      <p className="text-[11px] text-muted-foreground">
        {SCENARIOS.length} mapas × {STAGES_PER_SCENARIO} fases. A última fase de cada mapa tem o <b>Chefe do Mapa</b> 👹: muito mais forte, com golpe em área. Vencer dá Baú de Prata e 1 ponto de habilidade.
      </p>
      <div className="grid gap-2 sm:grid-cols-2">
        {list.map((i) => {
          const sc = SCENARIOS[i % SCENARIOS.length];
          const first = i * STAGES_PER_SCENARIO + 1;
          const lastS = first + STAGES_PER_SCENARIO - 1;
          const open = first <= s.best;
          const here = s.stage >= first && s.stage <= lastS;
          const done = s.best > lastS;
          const cyc = Math.floor(i / SCENARIOS.length);
          return (
            <div
              key={i}
              className={`adv-map ${here ? "is-here" : ""} ${open ? "" : "is-locked"}`}
              style={{ background: `linear-gradient(120deg, ${sc.sky[0]}, ${sc.sky[1]})`, ["--deco" as string]: sc.decoColor }}
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-bold text-white">
                  {sc.emoji} {sc.name}{cyc ? ` ${["", "II", "III", "IV", "V", "VI"][cyc] ?? cyc + 1}` : ""} {done && <span title="Concluído">✅</span>}
                </p>
                <span className="text-[11px] text-white/70">Fases {first}–{lastS}</span>
              </div>
              <p className="mt-0.5 text-[11px] text-white/70">
                👹 {sc.boss.name} · poder sugerido{" "}
                <b className={store.power >= recPower(lastS) ? "text-emerald-300" : "text-rose-300"}>{fmt(recPower(lastS))}</b>
              </p>
              <div className="mt-2 flex flex-wrap gap-1">
                {open ? (
                  Array.from({ length: STAGES_PER_SCENARIO }, (_, k) => first + k).map((n) => (
                    <button
                      key={n}
                      disabled={n > s.best}
                      onClick={() => { store.travel(n); onDone(); toast(`Indo para a fase ${n}…`); }}
                      className={`adv-map-stage ${n === s.stage ? "is-on" : ""} ${n === lastS ? "is-boss" : ""}`}
                    >
                      {n === s.stage ? <MapPin className="h-3 w-3" /> : n === lastS ? "👹" : n}
                    </button>
                  ))
                ) : (
                  <span className="flex items-center gap-1 text-[11px] text-white/70"><Lock className="h-3 w-3" /> Vença o Chefe do Mapa anterior</span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}


function agoTxt(iso: string) {
  const m = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (m < 1) return "agora";
  if (m < 60) return `há ${m} min`;
  const h = Math.round(m / 60);
  return h < 24 ? `há ${h} h` : `há ${Math.round(h / 24)} d`;
}

/** Mural da guilda: tudo de raro que o pessoal pegou */
function FeedTab() {
  const { list, loaded } = useFeed();
  const [f, setF] = useState<"all" | "item" | "pet" | "top">("all");
  const rows = list.filter((r) => (f === "all" ? true : f === "top" ? (r.kind === "item" ? r.rarity >= 5 : r.rarity >= 4) : r.kind === f));
  return (
    <div className="space-y-3 pt-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">
          Quando alguém da guilda pega item <b style={{ color: RARITIES[4].color }}>Lendário</b> ou melhor, ou pet <b style={{ color: PET_RARITIES[3].color }}>Épico</b> ou melhor, aparece aqui e passa na tela de todo mundo.
        </p>
        <div className="adv-seg">
          {([["all", "Tudo"], ["item", "Itens"], ["pet", "Pets"], ["top", "Só os raríssimos"]] as const).map(([k, l]) => (
            <button key={k} className={f === k ? "on" : ""} onClick={() => setF(k)}>{l}</button>
          ))}
        </div>
      </div>
      {!loaded ? (
        <p className="text-xs text-muted-foreground">Carregando…</p>
      ) : !rows.length ? (
        <p className="rounded-xl border border-dashed border-border p-6 text-center text-xs text-muted-foreground">Ninguém pegou nada raro ainda. Seja o primeiro!</p>
      ) : (
        <div className="mfeed-list">
          {rows.map((r) => {
            const rar = r.kind === "pet" ? PET_RARITIES[r.rarity] : RARITIES[r.rarity];
            return (
              <div key={r.id} className="mfeed-row" style={{ ["--rc" as string]: rar?.color ?? "#fb923c" }}>
                <Avatar url={r.avatar ?? undefined} nome={r.nome ?? "Membro"} className="h-8 w-8" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[12.5px]">
                    <b>{r.nome}</b> obteve {r.kind === "pet" ? "o pet " : ""}<b style={{ color: rar?.color }}>[{r.name}]</b>
                  </p>
                  <p className="text-[10.5px] text-muted-foreground">{rar?.name} · {SOURCE_LABEL[r.source]} · {agoTxt(r.created_at)}</p>
                </div>
                <span className="mfeed-gem">{r.kind === "pet" ? "🐾" : "✦"}</span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
