import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Coins, FlaskConical, Hammer, Lock, RefreshCw, Shield, Sparkles, Swords, Heart, Zap, Crosshair, Wand2, Trash2, MapPin, Check, UserPlus } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  BAG_SIZE, CHESTS, HEROES, HERO_IDS, MAX_PLUS, RARITIES, SCENARIOS, SLOTS, STAGES_PER_SCENARIO,
  chestPrice, eff, enhanceChance, enhanceCost, fmt, itemScore, partySize, potionPrice, recruitPrice, sellPrice, unit,
  type AdvStore, type ChestKind, type HeroId, type Item, type Slot,
} from "@/game/adventure";
import { SLOT_ICON } from "@/game/sprites";
import { HeroFace, HeroSprite } from "@/game/heroes";

export type AdvTab = "gear" | "bag" | "shop" | "map";

export function LissAdventurePanel({ store, tab, onTab }: { store: AdvStore; tab: AdvTab | null; onTab: (t: AdvTab | null) => void }) {
  const s = store.s;
  useEffect(() => {
    if (tab === "shop") store.ensureShop();
  }, [tab, store]);

  return (
    <Dialog open={!!tab} onOpenChange={(o) => !o && onTab(null)}>
      <DialogContent className="adv-panel max-h-[90vh] max-w-3xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex flex-wrap items-center gap-2 pr-8">
            Aventura da Guilda
            <span className="rounded-md bg-primary/15 px-2 py-0.5 text-xs font-bold text-primary">Nv {s.lvl}</span>
            <span className="ml-auto flex items-center gap-1 text-sm font-bold text-[#ffd34d]">
              <Coins className="h-4 w-4" /> {fmt(s.gold)}
            </span>
          </DialogTitle>
          <DialogDescription>
            Poder do grupo {fmt(store.power)} · Fase {s.stage} (recorde {s.best}) · {fmt(s.total)} monstros · {s.bosses} chefes
          </DialogDescription>
        </DialogHeader>

        <Tabs value={tab ?? "gear"} onValueChange={(v) => onTab(v as AdvTab)}>
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="gear">Heróis</TabsTrigger>
            <TabsTrigger value="bag">Mochila</TabsTrigger>
            <TabsTrigger value="shop">Loja</TabsTrigger>
            <TabsTrigger value="map">Mapa</TabsTrigger>
          </TabsList>
          <TabsContent value="gear"><HeroesTab store={store} /></TabsContent>
          <TabsContent value="bag"><BagTab store={store} /></TabsContent>
          <TabsContent value="shop"><ShopTab store={store} /></TabsContent>
          <TabsContent value="map"><MapTab store={store} onDone={() => onTab(null)} /></TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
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
  const Icon = SLOT_ICON[it.slot];
  return (
    <button onClick={onClick} className={`adv-tile ${active ? "is-active" : ""} ${it.r >= 4 ? "is-shiny" : ""}`} style={{ ["--rc" as string]: r.color }} title={it.name}>
      {it.slot === "weapon" && it.cls ? <span className="adv-tile-cls"><HeroFace id={it.cls} size={16} /></span> : null}
      <Icon className="h-5 w-5" style={{ color: r.color }} />
      {it.plus > 0 && <span className="adv-tile-plus">+{it.plus}</span>}
      <span className="adv-tile-lvl">{it.lvl}</span>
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

function ItemCard({ it, children, cmp, cmpLabel }: { it: Item; children?: React.ReactNode; cmp?: Item | null; cmpLabel?: string }) {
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
            {r.name} · {SLOTS.find((x) => x.id === it.slot)?.label}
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

/** primeiro herói (do grupo, depois os outros) que pode usar o item */
function bestUser(store: AdvStore, it: Item): HeroId | null {
  const order = store.lineup.concat(store.owned.filter((h) => !store.s.party.includes(h)));
  return order.find((h) => store.canUse(h, it)) ?? null;
}

/* ---------------- heróis ---------------- */
function HeroesTab({ store }: { store: AdvStore }) {
  const s = store.s;
  const [hero, setHero] = useState<HeroId>(store.lineup[0] ?? "liss");
  const [sel, setSel] = useState<Slot>("weapon");
  const def = HEROES[hero];
  const owned = s.heroes[hero].owned;
  const st = store.stats(hero);
  const it = s.heroes[hero].eq[sel];
  const wp = s.heroes[hero].eq.weapon ? RARITIES[s.heroes[hero].eq.weapon!.r].color : null;
  const inParty = s.party.includes(hero);
  const max = partySize(s.best);

  const enhance = () => {
    const r = store.enhance(hero, sel);
    if (r === "gold") toast.error("Ouro insuficiente");
    else if (r === "ok") toast.success(`Sucesso! Agora está +${s.heroes[hero].eq[sel]?.plus}`);
    else if (r === "fail") toast.error("O aprimoramento falhou… (o item não quebra)");
  };
  const recruit = () => {
    const r = store.recruit(hero);
    if (r === "ok") toast.success(`${def.name} entrou para a guilda!`);
    else if (r === "gold") toast.error("Ouro insuficiente");
    else if (r === "locked") toast.error(`Chegue na fase ${def.unlock} para recrutar`);
  };

  const stat = [
    { icon: Swords, k: "Ataque", v: fmt(st.atk) },
    { icon: Heart, k: "Vida", v: fmt(st.hp) },
    { icon: Shield, k: "Defesa", v: fmt(st.def) },
    { icon: Crosshair, k: "Crítico", v: st.crit.toFixed(1) + "%" },
    { icon: Zap, k: "Ataques/s", v: st.aspd.toFixed(2) },
    { icon: Coins, k: "Ouro extra", v: "+" + st.gold.toFixed(0) + "%" },
  ];

  return (
    <div className="space-y-3 pt-2">
      <div className="flex flex-wrap items-center gap-2">
        {HERO_IDS.map((h) => {
          const d = HEROES[h];
          const o = s.heroes[h].owned;
          return (
            <button key={h} onClick={() => setHero(h)} className={`adv-hero-pick ${hero === h ? "is-active" : ""} ${o ? "" : "is-locked"}`} style={{ ["--hc" as string]: d.color }}>
              <HeroFace id={h} size={30} />
              <span className="text-left leading-tight">
                <b className="block text-xs">{d.name}</b>
                <small className="text-[10px] text-muted-foreground">{d.cls}</small>
              </span>
              {s.party.includes(h) && <Check className="h-3.5 w-3.5 text-emerald-400" />}
              {!o && <Lock className="h-3 w-3 opacity-60" />}
            </button>
          );
        })}
        <span className="ml-auto text-[11px] text-muted-foreground">
          Grupo {s.party.length}/{max} {max < 4 && `· ${max === 2 ? "3ª vaga na fase 15" : "4ª vaga na fase 40"}`}
        </span>
      </div>

      <div className="grid gap-4 md:grid-cols-[220px_1fr]">
        <div className="adv-doll" style={{ ["--hc" as string]: def.color }}>
          <div className="text-center">
            <p className="text-sm font-bold" style={{ color: def.color }}>{def.name}</p>
            <p className="text-[11px] text-muted-foreground">{def.cls} · {def.role}</p>
          </div>
          <div className={`adv-doll-fig ${owned ? "" : "grayscale opacity-60"}`}>
            <HeroSprite id={hero} pose="idle" weapon={wp} />
          </div>
          {owned ? (
            <>
              <div className="adv-doll-slots">
                {SLOTS.map((x) => (
                  <div key={x.id} className="flex flex-col items-center gap-0.5">
                    <ItemTile it={s.heroes[hero].eq[x.id]} empty={x.id} active={sel === x.id} onClick={() => setSel(x.id)} />
                    <span className="text-[9.5px] text-muted-foreground">{x.label}</span>
                  </div>
                ))}
              </div>
              <button
                className={inParty ? btnS : btnP}
                onClick={() => {
                  if (!store.toggleParty(hero)) toast.error(inParty ? "O grupo precisa de pelo menos 1 herói" : `Grupo cheio (${max} vagas)`);
                }}
              >
                {inParty ? "Tirar do grupo" : "Colocar no grupo"}
              </button>
            </>
          ) : (
            <button className={btnP} disabled={s.best < def.unlock || s.gold < recruitPrice(hero, s.best)} onClick={recruit}>
              <UserPlus className="h-3.5 w-3.5" />
              {s.best < def.unlock ? `Libera na fase ${def.unlock}` : `Recrutar · ${fmt(recruitPrice(hero, s.best))}`}
            </button>
          )}
        </div>

        <div className="space-y-3">
          <div className="grid grid-cols-3 gap-1.5">
            {stat.map((x) => (
              <div key={x.k} className="rounded-lg border border-border bg-card/60 p-2">
                <p className="flex items-center gap-1 text-[10.5px] text-muted-foreground"><x.icon className="h-3 w-3" /> {x.k}</p>
                <p className="text-sm font-bold tabular-nums">{x.v}</p>
              </div>
            ))}
          </div>
          <div className="space-y-1.5">
            {def.skills.map((k) => (
              <div key={k.name} className="adv-skill" style={{ ["--hc" as string]: def.color }}>
                <span className="adv-skill-ic">{k.icon}</span>
                <span>
                  <b className="text-[12.5px]">{k.name}</b> <small className="text-muted-foreground">· recarga {k.cd}s</small>
                  <span className="block text-[11.5px] text-muted-foreground">{k.desc}</span>
                </span>
              </div>
            ))}
          </div>
          {owned &&
            (it ? (
              <ItemCard it={it}>
                <button className={btnP} disabled={it.plus >= MAX_PLUS || s.gold < enhanceCost(it)} onClick={enhance}>
                  <Hammer className="h-3.5 w-3.5" />
                  {it.plus >= MAX_PLUS ? "Máximo" : `Aprimorar +${it.plus + 1} · ${fmt(enhanceCost(it))} · ${enhanceChance(it)}%`}
                </button>
                <button className={btnS} onClick={() => { if (!store.unequip(hero, sel)) toast.error("Mochila cheia"); }}>Tirar</button>
              </ItemCard>
            ) : (
              <p className="rounded-xl border border-dashed border-border p-4 text-center text-xs text-muted-foreground">
                Nada equipado em {SLOTS.find((x) => x.id === sel)?.label}. Pegue itens na Mochila ou na Loja.
              </p>
            ))}
        </div>
      </div>
    </div>
  );
}

/* ---------------- mochila ---------------- */
function BagTab({ store }: { store: AdvStore }) {
  const s = store.s;
  const [sel, setSel] = useState<string | null>(null);
  const it = s.inv.find((x) => x.id === sel) ?? null;
  const sorted = useMemo(() => [...s.inv].sort((a, b) => b.r - a.r || itemScore(b) - itemScore(a)), [s.inv, store.ver]); // eslint-disable-line react-hooks/exhaustive-deps
  const user = it ? bestUser(store, it) : null;
  const users = it ? store.owned.filter((h) => store.canUse(h, it)) : [];

  const open = (k: ChestKind) => {
    const got = store.openChest(k);
    if (!got) return toast.error("Mochila cheia! Venda alguns itens.");
    toast.success(`${CHESTS[k].name}: ${got.name}`, { description: `${RARITIES[got.r].name} · nível ${got.lvl}` });
    setSel(got.id);
  };

  return (
    <div className="space-y-4 pt-2">
      <div className="flex flex-wrap gap-2">
        {(Object.keys(CHESTS) as ChestKind[]).map((k) =>
          s.chests[k] > 0 ? (
            <button key={k} onClick={() => open(k)} className="adv-chest" style={{ ["--cc" as string]: CHESTS[k].color }}>
              🎁 {CHESTS[k].name} <b>×{s.chests[k]}</b>
            </button>
          ) : null,
        )}
        <span className="flex items-center gap-1 rounded-lg border border-border px-2.5 py-1.5 text-xs">
          <FlaskConical className="h-3.5 w-3.5 text-[#ff7ac6]" /> {s.potions} poções
        </span>
        <label className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-border px-2.5 py-1.5 text-xs">
          <input type="checkbox" checked={s.autoPot} onChange={(e) => store.setAutoPot(e.target.checked)} /> Usar poção sozinho
        </label>
      </div>

      <div className="grid gap-4 md:grid-cols-[1fr_270px]">
        <div>
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
            <span>{s.inv.length}/{BAG_SIZE} itens</span>
            <span className="flex gap-1.5">
              <button className={btnS} onClick={() => { const n = store.autoEquip(); toast.success(n ? `${n} item(ns) melhores equipados` : "Todos já estão com o melhor"); }}>
                <Wand2 className="h-3.5 w-3.5" /> Equipar melhores
              </button>
              <button className={btnS} onClick={() => { const r = store.sellJunk(1); toast.success(r.n ? `Vendeu ${r.n} itens por ${fmt(r.g)} de ouro` : "Nada para vender"); setSel(null); }}>
                <Trash2 className="h-3.5 w-3.5" /> Vender fracos
              </button>
            </span>
          </div>
          <div className="grid grid-cols-6 gap-1.5 sm:grid-cols-8">
            {sorted.map((x) => (
              <ItemTile key={x.id} it={x} active={x.id === sel} onClick={() => setSel(x.id)} />
            ))}
            {Array.from({ length: Math.max(0, 16 - sorted.length) }, (_, i) => (
              <div key={i} className="adv-tile adv-tile-empty" />
            ))}
          </div>
        </div>
        <div>
          {it ? (
            <ItemCard it={it} cmp={user ? s.heroes[user].eq[it.slot] ?? null : null} cmpLabel={user ? `Comparado com o de ${HEROES[user].name}` : `Recrute ${it.cls ? HEROES[it.cls].name : "um herói"} para usar`}>
              {users.map((h) => (
                <button key={h} className={btnP} onClick={() => { store.equip(h, it.id); setSel(null); toast.success(`${HEROES[h].name} equipou ${it.name}`); }}>
                  Equipar em {HEROES[h].name}
                </button>
              ))}
              <button className={btnS} onClick={() => { const g = store.sell(it.id); setSel(null); toast(`Vendido por ${fmt(g)} de ouro`); }}>
                Vender · {fmt(sellPrice(it))}
              </button>
            </ItemCard>
          ) : (
            <p className="rounded-xl border border-dashed border-border p-4 text-center text-xs text-muted-foreground">
              Clique num item para ver os detalhes. Armas são de uma classe (o rostinho no canto mostra de quem). Monstros e chefes deixam itens, e os baús dão itens melhores.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

/* ---------------- loja ---------------- */
function ShopTab({ store }: { store: AdvStore }) {
  const s = store.s;
  const [sel, setSel] = useState<string | null>(null);
  const it = s.shop.items.find((x) => x.id === sel) ?? null;
  const pp = potionPrice(s.best);
  const left = Math.max(0, 10 * 60 * 1000 - (Date.now() - s.shop.at));
  const user = it ? bestUser(store, it) : null;

  const buyChest = (k: ChestKind) => {
    if (!store.buyChest(k)) return toast.error("Ouro insuficiente");
    toast.success(`${CHESTS[k].name} comprado! Abra na Mochila.`);
  };

  return (
    <div className="space-y-4 pt-2">
      <section>
        <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">Taverna · recrutar heróis</h4>
        <div className="grid gap-2 sm:grid-cols-2">
          {HERO_IDS.filter((h) => !s.heroes[h].owned).map((h) => {
            const d = HEROES[h];
            const locked = s.best < d.unlock;
            const price = recruitPrice(h, s.best);
            return (
              <div key={h} className="adv-shop-row" style={{ borderColor: d.color + "55" }}>
                <span className="flex items-center gap-2">
                  <HeroFace id={h} size={34} />
                  <span>{d.name} <small>{d.cls} · {d.role}</small></span>
                </span>
                <button
                  className={btnP}
                  disabled={locked || s.gold < price}
                  onClick={() => {
                    const r = store.recruit(h);
                    if (r === "ok") toast.success(`${d.name} entrou para a guilda!`);
                    else toast.error(r === "gold" ? "Ouro insuficiente" : `Libera na fase ${d.unlock}`);
                  }}
                >
                  {locked ? <><Lock className="h-3 w-3" /> Fase {d.unlock}</> : <><Coins className="h-3 w-3" /> {fmt(price)}</>}
                </button>
              </div>
            );
          })}
          {HERO_IDS.every((h) => s.heroes[h].owned) && <p className="text-xs text-muted-foreground">Todos os heróis já estão na guilda!</p>}
        </div>
      </section>

      <section>
        <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">Consumíveis e baús</h4>
        <div className="grid gap-2 sm:grid-cols-2">
          <div className="adv-shop-row">
            <span>🧪 Poção de Cura <small>cura 45% do herói mais ferido</small></span>
            <span className="flex gap-1">
              <button className={btnS} disabled={s.gold < pp} onClick={() => store.buyPotions(1) || toast.error("Ouro insuficiente")}>×1 · {fmt(pp)}</button>
              <button className={btnS} disabled={s.gold < pp * 5} onClick={() => store.buyPotions(5) || toast.error("Ouro insuficiente")}>×5 · {fmt(pp * 5)}</button>
            </span>
          </div>
          {(["c", "r", "e", "m"] as ChestKind[]).map((k) => (
            <div key={k} className="adv-shop-row" style={{ borderColor: CHESTS[k].color + "55" }}>
              <span>🎁 {CHESTS[k].name} <small>mínimo {RARITIES[CHESTS[k].minR].name}</small></span>
              <button className={btnS} disabled={s.gold < chestPrice(k, s.best)} onClick={() => buyChest(k)}>
                <Coins className="h-3 w-3 text-[#ffd34d]" /> {fmt(chestPrice(k, s.best))}
              </button>
            </div>
          ))}
        </div>
      </section>

      <section>
        <div className="mb-2 flex items-center justify-between">
          <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
            Ferreiro · novos itens em {Math.ceil(left / 60000)} min
          </h4>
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
      <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-border p-2.5 text-xs">
        <input type="checkbox" checked={s.auto} onChange={(e) => store.setAuto(e.target.checked)} />
        <span>
          <b>Avançar sozinho</b> — depois de vencer o chefe, o grupo vai para a próxima fase. Desligue para ficar farmando na fase atual.
        </span>
      </label>
      <p className="text-[11px] text-muted-foreground">{SCENARIOS.length} cenários × {STAGES_PER_SCENARIO} fases. Depois do último, eles voltam mais difíceis (II, III…).</p>
      <div className="grid gap-2 sm:grid-cols-2">
        {list.map((i) => {
          const sc = SCENARIOS[i % SCENARIOS.length];
          const first = i * STAGES_PER_SCENARIO + 1;
          const lastS = first + STAGES_PER_SCENARIO - 1;
          const open = first <= s.best;
          const here = s.stage >= first && s.stage <= lastS;
          const cyc = Math.floor(i / SCENARIOS.length);
          return (
            <div
              key={i}
              className={`adv-map ${here ? "is-here" : ""} ${open ? "" : "is-locked"}`}
              style={{ background: `linear-gradient(120deg, ${sc.sky[0]}, ${sc.sky[1]})`, ["--deco" as string]: sc.decoColor }}
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-bold text-white">
                  {sc.emoji} {sc.name}{cyc ? ` ${["", "II", "III", "IV", "V", "VI"][cyc] ?? cyc + 1}` : ""}
                </p>
                <span className="text-[11px] text-white/70">Fases {first}–{lastS}</span>
              </div>
              <p className="mt-0.5 text-[11px] text-white/70">Chefe: {sc.boss.name}</p>
              <div className="mt-2 flex flex-wrap gap-1">
                {open ? (
                  Array.from({ length: STAGES_PER_SCENARIO }, (_, k) => first + k).map((n) => (
                    <button
                      key={n}
                      disabled={n > s.best}
                      onClick={() => { store.travel(n); onDone(); toast(`Indo para a fase ${n}…`); }}
                      className={`adv-map-stage ${n === s.stage ? "is-on" : ""}`}
                    >
                      {n === s.stage ? <MapPin className="h-3 w-3" /> : n}
                    </button>
                  ))
                ) : (
                  <span className="flex items-center gap-1 text-[11px] text-white/70"><Lock className="h-3 w-3" /> Vença a fase {first - 1} para liberar</span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
