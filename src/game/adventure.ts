/**
 * Aventura da Liss — mini-jogo idle no estilo "Taskbar Hero".
 * A Liss anda sozinha pelos cenários, luta, ganha ouro, XP e equipamentos.
 * O progresso fica salvo no navegador (por conta) e continua rendendo offline.
 */
import { useSyncExternalStore } from "react";

/* ------------------------------------------------------------------ */
/* Itens                                                               */
/* ------------------------------------------------------------------ */
export type Slot = "weapon" | "helm" | "armor" | "gloves" | "boots" | "ring" | "amulet";

export const SLOTS: { id: Slot; label: string }[] = [
  { id: "weapon", label: "Arma" },
  { id: "helm", label: "Elmo" },
  { id: "armor", label: "Armadura" },
  { id: "gloves", label: "Luvas" },
  { id: "boots", label: "Botas" },
  { id: "ring", label: "Anel" },
  { id: "amulet", label: "Amuleto" },
];

export const RARITIES = [
  { name: "Comum", color: "#a3acb9", mult: 1, w: 60 },
  { name: "Incomum", color: "#4ade80", mult: 1.4, w: 25 },
  { name: "Raro", color: "#60a5fa", mult: 2, w: 10 },
  { name: "Épico", color: "#c084fc", mult: 3, w: 4 },
  { name: "Lendário", color: "#fb923c", mult: 4.5, w: 0.9 },
  { name: "Mítico", color: "#ff5fae", mult: 7, w: 0.1 },
];

export type Item = {
  id: string;
  slot: Slot;
  r: number; // raridade
  lvl: number;
  name: string;
  atk: number;
  hp: number;
  def: number;
  crit: number;
  spd: number;
  gold: number;
  plus: number;
};

const BASE_NAMES: Record<Slot, string[]> = {
  weapon: ["Espada", "Lâmina", "Katana", "Sabre", "Montante"],
  helm: ["Elmo", "Capuz", "Tiara", "Coroa", "Máscara"],
  armor: ["Armadura", "Couraça", "Manto", "Cota", "Jaqueta"],
  gloves: ["Luvas", "Manoplas", "Braçadeiras", "Garras"],
  boots: ["Botas", "Grevas", "Sapatilhas", "Tênis"],
  ring: ["Anel", "Aliança", "Sinete"],
  amulet: ["Amuleto", "Colar", "Talismã", "Pingente"],
};
const SUFFIX = [
  ["de Treino", "Gasto", "Simples", "de Ferro"],
  ["de Aço", "Reforçado", "do Viajante", "Afiado"],
  ["Rúnico", "do Caçador", "de Cristal", "Lunar"],
  ["Sombrio", "do Dragão", "Arcano", "da Tempestade"],
  ["Celestial", "do Imperador", "Ancestral", "Flamejante"],
  ["de Sakura Eterna", "da Deusa", "do Vazio", "Divino"],
];

const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
const uid = () => Math.random().toString(36).slice(2, 10);
const rnd = (a: number, b: number) => a + Math.random() * (b - a);

export const ITEM_GROWTH = 1.125;
export const MON_HP_GROWTH = 1.135;
export const MON_ATK_GROWTH = 1.125;

export function rollRarity(minR = 0, luck = 1) {
  const pool = RARITIES.map((r, i) => (i < minR ? 0 : r.w * (i >= 2 ? luck : 1)));
  const total = pool.reduce((a, b) => a + b, 0);
  let x = Math.random() * total;
  for (let i = 0; i < pool.length; i++) {
    x -= pool[i];
    if (x <= 0) return i;
  }
  return minR;
}

export function makeItem(lvl: number, opts: { slot?: Slot; minR?: number; luck?: number } = {}): Item {
  const slot = opts.slot ?? pick(SLOTS).id;
  const r = rollRarity(opts.minR ?? 0, opts.luck ?? 1);
  const p = 1.6 * Math.pow(ITEM_GROWTH, Math.max(1, lvl) - 1) * RARITIES[r].mult * rnd(0.85, 1.15);
  const it: Item = { id: uid(), slot, r, lvl: Math.max(1, lvl), name: "", atk: 0, hp: 0, def: 0, crit: 0, spd: 0, gold: 0, plus: 0 };
  switch (slot) {
    case "weapon": it.atk = 3 * p; it.crit = r >= 2 ? r : 0; break;
    case "helm": it.hp = 10 * p; it.def = 0.5 * p; break;
    case "armor": it.def = 1.2 * p; it.hp = 7 * p; break;
    case "gloves": it.atk = 1.2 * p; it.spd = 2 + r * 2; break;
    case "boots": it.spd = 3 + r * 2.5; it.def = 0.5 * p; break;
    case "ring": it.crit = 1 + r * 1.5; it.atk = 0.8 * p; break;
    case "amulet": it.gold = 5 * (r + 1); it.hp = 6 * p; break;
  }
  it.name = `${pick(BASE_NAMES[slot])} ${pick(SUFFIX[r])}`;
  return it;
}

/** status do item já com o aprimoramento (+N) */
export function eff(it: Item) {
  const m = 1 + it.plus * 0.12;
  return { atk: it.atk * m, hp: it.hp * m, def: it.def * m, crit: it.crit * (1 + it.plus * 0.05), spd: it.spd * (1 + it.plus * 0.05), gold: it.gold * (1 + it.plus * 0.05) };
}

export function itemScore(it: Item) {
  const e = eff(it);
  return e.atk * 3 + e.hp * 0.35 + e.def * 2.5 + e.crit * 4 + e.spd * 3 + e.gold * 1.5;
}

/* ------------------------------------------------------------------ */
/* Cenários e monstros                                                 */
/* ------------------------------------------------------------------ */
export type MonsterKind = "slime" | "bat" | "mushroom" | "ghost" | "eye" | "golem" | "skeleton" | "imp";
type MonDef = { kind: MonsterKind; name: string; c1: string; c2: string };

export type Scenario = {
  name: string;
  emoji: string;
  sky: [string, string];
  ground: string;
  deco: "trees" | "hills" | "dunes" | "swamp" | "crystals" | "pines" | "volcano" | "pillars" | "towers" | "clouds";
  decoColor: string;
  mons: MonDef[];
  boss: MonDef;
};

export const SCENARIOS: Scenario[] = [
  {
    name: "Bosque Sakura", emoji: "🌸", sky: ["#2a1230", "#5c2a4c"], ground: "#3b1d34", deco: "trees", decoColor: "#ff9fcf",
    mons: [
      { kind: "slime", name: "Geleia Rosada", c1: "#ff8fc4", c2: "#ffd1e8" },
      { kind: "mushroom", name: "Cogumelo Florido", c1: "#e2558f", c2: "#ffe3ee" },
      { kind: "bat", name: "Morcego Pétala", c1: "#7a3a6a", c2: "#ff9fcf" },
    ],
    boss: { kind: "slime", name: "Rainha Pétala", c1: "#ff5fae", c2: "#ffe0f0" },
  },
  {
    name: "Campos Verdes", emoji: "🌿", sky: ["#0f2638", "#1f5150"], ground: "#1b3a25", deco: "hills", decoColor: "#4ade80",
    mons: [
      { kind: "slime", name: "Geleia Musgo", c1: "#5bd16f", c2: "#c9ffd2" },
      { kind: "mushroom", name: "Cogumelo Saltitante", c1: "#d9473f", c2: "#fff2e0" },
      { kind: "imp", name: "Duende Travesso", c1: "#3f9e5a", c2: "#ffd34d" },
    ],
    boss: { kind: "golem", name: "Guardião do Carvalho", c1: "#5a7a3a", c2: "#b6ff6a" },
  },
  {
    name: "Deserto Dourado", emoji: "🏜️", sky: ["#3a2310", "#8a5a24"], ground: "#5a3d1c", deco: "dunes", decoColor: "#e0a04a",
    mons: [
      { kind: "slime", name: "Geleia de Areia", c1: "#e8b860", c2: "#fff0c8" },
      { kind: "skeleton", name: "Ossada Errante", c1: "#efe3c8", c2: "#ff9b3d" },
      { kind: "eye", name: "Olho da Miragem", c1: "#ffb347", c2: "#5a2a0a" },
    ],
    boss: { kind: "golem", name: "Colosso de Arenito", c1: "#b88a4a", c2: "#ffd34d" },
  },
  {
    name: "Pântano Sombrio", emoji: "🐸", sky: ["#11201a", "#2d3c24"], ground: "#1f2a18", deco: "swamp", decoColor: "#7fae5a",
    mons: [
      { kind: "slime", name: "Lodo Tóxico", c1: "#8fd14f", c2: "#e3ffb0" },
      { kind: "ghost", name: "Fogo-Fátuo", c1: "#a8f0c8", c2: "#1a3a2a" },
      { kind: "mushroom", name: "Fungo Venenoso", c1: "#8a4fd1", c2: "#d9ffb0" },
    ],
    boss: { kind: "eye", name: "Olho do Brejo", c1: "#9be15d", c2: "#2a3a10" },
  },
  {
    name: "Caverna de Cristal", emoji: "💎", sky: ["#0c0e2c", "#25205e"], ground: "#1a1838", deco: "crystals", decoColor: "#8ab4ff",
    mons: [
      { kind: "bat", name: "Morcego Cristalino", c1: "#3a3f8a", c2: "#9fd0ff" },
      { kind: "golem", name: "Golem de Quartzo", c1: "#6a78c8", c2: "#c9e4ff" },
      { kind: "eye", name: "Olho Prismático", c1: "#8ab4ff", c2: "#1a1a4a" },
    ],
    boss: { kind: "golem", name: "Titã de Safira", c1: "#3d5bd9", c2: "#9fe7ff" },
  },
  {
    name: "Tundra Gelada", emoji: "❄️", sky: ["#182a42", "#4f7398"], ground: "#c8dbea", deco: "pines", decoColor: "#e8f4ff",
    mons: [
      { kind: "slime", name: "Geleia de Gelo", c1: "#9fd8ff", c2: "#ffffff" },
      { kind: "ghost", name: "Espírito da Nevasca", c1: "#e8f4ff", c2: "#2a4a6a" },
      { kind: "golem", name: "Boneco de Gelo", c1: "#bfe0f5", c2: "#4ab4ff" },
    ],
    boss: { kind: "golem", name: "Rei do Inverno", c1: "#8fc8f0", c2: "#ffffff" },
  },
  {
    name: "Vulcão Ardente", emoji: "🌋", sky: ["#2a0b08", "#702012"], ground: "#2e1410", deco: "volcano", decoColor: "#ff6a3d",
    mons: [
      { kind: "imp", name: "Diabrete de Brasa", c1: "#e0402a", c2: "#ffd34d" },
      { kind: "slime", name: "Magma Vivo", c1: "#ff6a3d", c2: "#ffe08a" },
      { kind: "bat", name: "Morcego Cinzento", c1: "#3a2420", c2: "#ff8a3d" },
    ],
    boss: { kind: "golem", name: "Senhor da Lava", c1: "#5a1e10", c2: "#ff7a2a" },
  },
  {
    name: "Ruínas Antigas", emoji: "🏛️", sky: ["#1d1913", "#41362a"], ground: "#2c251b", deco: "pillars", decoColor: "#c9b48a",
    mons: [
      { kind: "skeleton", name: "Soldado Ancestral", c1: "#e8dcc0", c2: "#5ad1ff" },
      { kind: "ghost", name: "Alma Perdida", c1: "#d9d2ff", c2: "#2a2440" },
      { kind: "golem", name: "Sentinela de Pedra", c1: "#8a8070", c2: "#5ad1ff" },
    ],
    boss: { kind: "skeleton", name: "Faraó Esquecido", c1: "#f2e2b0", c2: "#ffd34d" },
  },
  {
    name: "Castelo Sombrio", emoji: "🏰", sky: ["#110b1d", "#2c1842"], ground: "#1c1428", deco: "towers", decoColor: "#7a5aa8",
    mons: [
      { kind: "skeleton", name: "Cavaleiro Caído", c1: "#d8d0e8", c2: "#b04aff" },
      { kind: "imp", name: "Gárgula", c1: "#5a4a7a", c2: "#ff4a6a" },
      { kind: "bat", name: "Vampiro Menor", c1: "#2a1830", c2: "#ff3a5a" },
    ],
    boss: { kind: "imp", name: "Lorde Vampiro", c1: "#3a1030", c2: "#ff2a4a" },
  },
  {
    name: "Reino Celestial", emoji: "☁️", sky: ["#1b2152", "#6c7cd4"], ground: "#d8defa", deco: "clouds", decoColor: "#ffffff",
    mons: [
      { kind: "slime", name: "Geleia Estelar", c1: "#ffe27a", c2: "#ffffff" },
      { kind: "eye", name: "Vigia Celestial", c1: "#ffd34d", c2: "#3a2a6a" },
      { kind: "ghost", name: "Querubim", c1: "#fff6d8", c2: "#6a5ad1" },
    ],
    boss: { kind: "eye", name: "Serafim Dourado", c1: "#ffcf3d", c2: "#fff8e0" },
  },
];

export const STAGES_PER_SCENARIO = 5;
export const KILLS_PER_STAGE = 10;
const ROMAN = ["", " II", " III", " IV", " V", " VI", " VII"];

export function scenarioIndex(stage: number) {
  return Math.floor((stage - 1) / STAGES_PER_SCENARIO) % SCENARIOS.length;
}
export function scenarioFor(stage: number) {
  const s = SCENARIOS[scenarioIndex(stage)];
  const cycle = Math.floor((stage - 1) / (STAGES_PER_SCENARIO * SCENARIOS.length));
  return { ...s, title: s.name + (ROMAN[cycle] ?? ` ${cycle + 1}`) };
}

export type Monster = MonDef & { boss: boolean; hp: number; max: number; atk: number; spd: number; stage: number };

export function monsterFor(stage: number, boss: boolean): Monster {
  const sc = scenarioFor(stage);
  const def = boss ? sc.boss : pick(sc.mons);
  const hp = Math.round(34 * Math.pow(MON_HP_GROWTH, stage - 1) * (boss ? 7 : rnd(0.9, 1.15)));
  const atk = 3.5 * Math.pow(MON_ATK_GROWTH, stage - 1) * (boss ? 1.6 : 1);
  return { ...def, boss, hp, max: hp, atk, spd: boss ? 0.75 : rnd(0.7, 0.9), stage };
}

/* ------------------------------------------------------------------ */
/* Economia                                                            */
/* ------------------------------------------------------------------ */
export const unit = (lvl: number) => Math.round(10 * Math.pow(1.12, Math.max(1, lvl) - 1));
export const xpReq = (lvl: number) => Math.round(30 * Math.pow(1.16, lvl - 1));
export const potionPrice = (best: number) => unit(best) * 3;
export const CHESTS = {
  c: { name: "Baú de Madeira", minR: 0, luck: 1, price: 15, color: "#b8895a" },
  r: { name: "Baú de Prata", minR: 1, luck: 2.5, price: 60, color: "#c9d4e4" },
  e: { name: "Baú de Ouro", minR: 2, luck: 5, price: 250, color: "#ffcf3d" },
  g: { name: "Baú da Guilda", minR: 1, luck: 4, price: 0, color: "#ff7ac6" },
} as const;
export type ChestKind = keyof typeof CHESTS;
export const chestPrice = (k: ChestKind, best: number) => CHESTS[k].price * unit(best);
export const sellPrice = (it: Item) => Math.round(unit(it.lvl) * 2 * RARITIES[it.r].mult * (1 + it.plus * 0.5));
export const enhanceCost = (it: Item) => Math.round(unit(it.lvl) * 6 * RARITIES[it.r].mult * Math.pow(1.55, it.plus));
export const enhanceChance = (it: Item) => Math.max(25, 100 - it.plus * 6);
export const MAX_PLUS = 15;
export const BAG_SIZE = 48;
export const SKILL_LEVEL = 5;
export const SKILL_CD = 12;

/* ------------------------------------------------------------------ */
/* Save                                                                */
/* ------------------------------------------------------------------ */
export type Save = {
  v: 1;
  lvl: number;
  xp: number;
  gold: number;
  stage: number;
  best: number;
  kills: number; // mortes na fase atual
  total: number;
  bosses: number;
  hp: number;
  inv: Item[];
  eq: Partial<Record<Slot, Item>>;
  potions: number;
  autoPot: boolean;
  auto: boolean;
  chests: Record<ChestKind, number>;
  shop: { items: Item[]; at: number };
  lastSeen: number;
};

function fresh(): Save {
  const sword = makeItem(1, { slot: "weapon" });
  sword.r = 0;
  sword.name = "Espada de Treino";
  return {
    v: 1, lvl: 1, xp: 0, gold: 0, stage: 1, best: 1, kills: 0, total: 0, bosses: 0, hp: 9999,
    inv: [], eq: { weapon: sword }, potions: 3, autoPot: true, auto: true,
    chests: { c: 1, r: 0, e: 0, g: 0 }, shop: { items: [], at: 0 }, lastSeen: Date.now(),
  };
}

export function stats(s: Save) {
  let atk = 5 + s.lvl * 2, hp = 50 + s.lvl * 10, def = s.lvl * 0.5, crit = 5, spd = 0, gold = 0;
  for (const it of Object.values(s.eq)) {
    if (!it) continue;
    const e = eff(it);
    atk += e.atk; hp += e.hp; def += e.def; crit += e.crit; spd += e.spd; gold += e.gold;
  }
  return {
    atk: Math.round(atk),
    hp: Math.round(hp),
    def: Math.round(def),
    crit: Math.min(75, crit),
    aspd: Math.min(4, 1 * (1 + spd / 100)),
    gold,
    power: Math.round(atk * 3 + hp * 0.35 + def * 2.5 + crit * 4 + spd * 3),
  };
}
export type Stats = ReturnType<typeof stats>;

/* ------------------------------------------------------------------ */
/* Store (um por conta)                                                */
/* ------------------------------------------------------------------ */
export class AdvStore {
  s: Save;
  ver = 0;
  private ls = new Set<() => void>();
  private key: string;
  private saveT: number | null = null;

  constructor(user: string) {
    this.key = `liss-adventure:${user}`;
    let s: Save | null = null;
    try {
      const raw = localStorage.getItem(this.key);
      if (raw) s = { ...fresh(), ...JSON.parse(raw) } as Save;
    } catch {
      /* sem storage */
    }
    this.s = s ?? fresh();
    if (!this.s.chests) this.s.chests = { c: 0, r: 0, e: 0, g: 0 };
  }

  subscribe = (fn: () => void) => {
    this.ls.add(fn);
    return () => this.ls.delete(fn);
  };
  getVer = () => this.ver;

  emit(persist = true) {
    this.ver++;
    this.ls.forEach((f) => f());
    if (persist && this.saveT == null) {
      this.saveT = window.setTimeout(() => {
        this.saveT = null;
        this.persist();
      }, 1500);
    }
  }
  persist() {
    try {
      this.s.lastSeen = Date.now();
      localStorage.setItem(this.key, JSON.stringify(this.s));
    } catch {
      /* cheio */
    }
  }

  get st() {
    return stats(this.s);
  }

  /* ---------- combate ---------- */
  gainXp(xp: number) {
    const s = this.s;
    s.xp += xp;
    let up = 0;
    while (s.xp >= xpReq(s.lvl)) {
      s.xp -= xpReq(s.lvl);
      s.lvl++;
      up++;
    }
    if (up) s.hp = this.st.hp;
    return up;
  }

  addItem(it: Item) {
    if (this.s.inv.length >= BAG_SIZE) {
      this.s.gold += sellPrice(it);
      return false;
    }
    this.s.inv.unshift(it);
    return true;
  }

  /** chamado quando um monstro morre */
  kill(m: Monster) {
    const s = this.s;
    const st = this.st;
    const gold = Math.round(3 * Math.pow(1.12, m.stage - 1) * (m.boss ? 10 : rnd(0.8, 1.2)) * (1 + st.gold / 100));
    const xp = Math.round(5 * Math.pow(1.11, m.stage - 1) * (m.boss ? 8 : 1));
    s.gold += gold;
    s.total++;
    const up = this.gainXp(xp);
    let drop: Item | null = null;
    if (m.boss || Math.random() < 0.09) {
      drop = makeItem(m.stage, { minR: m.boss ? 1 : 0, luck: m.boss ? 3 : 1 });
      this.addItem(drop);
    }
    if (!m.boss && Math.random() < 0.04) s.potions++;
    let advanced = false;
    if (m.boss) {
      s.bosses++;
      s.kills = 0;
      if (s.auto || s.stage < s.best) {
        s.stage++;
        advanced = true;
      }
      s.best = Math.max(s.best, s.stage);
      if (Math.random() < 0.25) s.chests.c++;
    } else s.kills++;
    this.emit();
    return { gold, xp, up, drop, advanced };
  }

  died() {
    this.s.kills = 0;
    this.s.hp = this.st.hp;
    this.emit();
  }

  /** ganhos enquanto a página estava fechada (até 8h, 60% da eficiência) */
  offline() {
    const s = this.s;
    const secs = Math.min(8 * 3600, (Date.now() - (s.lastSeen || Date.now())) / 1000);
    if (secs < 120) return null;
    const m = monsterFor(s.stage, false);
    const st = this.st;
    const killTime = Math.max(2.5, m.max / (st.atk * st.aspd) + 2);
    const kills = Math.floor((secs / killTime) * 0.6);
    if (kills < 1) return null;
    const gold = Math.round(kills * 3 * Math.pow(1.12, s.stage - 1) * (1 + st.gold / 100));
    const xp = Math.round(kills * 5 * Math.pow(1.11, s.stage - 1));
    s.gold += gold;
    s.total += kills;
    const up = this.gainXp(xp);
    const items = Math.min(5, Math.floor(kills * 0.06));
    for (let i = 0; i < items; i++) this.addItem(makeItem(s.stage));
    s.lastSeen = Date.now();
    this.emit();
    return { mins: Math.round(secs / 60), kills, gold, xp, up, items };
  }

  /* ---------- mochila / equipamento ---------- */
  equip(id: string) {
    const s = this.s;
    const i = s.inv.findIndex((x) => x.id === id);
    if (i < 0) return;
    const it = s.inv[i];
    const cur = s.eq[it.slot];
    s.inv.splice(i, 1);
    if (cur) s.inv.unshift(cur);
    s.eq[it.slot] = it;
    s.hp = Math.min(s.hp, this.st.hp);
    this.emit();
  }
  unequip(slot: Slot) {
    const s = this.s;
    const cur = s.eq[slot];
    if (!cur || s.inv.length >= BAG_SIZE) return false;
    delete s.eq[slot];
    s.inv.unshift(cur);
    s.hp = Math.min(s.hp, this.st.hp);
    this.emit();
    return true;
  }
  sell(id: string) {
    const s = this.s;
    const i = s.inv.findIndex((x) => x.id === id);
    if (i < 0) return 0;
    const g = sellPrice(s.inv[i]);
    s.gold += g;
    s.inv.splice(i, 1);
    this.emit();
    return g;
  }
  /** vende tudo até a raridade indicada que não seja melhor que o equipado */
  sellJunk(maxR: number) {
    const s = this.s;
    let g = 0, n = 0;
    s.inv = s.inv.filter((it) => {
      const cur = s.eq[it.slot];
      const worse = !cur || itemScore(it) <= itemScore(cur);
      if (it.r <= maxR && worse && it.plus === 0) {
        g += sellPrice(it);
        n++;
        return false;
      }
      return true;
    });
    s.gold += g;
    this.emit();
    return { g, n };
  }
  /** equipa o melhor item de cada parte */
  autoEquip() {
    const s = this.s;
    let n = 0;
    for (const { id } of SLOTS) {
      const best = s.inv.filter((x) => x.slot === id).sort((a, b) => itemScore(b) - itemScore(a))[0];
      const cur = s.eq[id];
      if (best && (!cur || itemScore(best) > itemScore(cur))) {
        this.equip(best.id);
        n++;
      }
    }
    this.emit();
    return n;
  }
  enhance(slot: Slot) {
    const s = this.s;
    const it = s.eq[slot];
    if (!it || it.plus >= MAX_PLUS) return "max" as const;
    const c = enhanceCost(it);
    if (s.gold < c) return "gold" as const;
    s.gold -= c;
    const ok = Math.random() * 100 < enhanceChance(it);
    if (ok) it.plus++;
    this.emit();
    return ok ? ("ok" as const) : ("fail" as const);
  }

  /* ---------- loja ---------- */
  ensureShop(force = false) {
    const s = this.s;
    if (force || !s.shop.items.length || Date.now() - s.shop.at > 10 * 60 * 1000) {
      s.shop = { items: Array.from({ length: 4 }, () => makeItem(s.best, { luck: 1.6 })), at: Date.now() };
      this.emit();
    }
  }
  offerPrice(it: Item) {
    return Math.round(unit(it.lvl) * 12 * RARITIES[it.r].mult);
  }
  buyOffer(id: string) {
    const s = this.s;
    const it = s.shop.items.find((x) => x.id === id);
    if (!it) return false;
    const p = this.offerPrice(it);
    if (s.gold < p || s.inv.length >= BAG_SIZE) return false;
    s.gold -= p;
    s.shop.items = s.shop.items.filter((x) => x.id !== id);
    s.inv.unshift(it);
    this.emit();
    return true;
  }
  rerollShop() {
    const p = unit(this.s.best) * 5;
    if (this.s.gold < p) return false;
    this.s.gold -= p;
    this.ensureShop(true);
    return true;
  }
  buyPotions(n: number) {
    const p = potionPrice(this.s.best) * n;
    if (this.s.gold < p) return false;
    this.s.gold -= p;
    this.s.potions += n;
    this.emit();
    return true;
  }
  usePotion() {
    const s = this.s;
    const max = this.st.hp;
    if (s.potions <= 0 || s.hp >= max) return false;
    s.potions--;
    s.hp = Math.min(max, s.hp + max * 0.45);
    this.emit();
    return true;
  }
  buyChest(k: ChestKind) {
    const p = chestPrice(k, this.s.best);
    if (k === "g" || this.s.gold < p) return false;
    this.s.gold -= p;
    this.s.chests[k]++;
    this.emit();
    return true;
  }
  openChest(k: ChestKind) {
    const s = this.s;
    if (s.chests[k] <= 0 || s.inv.length >= BAG_SIZE) return null;
    s.chests[k]--;
    const c = CHESTS[k];
    const it = makeItem(s.best, { minR: c.minR, luck: c.luck });
    s.inv.unshift(it);
    this.emit();
    return it;
  }
  guildChest() {
    this.s.chests.g++;
    this.emit();
  }

  /* ---------- mapa ---------- */
  travel(stage: number) {
    const s = this.s;
    s.stage = Math.max(1, Math.min(stage, s.best));
    s.kills = 0;
    this.emit();
  }
  setAuto(v: boolean) {
    this.s.auto = v;
    this.emit();
  }
  setAutoPot(v: boolean) {
    this.s.autoPot = v;
    this.emit();
  }
}

const stores = new Map<string, AdvStore>();
export function getAdvStore(user: string) {
  let st = stores.get(user);
  if (!st) {
    st = new AdvStore(user);
    stores.set(user, st);
  }
  return st;
}
export function useAdvStore(user: string) {
  const st = getAdvStore(user);
  useSyncExternalStore(st.subscribe, st.getVer, st.getVer);
  return st;
}

export const fmt = (n: number) => {
  const a = Math.abs(n);
  if (a >= 1e9) return (n / 1e9).toFixed(1).replace(".0", "") + "B";
  if (a >= 1e6) return (n / 1e6).toFixed(1).replace(".0", "") + "M";
  if (a >= 1e4) return (n / 1e3).toFixed(1).replace(".0", "") + "k";
  return Math.round(n).toLocaleString("pt-BR");
};
