/**
 * Aventura da Liss — mini-jogo idle no estilo "Taskbar Hero".
 * Um grupo de heróis anda sozinho pelos cenários, luta, ganha ouro, XP e equipamentos.
 * O progresso fica salvo no navegador (por conta) e continua rendendo offline.
 */
import { SELVA } from "./selvaMap";
import { useSyncExternalStore } from "react";
import { supabase } from "@/integrations/supabase/client";
import { pushFeedRow, type FeedRow } from "@/game/feed";

/* ------------------------------------------------------------------ */
/* Heróis                                                              */
/* ------------------------------------------------------------------ */
export type HeroId = "liss" | "kael" | "nyra" | "tora" | "grigri" | "tome" | "sweet" | "rubi";

export type HeroDef = {
  id: HeroId;
  name: string;
  cls: string;
  role: string;
  color: string;
  order: number; // quem fica na frente (menor = frente)
  base: { atk: number; atkL: number; hp: number; hpL: number; defL: number; crit: number; aspd: number };
  ranged: boolean;
  /** heroína especial: não libera com ouro (apoio ao site, Sala Secreta do GM ou presente do dono) */
  special?: boolean;
  unlock: number; // (antigo) fase sugerida
  req: { power: number; gold: number }; // para liberar: poder do grupo + moedas
  price: number; // em "unidades" de ouro
  skills: { name: string; cd: number; desc: string; icon: string }[];
};

export const HEROES: Record<HeroId, HeroDef> = {
  liss: {
    id: "liss", name: "Liss", cls: "Espadachim", role: "Suporte · cura", color: "#ff7ac6", order: 1,
    base: { atk: 5, atkL: 2, hp: 50, hpL: 10, defL: 0.5, crit: 5, aspd: 1 }, ranged: false, unlock: 1, price: 0, req: { power: 0, gold: 0 },
    skills: [{ name: "Pétalas Curativas", cd: 12, icon: "🌸", desc: "Corte de pétalas (2,5× ataque) e cura o grupo em 25% da vida." }],
  },
  kael: {
    id: "kael", name: "Kael", cls: "Arqueiro", role: "Dano à distância", color: "#4ade80", order: 2,
    base: { atk: 6, atkL: 2.4, hp: 38, hpL: 7, defL: 0.3, crit: 10, aspd: 1.15 }, ranged: true, unlock: 6, price: 0, req: { power: 150, gold: 500 },
    skills: [
      { name: "Erva Verde", cd: 16, icon: "🌿", desc: "Mastiga a erva verde: por 8s ganha +70% de velocidade, +25% de crítico e flechas venenosas." },
      { name: "Flecha Perfurante", cd: 10, icon: "🏹", desc: "Disparo carregado que causa 4× o ataque." },
    ],
  },
  nyra: {
    id: "nyra", name: "Nyra", cls: "Maga", role: "Dano mágico", color: "#a78bfa", order: 3,
    base: { atk: 8, atkL: 3, hp: 32, hpL: 6, defL: 0.25, crit: 6, aspd: 0.7 }, ranged: true, unlock: 16, price: 0, req: { power: 1200, gold: 10000 },
    skills: [{ name: "Meteoro", cd: 14, icon: "☄️", desc: "Invoca um meteoro que causa 5× o ataque e atordoa o inimigo por 1,5s." }],
  },
  tora: {
    id: "tora", name: "Tora", cls: "Guardião", role: "Tanque · escudo", color: "#fbbf24", order: 0,
    base: { atk: 3.5, atkL: 1.4, hp: 80, hpL: 16, defL: 1, crit: 3, aspd: 0.8 }, ranged: false, unlock: 31, price: 0, req: { power: 5000, gold: 90000 },
    skills: [{ name: "Muralha Dourada", cd: 15, icon: "🛡️", desc: "Ergue um escudo no grupo que absorve 30% da vida do Tora e provoca o inimigo." }],
  },
  sweet: {
    id: "sweet", name: "Sweet", cls: "Gatinha", role: "Mascote · encanto", color: "#f0abfc", order: 2.5,
    base: { atk: 3.5, atkL: 1.5, hp: 40, hpL: 8, defL: 0.4, crit: 15, aspd: 1.6 }, ranged: false, unlock: 11, price: 0, req: { power: 500, gold: 3000 },
    skills: [{ name: "Miado Fofo", cd: 15, icon: "😻", desc: "Encanta o inimigo (fica parado 2s), cura o grupo em 12% e dá +15% de crítico ao grupo por 6s." }],
  },
  tome: {
    id: "tome", name: "Tome", cls: "Guerreiro", role: "Dano corpo a corpo", color: "#a855f7", order: 0.5,
    base: { atk: 6.5, atkL: 2.5, hp: 64, hpL: 12.5, defL: 0.8, crit: 6, aspd: 0.9 }, ranged: false, unlock: 21, price: 0, req: { power: 2500, gold: 30000 },
    skills: [{ name: "Mão de Vaca", cd: 14, icon: "🐄", desc: "Invoca uma vaca que atropela o inimigo: 4,5× o ataque e deixa ele tonto por 1s. Muuu!" }],
  },
  grigri: {
    id: "grigri", name: "Grigri", cls: "Feiticeira", role: "Magia sombria · maldição", color: "#c084fc", order: 3.5,
    base: { atk: 8.5, atkL: 3.1, hp: 34, hpL: 6.5, defL: 0.3, crit: 7, aspd: 0.75 }, ranged: true, unlock: 41, price: 0, req: { power: 10000, gold: 250000 },
    skills: [{ name: "Chamas do Vazio", cd: 13, icon: "🔮", desc: "Chamas roxas causam 3,5× o ataque e amaldiçoam: o inimigo recebe +25% de dano por 6s." }],
  },
  rubi: {
    id: "rubi", name: "Samy", cls: "Pistoleira Cyber", role: "Dano à distância · rajada", color: "#f43f5e", order: 2.8, special: true,
    base: { atk: 7.2, atkL: 2.8, hp: 44, hpL: 8.5, defL: 0.45, crit: 14, aspd: 1.45 }, ranged: true, unlock: 99, price: 0, req: { power: 0, gold: 0 },
    skills: [{ name: "Chuva de Balas", cd: 11, icon: "🔫", desc: "Dispara as duas pistolas sem parar: 6 tiros de 1,1× o ataque cada, e o último sempre é crítico." }],
  },
};
export const HERO_IDS = Object.keys(HEROES) as HeroId[];
export const partySize = (_best?: number) => 4;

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
  { name: "Lendário", color: "#fb923c", mult: 4.5, w: 0.25 },
  { name: "Mítico", color: "#ff5fae", mult: 7, w: 0.025 },
  { name: "Divino", color: "#fde047", mult: 10, w: 0.005 },
  { name: "Cósmico", color: "#22d3ee", mult: 14, w: 0.001 },
  // só na Exploração (não caem no jogo normal)
  { name: "Ancestral", color: "#ff3b3b", mult: 19, w: 0 },
  { name: "Celestial", color: "#fff1b8", mult: 25, w: 0 },
  { name: "Primordial", color: "#c4f542", mult: 33, w: 0 },
];
/** raridade máxima que o jogo normal / cubo produz (as acima são exclusivas da Exploração) */
export const NORMAL_MAX_R = 7;
/** grau do item (I a VI) pelo nível: muda o visual e dá um bônus pequeno */
export const gradeOf = (lvl: number) => Math.min(6, 1 + Math.floor((lvl - 1) / 12));
export const ROMAN_GRADE = ["", "I", "II", "III", "IV", "V", "VI"];

export type Item = {
  id: string;
  slot: Slot;
  cls?: HeroId; // armas são de uma classe
  r: number;
  lvl: number;
  name: string;
  atk: number;
  hp: number;
  def: number;
  crit: number;
  spd: number;
  gold: number;
  plus: number;
  lock?: boolean; // protegido: não vende nem vai para o cubo
  ex?: boolean; // item exclusivo da Exploração
  trade?: boolean; // ⚖️ negociável: pode ser vendido no Mercado
};

const WEAPON_NAMES: Record<HeroId, string[]> = {
  liss: ["Espada", "Katana", "Sabre", "Lâmina Florida"],
  kael: ["Arco", "Arco Longo", "Besta", "Arco Composto"],
  nyra: ["Cajado", "Varinha", "Grimório", "Orbe"],
  tora: ["Escudo", "Martelo", "Machado", "Égide"],
  sweet: ["Sininho", "Coleira", "Novelo", "Pingente de Patinha"],
  tome: ["Espadão", "Lâmina Serrilhada", "Montante", "Foice"],
  grigri: ["Orbe Sombrio", "Chama do Vazio", "Cetro", "Tomo Proibido"],
  rubi: ["Pistolas Gêmeas", "Pistolas Neon", "Pistolas Rubras", "Pistolas Estelares"],
};
const BASE_NAMES: Record<Exclude<Slot, "weapon">, string[]> = {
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
  ["dos Deuses", "Solar", "Sagrado", "do Paraíso"],
  ["das Estrelas", "Cósmico", "da Galáxia", "do Infinito"],
  ["Ancestral", "do Primeiro Rei", "de Sangue Antigo", "dos Titãs"],
  ["Celestial", "do Firmamento", "dos Anjos Caídos", "da Aurora Eterna"],
  ["Primordial", "da Criação", "do Caos Original", "do Início de Tudo"],
];

const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
const uid = () => Math.random().toString(36).slice(2, 10);
const rnd = (a: number, b: number) => a + Math.random() * (b - a);

export const ITEM_GROWTH = 1.125;
export const MON_HP_GROWTH = 1.17;
export const MON_ATK_GROWTH = 1.155;

/** peso de cada raridade: a sorte puxa mais as raridades altas (antes multiplicava todas igual e não mudava nada nos baús "mínimo Raro") */
export const rarityPool = (minR = 0, luck = 1) =>
  RARITIES.map((r, i) => (i < minR ? 0 : r.w * (i >= 2 ? 1 + (luck - 1) * Math.min(1, (i - 1) / 3) : 1)));
export function rollRarity(minR = 0, luck = 1) {
  const pool = rarityPool(minR, luck);
  const total = pool.reduce((a, b) => a + b, 0);
  let x = Math.random() * total;
  for (let i = 0; i < pool.length; i++) {
    x -= pool[i];
    if (x <= 0) return i;
  }
  return minR;
}

export function makeItem(lvl: number, opts: { slot?: Slot; cls?: HeroId; classes?: HeroId[]; minR?: number; luck?: number } = {}): Item {
  const slot = opts.slot ?? pick(SLOTS).id;
  const r = rollRarity(opts.minR ?? 0, opts.luck ?? 1);
  const p = 1.6 * Math.pow(ITEM_GROWTH, Math.max(1, lvl) - 1) * RARITIES[r].mult * rnd(0.85, 1.15) * (1 + (gradeOf(lvl) - 1) * 0.05);
  const it: Item = { id: uid(), slot, r, lvl: Math.max(1, lvl), name: "", atk: 0, hp: 0, def: 0, crit: 0, spd: 0, gold: 0, plus: 0 };
  switch (slot) {
    case "weapon": {
      const cls = opts.cls ?? pick(opts.classes?.length ? opts.classes : (["liss", "kael"] as HeroId[]));
      it.cls = cls;
      it.atk = 3 * p * (cls === "nyra" || cls === "grigri" ? 1.25 : cls === "tora" ? 0.7 : cls === "sweet" ? 0.8 : cls === "tome" ? 1.1 : 1);
      if (cls === "sweet") { it.spd = 3 + r * 2; it.crit = 2 + r; }
      if (cls === "tome") it.hp = 2 * p;
      if (cls === "grigri") it.crit = 1 + r;
      if (cls === "rubi") { it.atk *= 1.05; it.crit = 2 + r * 1.5; it.spd = 2 + r; }
      if (cls === "tora") { it.def = 0.8 * p; it.hp = 4 * p; }
      if (cls === "kael") it.crit = 2 + r * 1.5;
      if (cls === "liss") it.hp = 2 * p;
      if (cls === "nyra") it.crit = r >= 2 ? r : 0;
      it.name = `${pick(WEAPON_NAMES[cls])} ${pick(SUFFIX[r])}`;
      return it;
    }
    case "helm": it.hp = 10 * p; it.def = 0.5 * p; break;
    case "armor": it.def = 1.2 * p; it.hp = 7 * p; break;
    case "gloves": it.atk = 1.2 * p; it.spd = 2 + r * 2; break;
    case "boots": it.spd = 3 + r * 2.5; it.def = 0.5 * p; break;
    case "ring": it.crit = 1 + r * 1.5; it.atk = 0.8 * p; break;
    case "amulet": it.gold = 5 * (r + 1); it.hp = 6 * p; break;
  }
  it.name = `${pick(BASE_NAMES[slot as Exclude<Slot, "weapon">])} ${pick(SUFFIX[r])}`;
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
/** os 8 últimos são monstros 3D das Terras Selvagens (Grab3D e Quaternius, CC0) */
export type MonsterKind = "slime" | "bat" | "mushroom" | "ghost" | "eye" | "golem" | "skeleton" | "imp" | "spider" | "plant" | "snake" | "lobisomem" | "yeti" | "golemr" | "zumbi" | "criatura" | "orc" | "demonio" | "demazul";
type MonDef = { kind: MonsterKind; name: string; c1: string; c2: string };
export type Deco =
  | "trees" | "hills" | "dunes" | "swamp" | "crystals" | "pines" | "volcano" | "pillars" | "towers" | "clouds"
  | "bamboo" | "mine" | "pagoda" | "coral" | "spikes" | "rocks";

export type Scenario = {
  name: string;
  emoji: string;
  sky: [string, string];
  ground: string;
  deco: Deco;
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
    name: "Floresta de Bambu", emoji: "🎋", sky: ["#10261c", "#2f5a3a"], ground: "#203a22", deco: "bamboo", decoColor: "#8fd16a",
    mons: [
      { kind: "plant", name: "Flor Carnívora", c1: "#d94a7a", c2: "#5bd16f" },
      { kind: "snake", name: "Cobra de Bambu", c1: "#7fbf4a", c2: "#ffe27a" },
      { kind: "imp", name: "Tengu Mirim", c1: "#c43a2a", c2: "#ffe0a0" },
    ],
    boss: { kind: "plant", name: "Mãe da Floresta", c1: "#b02a5a", c2: "#9be15d" },
  },
  {
    name: "Deserto Dourado", emoji: "🏜️", sky: ["#3a2310", "#8a5a24"], ground: "#5a3d1c", deco: "dunes", decoColor: "#e0a04a",
    mons: [
      { kind: "slime", name: "Geleia de Areia", c1: "#e8b860", c2: "#fff0c8" },
      { kind: "skeleton", name: "Ossada Errante", c1: "#efe3c8", c2: "#ff9b3d" },
      { kind: "snake", name: "Naja das Dunas", c1: "#c9963a", c2: "#3a1a0a" },
    ],
    boss: { kind: "golem", name: "Colosso de Arenito", c1: "#b88a4a", c2: "#ffd34d" },
  },
  {
    name: "Vale das Serpentes", emoji: "🐍", sky: ["#14211f", "#2f4a42"], ground: "#1f302a", deco: "rocks", decoColor: "#6abf9a",
    mons: [
      { kind: "snake", name: "Serpente Jade", c1: "#3fbf8a", c2: "#e8fff0" },
      { kind: "spider", name: "Aranha das Pedras", c1: "#4a5a52", c2: "#9bffd0" },
      { kind: "eye", name: "Olho da Névoa", c1: "#6abf9a", c2: "#1a2a24" },
    ],
    boss: { kind: "snake", name: "Rei Serpente", c1: "#1f9f6a", c2: "#ffd34d" },
  },
  {
    name: "Pântano Sombrio", emoji: "🐸", sky: ["#11201a", "#2d3c24"], ground: "#1f2a18", deco: "swamp", decoColor: "#7fae5a",
    mons: [
      { kind: "slime", name: "Lodo Tóxico", c1: "#8fd14f", c2: "#e3ffb0" },
      { kind: "ghost", name: "Fogo-Fátuo", c1: "#a8f0c8", c2: "#1a3a2a" },
      { kind: "plant", name: "Planta do Brejo", c1: "#6a8a2a", c2: "#e3ffb0" },
    ],
    boss: { kind: "eye", name: "Olho do Brejo", c1: "#9be15d", c2: "#2a3a10" },
  },
  {
    name: "Mina Abandonada", emoji: "⛏️", sky: ["#15110d", "#352a1f"], ground: "#2a2018", deco: "mine", decoColor: "#c9a06a",
    mons: [
      { kind: "spider", name: "Aranha da Mina", c1: "#3a2a20", c2: "#ff9b3d" },
      { kind: "golem", name: "Golem de Carvão", c1: "#3a3630", c2: "#ff8a3d" },
      { kind: "bat", name: "Morcego do Túnel", c1: "#2a2420", c2: "#ffcf3d" },
    ],
    boss: { kind: "spider", name: "Rainha Aracnídea", c1: "#5a1e2a", c2: "#ff4a6a" },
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
    name: "Templo Bicheon", emoji: "⛩️", sky: ["#2a0f14", "#6a2a2a"], ground: "#3a1a18", deco: "pagoda", decoColor: "#ff6a5a",
    mons: [
      { kind: "skeleton", name: "Monge Amaldiçoado", c1: "#efe3c8", c2: "#ff4a3a" },
      { kind: "imp", name: "Oni Menor", c1: "#c4302a", c2: "#ffe27a" },
      { kind: "ghost", name: "Lanterna Assombrada", c1: "#ffcf8a", c2: "#5a1a0a" },
    ],
    boss: { kind: "imp", name: "General Oni", c1: "#8a1a1a", c2: "#ffcf3d" },
  },
  {
    name: "Vulcão Ardente", emoji: "🌋", sky: ["#2a0b08", "#702012"], ground: "#2e1410", deco: "volcano", decoColor: "#ff6a3d",
    mons: [
      { kind: "imp", name: "Diabrete de Brasa", c1: "#e0402a", c2: "#ffd34d" },
      { kind: "slime", name: "Magma Vivo", c1: "#ff6a3d", c2: "#ffe08a" },
      { kind: "snake", name: "Salamandra", c1: "#ff7a2a", c2: "#2a0a0a" },
    ],
    boss: { kind: "golem", name: "Senhor da Lava", c1: "#5a1e10", c2: "#ff7a2a" },
  },
  {
    name: "Oceano Abissal", emoji: "🌊", sky: ["#06142a", "#0f3a5a"], ground: "#0c2a3a", deco: "coral", decoColor: "#4ad1d1",
    mons: [
      { kind: "slime", name: "Água-viva", c1: "#7ad8ff", c2: "#f0fbff" },
      { kind: "eye", name: "Peixe-Lanterna", c1: "#4ad1d1", c2: "#04202a" },
      { kind: "snake", name: "Enguia Elétrica", c1: "#2a7a9a", c2: "#ffe27a" },
    ],
    boss: { kind: "spider", name: "Kraken Jovem", c1: "#5a2a7a", c2: "#4ad1d1" },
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
    name: "Abismo Rubro", emoji: "🩸", sky: ["#14040a", "#4a0a1e"], ground: "#24060e", deco: "spikes", decoColor: "#ff3a5a",
    mons: [
      { kind: "eye", name: "Olho do Abismo", c1: "#ff3a5a", c2: "#14040a" },
      { kind: "spider", name: "Tecelã Rubra", c1: "#3a0a14", c2: "#ff3a5a" },
      { kind: "ghost", name: "Lamento", c1: "#ffb0c0", c2: "#3a0a14" },
    ],
    boss: { kind: "imp", name: "Arquidemônio", c1: "#4a0a14", c2: "#ff6a3d" },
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
export const KILLS_PER_STAGE = 12;
const ROMAN = ["", " II", " III", " IV", " V", " VI", " VII"];

export function scenarioIndex(stage: number) {
  return Math.floor((stage - 1) / STAGES_PER_SCENARIO) % SCENARIOS.length;
}
export function scenarioFor(stage: number) {
  const s = SCENARIOS[scenarioIndex(stage)];
  const cycle = Math.floor((stage - 1) / (STAGES_PER_SCENARIO * SCENARIOS.length));
  return { ...s, title: s.name + (ROMAN[cycle] ?? ` ${cycle + 1}`) };
}

export type Monster = MonDef & { boss: boolean; mapBoss: boolean; elite: boolean; hp: number; max: number; atk: number; spd: number; stage: number };

/** o último chefe de cada mapa (fase 5, 10, 15…) é o Chefe do Mapa, bem mais forte */
export const isMapBossStage = (stage: number) => stage % STAGES_PER_SCENARIO === 0;

const giant = (d: MonDef): MonDef => ({ ...d, name: `${d.name.split(" ")[0]} Gigante` });
export function monsterFor(stage: number, boss: boolean, elite = false): Monster {
  const sc = scenarioFor(stage);
  const mapBoss = boss && isMapBossStage(stage);
  const def = boss ? (mapBoss ? sc.boss : giant(pick(sc.mons))) : pick(sc.mons);
  const mult = mapBoss ? 16 : boss ? 7.5 : elite ? 3 : rnd(0.9, 1.15);
  const hp = Math.round(45 * 1.4 * Math.pow(MON_HP_GROWTH, stage - 1) * mult);
  const atk = 6.5 * 1.25 * Math.pow(MON_ATK_GROWTH, stage - 1) * (mapBoss ? 2.2 : boss ? 1.5 : elite ? 1.4 : 1);
  const name = elite ? `${def.name} Elite` : def.name;
  return { ...def, name, boss, mapBoss, elite, hp, max: hp, atk, spd: mapBoss ? 0.8 : boss ? 0.75 : rnd(0.7, 0.9), stage };
}

/* ------------------------------------------------------------------ */
/* Economia                                                            */
/* ------------------------------------------------------------------ */
export const unit = (lvl: number) => Math.round(10 * Math.pow(1.12, Math.max(1, lvl) - 1));
export const xpReq = (lvl: number) => Math.round(30 * Math.pow(1.16, lvl - 1));
export const potionPrice = (best: number) => unit(best) * 3;
export const CHESTS = {
  c: { name: "Baú de Madeira", minR: 0, luck: 1, price: 15, color: "#b8895a" },
  f: { name: "Baú de Ferro", minR: 0, luck: 1.4, price: 30, color: "#8a93a6" },
  r: { name: "Baú de Prata", minR: 1, luck: 1.6, price: 60, color: "#c9d4e4" },
  e: { name: "Baú de Ouro", minR: 2, luck: 1, price: 250, color: "#ffcf3d" },
  d: { name: "Baú de Diamante", minR: 2, luck: 2.5, price: 600, color: "#5ad1ff" },
  m: { name: "Baú Mítico", minR: 3, luck: 3, price: 1500, color: "#ff5fae" },
  g: { name: "Baú da Guilda", minR: 1, luck: 1.8, price: 0, color: "#ff7ac6" },
} as const;

export const CHEST_ORDER: ChestKind[] = ["c", "f", "r", "e", "d", "m"];
/** sorteia o baú que cai no chão (chefes e elites dão baús melhores) */
export function rollChest(minTier = 0): ChestKind {
  const w = [50, 28, 14, 6, 1.6, 0.4].map((v, i) => (i < minTier ? 0 : v));
  let x = Math.random() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < w.length; i++) {
    x -= w[i];
    if (x <= 0) return CHEST_ORDER[i];
  }
  return CHEST_ORDER[minTier];
}

/** chance (%) de cada raridade num baú */
export function chestOdds(k: ChestKind) {
  const c = CHESTS[k];
  const pool = rarityPool(c.minR, c.luck);
  const total = pool.reduce((a, b) => a + b, 0);
  return pool.map((v) => (v / total) * 100);
}
export type ChestKind = keyof typeof CHESTS;
export const chestPrice = (k: ChestKind, best: number) => CHESTS[k].price * unit(best);
export const sellPrice = (it: Item) => Math.round(unit(it.lvl) * 2 * RARITIES[it.r].mult * (1 + it.plus * 0.5));
export const enhanceCost = (it: Item) => Math.round(unit(it.lvl) * 6 * RARITIES[it.r].mult * Math.pow(1.55, it.plus));
export const enhanceChance = (it: Item) => Math.max(8, 100 - it.plus * 7 - (it.plus >= 10 ? 10 : 0));
/** a partir do +5, falhar pode QUEBRAR o item (some para sempre). Pedra de Proteção evita. */
export const breakChance = (it: Item) => (it.plus < 5 ? 0 : Math.min(60, 10 + (it.plus - 5) * 5));
export const recruitPrice = (h: HeroId, best: number) => HEROES[h].price * unit(Math.max(best, HEROES[h].unlock));
export const DAILY: { id: string; name: string; key: "kills" | "bosses" | "chests" | "items" | "time" | "crafts"; goal: number; reward: { gold?: number; chest?: ChestKind; potions?: number }; label: string }[] = [
  { id: "k150", name: "Derrote 150 monstros", key: "kills", goal: 150, reward: { gold: 40, chest: "f" }, label: "40× ouro da fase + Baú de Ferro" },
  { id: "b5", name: "Derrote 5 chefes", key: "bosses", goal: 5, reward: { chest: "r" }, label: "Baú de Prata" },
  { id: "c3", name: "Abra 3 baús", key: "chests", goal: 3, reward: { gold: 60 }, label: "60× ouro da fase" },
  { id: "i10", name: "Pegue 6 itens", key: "items", goal: 6, reward: { potions: 5 }, label: "5 poções" },
  { id: "t30", name: "Jogue 30 minutos", key: "time", goal: 1800, reward: { chest: "e" }, label: "Baú de Ouro" },
  { id: "f1", name: "Fabrique 1 item na Oficina", key: "crafts", goal: 1, reward: { chest: "f", potions: 2 }, label: "Baú de Ferro + 2 poções" },
];
/* ---------- Mapa de melhorias (permanentes, para todos os heróis) ---------- */
export type Upgrade = { id: string; name: string; icon: string; desc: string; per: number; max: number; base: number; row: number; key: "atk" | "hp" | "def" | "crit" | "spd" | "gold" | "xp" | "drop" };
export const UPGRADES: Upgrade[] = [
  { id: "atk", key: "atk", name: "Treino de Força", icon: "⚔️", desc: "+4% de ataque", per: 4, max: 50, base: 150, row: 0 },
  { id: "hp", key: "hp", name: "Vigor", icon: "❤️", desc: "+5% de vida", per: 5, max: 50, base: 150, row: 0 },
  { id: "def", key: "def", name: "Couraça", icon: "🛡️", desc: "+5% de defesa", per: 5, max: 40, base: 250, row: 1 },
  { id: "gold", key: "gold", name: "Ganância", icon: "🪙", desc: "+5% de ouro", per: 5, max: 40, base: 300, row: 1 },
  { id: "xp", key: "xp", name: "Sabedoria", icon: "📘", desc: "+5% de XP", per: 5, max: 40, base: 300, row: 1 },
  { id: "crit", key: "crit", name: "Olho de Águia", icon: "🎯", desc: "+1% de crítico", per: 1, max: 25, base: 600, row: 2 },
  { id: "spd", key: "spd", name: "Agilidade", icon: "⚡", desc: "+2% de velocidade de ataque", per: 2, max: 25, base: 600, row: 2 },
  { id: "drop", key: "drop", name: "Sorte do Caçador", icon: "🍀", desc: "+6% de chance de item", per: 6, max: 25, base: 900, row: 3 },
];
export const UPGRADE_ROW_REQ = [0, 10, 30, 60];
export const upgradeCost = (u: Upgrade, lv: number) => Math.round(u.base * Math.pow(1.22, lv));
export const upTotal = (s: Save) => Object.values(s.up ?? {}).reduce((a, b) => a + b, 0);
export const upgradeOpen = (s: Save, u: Upgrade) => upTotal(s) >= UPGRADE_ROW_REQ[u.row];
export function upMods(s: Save) {
  const o = { atk: 0, hp: 0, def: 0, crit: 0, spd: 0, gold: 0, xp: 0, drop: 0 };
  for (const u of UPGRADES) o[u.key] += (s.up?.[u.id] ?? 0) * u.per;
  const p = petMods(s);
  o.gold += p.gold;
  o.xp += p.xp;
  return o;
}

/* ------------------------------------------------------------------ */
/* Pets (Invocação estilo MIR4)                                        */
/* ------------------------------------------------------------------ */
export const PET_RARITIES = [
  { name: "Comum", color: "#a3acb9", rate: 50 },
  { name: "Incomum", color: "#4ade80", rate: 30 },
  { name: "Raro", color: "#60a5fa", rate: 14 },
  { name: "Épico", color: "#c084fc", rate: 5 },
  { name: "Lendário", color: "#fb923c", rate: 1 },
];
export type PetSpecies = "chick" | "bunny" | "fox" | "owl" | "wolf" | "turtle" | "unicorn" | "dragon" | "cat" | "tiger" | "lupi";
export type PetDef = {
  id: string; name: string; species: PetSpecies; r: number; desc: string;
  bonus: Partial<Record<"atk" | "hp" | "def" | "crit" | "gold" | "xp", number>>;
  special?: "revive" | "fire" | "heal";
  exclusive?: boolean;
};
export const PETS: PetDef[] = [
  { id: "pintinho", name: "Pintinho", species: "chick", r: 0, desc: "+4% de ouro", bonus: { gold: 4 } },
  { id: "coelho", name: "Coelho Saltitante", species: "bunny", r: 0, desc: "+4% de vida", bonus: { hp: 4 } },
  { id: "raposa", name: "Raposa Esperta", species: "fox", r: 1, desc: "+3% de crítico", bonus: { crit: 3 } },
  { id: "coruja", name: "Coruja Sábia", species: "owl", r: 1, desc: "+8% de XP", bonus: { xp: 8 } },
  { id: "lobo", name: "Lobo Cinzento", species: "wolf", r: 2, desc: "+6% de ataque", bonus: { atk: 6 } },
  { id: "tartaruga", name: "Tartaruga Anciã", species: "turtle", r: 2, desc: "+10% de defesa", bonus: { def: 10 } },
  { id: "unicornio", name: "Unicórnio", species: "unicorn", r: 3, desc: "+6% de vida e cura 8% do grupo a cada 10s", bonus: { hp: 6 }, special: "heal" },
  { id: "dragao", name: "Dragãozinho", species: "dragon", r: 3, desc: "+8% de ataque e sopra fogo no inimigo a cada 8s", bonus: { atk: 8 }, special: "fire" },
  { id: "gato", name: "Gato Celestial", species: "cat", r: 4, desc: "+10% de vida e RESSUSCITA um herói que cair (1 vez por luta)", bonus: { hp: 10 }, special: "revive" },
  { id: "tigre", name: "Tigre Branco", species: "tiger", r: 4, desc: "+12% de ataque e +5% de crítico", bonus: { atk: 12, crit: 5 } },
  // exclusivo: só vem de presente (não sai na invocação)
  { id: "lupi", name: "Lupi", species: "lupi", r: 4, desc: "Gatinha mística de chama violeta: +12% de ataque, +12% de vida, +5% de crítico e RESSUSCITA um herói que cair (1 vez por luta)", bonus: { atk: 12, hp: 12, crit: 5 }, special: "revive", exclusive: true },
];
export const PET_MAX_STARS = 5;
export const petById = (id?: string | null) => PETS.find((p) => p.id === id);
/** cada estrela a mais aumenta o bônus em 25% */
export const petPower = (stars: number) => 1 + (Math.max(1, stars) - 1) * 0.25;
export function petMods(s: Save) {
  const o = { atk: 0, hp: 0, def: 0, crit: 0, gold: 0, xp: 0 };
  const p = petById(s.pets?.active);
  if (!p) return o;
  const k = petPower(s.pets.owned[p.id] ?? 1);
  for (const [key, v] of Object.entries(p.bonus)) o[key as keyof typeof o] += (v as number) * k;
  return o;
}
export const summonCost = (n: number, best: number) => unit(best) * (n >= 10 ? 220 : 25);
export const PITY_LEGEND = 60;

/** poder sugerido para vencer o Chefe do Mapa daquela fase */
export const recPower = (stage: number) => Math.round(60 * Math.pow(1.165, stage - 1));
export type Achievement = { id: string; name: string; icon: string; desc: string; goal: number; val: (s: Save) => number; reward: { gold?: number; chest?: ChestKind; n?: number }; label: string };
const ownedCount = (s: Save) => HERO_IDS.filter((h) => s.heroes[h]?.owned).length;
export const ACHIEVEMENTS: Achievement[] = [
  { id: "k100", name: "Caçador", icon: "🗡️", desc: "Derrote 100 monstros", goal: 100, val: (s) => s.total, reward: { gold: 20 }, label: "20× ouro" },
  { id: "k1000", name: "Exterminador", icon: "⚔️", desc: "Derrote 1.000 monstros", goal: 1000, val: (s) => s.total, reward: { chest: "r", n: 2 }, label: "2 Baús de Prata" },
  { id: "k10000", name: "Lenda da Guilda", icon: "👑", desc: "Derrote 10.000 monstros", goal: 10000, val: (s) => s.total, reward: { chest: "d" }, label: "Baú de Diamante" },
  { id: "s10", name: "Explorador", icon: "🗺️", desc: "Chegue na fase 10", goal: 10, val: (s) => s.best, reward: { gold: 40 }, label: "40× ouro" },
  { id: "s25", name: "Aventureiro", icon: "🧭", desc: "Chegue na fase 25", goal: 25, val: (s) => s.best, reward: { chest: "e" }, label: "Baú de Ouro" },
  { id: "s50", name: "Conquistador", icon: "🏔️", desc: "Chegue na fase 50", goal: 50, val: (s) => s.best, reward: { chest: "d" }, label: "Baú de Diamante" },
  { id: "s80", name: "Volta ao Mundo", icon: "🌍", desc: "Termine os 16 mapas (fase 80)", goal: 81, val: (s) => s.best, reward: { chest: "m" }, label: "Baú Mítico" },
  { id: "mb5", name: "Matador de Chefes", icon: "👹", desc: "Vença 5 Chefes do Mapa", goal: 5, val: (s) => s.rec?.mapBosses ?? 0, reward: { chest: "e" }, label: "Baú de Ouro" },
  { id: "h3", name: "Equipe Formada", icon: "👥", desc: "Libere 3 heróis", goal: 3, val: ownedCount, reward: { gold: 60 }, label: "60× ouro" },
  { id: "h7", name: "Guilda Completa", icon: "🏰", desc: "Libere os 7 heróis", goal: 7, val: ownedCount, reward: { chest: "m" }, label: "Baú Mítico" },
  { id: "c25", name: "Abridor de Baús", icon: "🎁", desc: "Abra 25 baús", goal: 25, val: (s) => s.stats2?.chests ?? 0, reward: { chest: "r", n: 3 }, label: "3 Baús de Prata" },
  { id: "f10", name: "Alquimista", icon: "🧊", desc: "Faça 10 fusões no Cubo", goal: 10, val: (s) => s.stats2?.fusions ?? 0, reward: { chest: "e" }, label: "Baú de Ouro" },
  { id: "r4", name: "Sorte Lendária", icon: "🟠", desc: "Consiga um item Lendário", goal: 4, val: (s) => s.stats2?.bestR ?? 0, reward: { gold: 100 }, label: "100× ouro" },
  { id: "r5", name: "Toque Mítico", icon: "💗", desc: "Consiga um item Mítico", goal: 5, val: (s) => s.stats2?.bestR ?? 0, reward: { chest: "d" }, label: "Baú de Diamante" },
  { id: "p10", name: "Ferreiro Mestre", icon: "🔨", desc: "Aprimore um item até +10", goal: 10, val: (s) => s.stats2?.maxPlus ?? 0, reward: { chest: "e", n: 2 }, label: "2 Baús de Ouro" },
];
export const cubeCost = (r: number, best: number) => Math.round(unit(best) * 4 * Math.pow(2.2, r));
/** chance (%) da fusão dar certo, pela raridade dos 3 itens */
export const CUBE_CHANCE = [100, 100, 85, 60, 40, 25, 15];
export const cubeChance = (r: number) => CUBE_CHANCE[r] ?? 0;

/* ---------- Oficina: desmontar itens e fabricar com receita ---------- */
export type CraftMat = "ore" | "crystal" | "ember";
export const CRAFT_MATS: Record<CraftMat, { name: string; icon: string; color: string; from: string }> = {
  ore: { name: "Minério", icon: "🪨", color: "#a3acb9", from: "monstros e itens Comuns/Incomuns desmontados" },
  crystal: { name: "Cristal", icon: "💎", color: "#60a5fa", from: "elites, chefes e itens Raros/Épicos desmontados" },
  ember: { name: "Brasa Lendária", icon: "🔥", color: "#fb923c", from: "Chefes do Mapa e itens Lendários ou melhores desmontados" },
};
export type CraftBag = Record<CraftMat, number>;
/** receita por raridade: materiais + ouro (em unidades da fase recorde) */
export const CRAFT_RECIPES: { r: number; need: CraftBag; gold: number }[] = [
  { r: 2, need: { ore: 25, crystal: 0, ember: 0 }, gold: 30 },
  { r: 3, need: { ore: 60, crystal: 15, ember: 0 }, gold: 120 },
  { r: 4, need: { ore: 150, crystal: 50, ember: 6 }, gold: 600 },
  { r: 5, need: { ore: 350, crystal: 140, ember: 25 }, gold: 2500 },
];
export const craftGold = (gold: number, best: number) => gold * unit(best);
/** o que um item rende ao ser desmontado (sempre bem menos do que custa fabricar) */
export function salvageOf(it: Item): CraftBag {
  const t: CraftBag[] = [
    { ore: 1, crystal: 0, ember: 0 }, { ore: 3, crystal: 0, ember: 0 }, { ore: 5, crystal: 1, ember: 0 }, { ore: 10, crystal: 4, ember: 0 },
    { ore: 25, crystal: 10, ember: 1 }, { ore: 50, crystal: 25, ember: 5 }, { ore: 80, crystal: 50, ember: 12 },
  ];
  return t[Math.min(it.r, t.length - 1)];
}
/** sorteia se o item é negociável (⚖️ pode ir para o Mercado): só Raro ou melhor */
export function rollTrade(it: Item) {
  if (it.r >= 2 && Math.random() < 0.35) it.trade = true;
  return it;
}
export const MAX_PLUS = 15;
export const BAG_SIZE = 150;
export const SHOP_SIZE = 8;

/* ------------------------------------------------------------------ */
/* Save                                                                */
/* ------------------------------------------------------------------ */
export type HeroSave = { owned: boolean; eq: Partial<Record<Slot, Item>>; hp: number };
export type Daily = { day: string; kills: number; bosses: number; chests: number; items: number; time: number; crafts: number; claimed: string[] };
export type Save = {
  v: 3;
  grantsDone?: number[]; // concessões do servidor já aplicadas (apoio, Sala Secreta, presente)
  autoSell: number; // -1 desligado; 0 vende Comum; 1 vende até Incomum (só os piores que o equipado)
  daily: Daily;
  lvl: number;
  xp: number;
  gold: number;
  stage: number;
  best: number;
  kills: number;
  total: number;
  bosses: number;
  heroes: Record<HeroId, HeroSave>;
  party: HeroId[];
  tree: Record<HeroId, Record<string, number>>;
  cos: { owned: string[]; eq: Record<HeroId, Partial<Record<CosKind, string>>> };
  bagExtra: number;
  protect: number; // Pedras de Proteção (evitam quebrar no aprimoramento)
  useProtect: boolean;
  rec: { dmg: Record<HeroId, number>; best: Record<HeroId, number>; wipes: number; mapBosses: number; time: number; elites: number };
  inv: Item[];
  potions: number;
  autoPot: boolean;
  auto: boolean;
  mode: "advance" | "stage" | "map"; // avançar, repetir a fase ou repetir o mapa
  autoEq: boolean; // equipa sozinho itens melhores
  pets: { owned: Record<string, number>; active: string | null; pity: number; tickets: number; pulls: number }; // estrelas por pet
  ach: string[]; // conquistas já recebidas
  stats2: { chests: number; fusions: number; bestR: number; maxPlus: number };
  up: Record<string, number>; // mapa de melhorias permanentes
  chests: Record<ChestKind, number>;
  shop: { items: Item[]; at: number };
  lastSeen: number;
  mats: CraftBag; // materiais da Oficina
  giftsDone: number[]; // presentes do dono já recebidos
  wipeId: number; // última temporada (wipe) que este save conhece
  mounts: { owned: string[]; active: string | null };
  explore: { hero: HeroId | null; kills: number; exItems: number; claimed: number[]; bossDmg: number; bossKills: number; bigPots: number; elixirs: number; afk: { spot: number; since: number; hero: HeroId; map?: number } | null; pk: number; deaths: number; mode: "paz" | "hostil" | "massacre"; boxes: number[]; leaders: number; mats: Record<MatKind, number>; gathered: number; loot: LootChest[] };
};

function starter(cls: HeroId, name: string): Item {
  const it = makeItem(1, { slot: "weapon", cls });
  it.r = 0;
  it.name = name;
  return it;
}

function fresh(): Save {
  return {
    v: 3, lvl: 1, xp: 0, gold: 0, stage: 1, best: 1, kills: 0, total: 0, bosses: 0, autoSell: -1,
    daily: { day: todayKey(), kills: 0, bosses: 0, chests: 0, items: 0, time: 0, crafts: 0, claimed: [] },
    heroes: {
      liss: { owned: true, eq: { weapon: starter("liss", "Espada de Treino") }, hp: 9999 },
      kael: { owned: false, eq: {}, hp: 9999 },
      nyra: { owned: false, eq: {}, hp: 9999 },
      tora: { owned: false, eq: {}, hp: 9999 },
      sweet: { owned: false, eq: {}, hp: 9999 },
      tome: { owned: false, eq: {}, hp: 9999 },
      grigri: { owned: false, eq: {}, hp: 9999 },
      rubi: { owned: false, eq: {}, hp: 9999 },
    },
    party: ["liss"],
    tree: { liss: {}, kael: {}, nyra: {}, tora: {}, sweet: {}, tome: {}, grigri: {}, rubi: {} },
    cos: { owned: [], eq: { liss: {}, kael: {}, nyra: {}, tora: {}, sweet: {}, tome: {}, grigri: {}, rubi: {} } },
    grantsDone: [],
    bagExtra: 0, protect: 2, useProtect: true,
    rec: {
      dmg: { liss: 0, kael: 0, nyra: 0, tora: 0, sweet: 0, tome: 0, grigri: 0, rubi: 0 },
      best: { liss: 0, kael: 0, nyra: 0, tora: 0, sweet: 0, tome: 0, grigri: 0, rubi: 0 },
      wipes: 0, mapBosses: 0, time: 0, elites: 0,
    },
    inv: [], potions: 3, autoPot: true, auto: true, mode: "advance", up: {}, autoEq: false, ach: [],
    pets: { owned: {}, active: null, pity: 0, tickets: 3, pulls: 0 },
    stats2: { chests: 0, fusions: 0, bestR: 0, maxPlus: 0 },
    chests: { c: 1, f: 0, r: 0, e: 0, d: 0, m: 0, g: 0 }, shop: { items: [], at: 0 }, lastSeen: 0,
    mats: { ore: 0, crystal: 0, ember: 0 }, giftsDone: [], wipeId: 0,
    mounts: { owned: [], active: null },
    explore: { hero: null, kills: 0, exItems: 0, claimed: [], bossDmg: 0, bossKills: 0, bigPots: 2, elixirs: 1, afk: null, pk: 0, deaths: 0, mode: "paz", boxes: Array(18).fill(0), leaders: 0, mats: { herb: 0, ore: 0, crystal: 0, ember: 0 }, gathered: 0, loot: [] },
  };
}

/** converte o save antigo (só a Liss) para o novo */
export function normalizeSave(raw: Record<string, unknown>): Save {
  return migrate(raw);
}

export const todayKey = () => {
  const d = new Date();
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
};

function migrate(raw: Record<string, unknown>): Save {
  const f = fresh();
  if (raw.v === 2 || raw.v === 3) {
    const s = { ...f, ...raw } as Save;
    if (raw.v === 2) {
      // v3: heróis voltam a ser bloqueados (liberar com poder + moedas). Equipamentos ficam guardados neles.
      for (const h of HERO_IDS) if (h !== "liss" && s.heroes?.[h]) s.heroes[h] = { ...s.heroes[h], owned: false };
      if (s.tree) for (const h of HERO_IDS) if (h !== "liss") s.tree[h] = {};
      s.party = ["liss"];
      s.v = 3;
    }
    if (!s.daily || s.daily.day !== todayKey()) s.daily = { ...f.daily };
    if (s.autoSell === undefined) s.autoSell = -1;
    if (!s.mode) s.mode = s.auto === false ? "stage" : "advance";
    if (!s.up) s.up = {};
    if (s.autoEq === undefined) s.autoEq = false;
    s.pets = { ...f.pets, ...(s.pets ?? {}), owned: { ...(s.pets?.owned ?? {}) } };
    if (!s.ach) s.ach = [];
    s.stats2 = { ...f.stats2, ...(s.stats2 ?? {}) };
    s.explore = { ...f.explore, ...(s.explore ?? {}), claimed: [...(s.explore?.claimed ?? [])].slice(-30) };
    s.explore.boxes = Array.from({ length: 18 }, (_, i) => Number(s.explore.boxes?.[i] ?? 0));
    s.mounts = { owned: [...(s.mounts?.owned ?? [])], active: s.mounts?.active ?? null };
    s.explore.mats = { herb: 0, ore: 0, crystal: 0, ember: 0, ...(s.explore.mats ?? {}) };
    s.explore.loot = [...(s.explore.loot ?? [])].slice(0, 40);
    s.mats = { ...f.mats, ...(s.mats ?? {}) };
    if (!Array.isArray(s.giftsDone)) s.giftsDone = [];
    if (typeof s.wipeId !== "number") s.wipeId = 0;
    s.daily.crafts ??= 0;
    if (typeof s.bagExtra !== "number") s.bagExtra = 0;
    if (typeof s.protect !== "number") s.protect = 2;
    if (typeof s.useProtect !== "boolean") s.useProtect = true;
    s.heroes = { ...f.heroes, ...(s.heroes ?? {}) };
    s.chests = { ...f.chests, ...(s.chests ?? {}) };
    s.tree = { ...f.tree, ...(s.tree ?? {}) };
    s.cos = { owned: s.cos?.owned ?? [], eq: { ...f.cos.eq, ...(s.cos?.eq ?? {}) } };
    s.rec = { ...f.rec, ...(s.rec ?? {}), dmg: { ...f.rec.dmg, ...(s.rec?.dmg ?? {}) }, best: { ...f.rec.best, ...(s.rec?.best ?? {}) } };
    if (!s.party?.length) s.party = ["liss"];
    if (!Array.isArray(s.grantsDone)) s.grantsDone = [];
    return s;
  }
  const old = raw as Record<string, unknown> & { eq?: Partial<Record<Slot, Item>> };
  const s: Save = { ...f, ...(old as object), v: 3 } as Save;
  const eq = old.eq ?? {};
  if (eq.weapon) eq.weapon.cls = "liss";
  s.heroes = { ...f.heroes, liss: { owned: true, eq, hp: 9999 } };
  s.party = ["liss"];
  s.chests = { ...f.chests, ...((old.chests as object) ?? {}) };
  for (const it of s.inv ?? []) if (it.slot === "weapon" && !it.cls) it.cls = "liss";
  s.shop = { items: [], at: 0 };
  delete (s as unknown as Record<string, unknown>).eq;
  delete (s as unknown as Record<string, unknown>).hp;
  return s;
}

export type FeedSource = "drop" | "bau" | "cubo" | "invocacao" | "loja" | "oficina" | "chefe" | "exploracao" | "mundial";
/** raridade mínima para aparecer no mural: item Lendário (4) ou pet Épico (3) */
export const FEED_MIN_ITEM = 4;
export const FEED_MIN_PET = 3;

/* ------------------------------------------------------------------ */
/* Montarias                                                           */
/* ------------------------------------------------------------------ */
export type MountDef = { id: string; name: string; r: number; speed: number; atk: number; hp: number; desc: string; exclusive?: boolean };
/** r usa as cores de RARITIES (2 Raro … 6 Divino) */
export const MOUNTS: MountDef[] = [
  { id: "lobo", name: "Lobo Sombrio", r: 2, speed: 30, atk: 3, hp: 3, desc: "Rápido e fiel." },
  { id: "tigre", name: "Tigre de Guerra", r: 3, speed: 40, atk: 5, hp: 5, desc: "Listras de batalha." },
  { id: "cavalo", name: "Cavalo Celestial", r: 4, speed: 50, atk: 8, hp: 8, desc: "Crina de nuvem dourada." },
  { id: "dragao", name: "Dragão Ancestral", r: 5, speed: 60, atk: 12, hp: 10, desc: "Escamas que brilham em brasa." },
  { id: "fenix", name: "Fênix Primordial", r: 6, speed: 75, atk: 15, hp: 15, desc: "Renasce das próprias chamas." },
  // exclusiva: só vem de presente (não cai em sorteio)
  { id: "pata", name: "Pata Sombria Encantada", r: 6, speed: 85, atk: 18, hp: 18, desc: "Gata mística de chama violeta, com sela encantada.", exclusive: true },
];
export const mountById = (id?: string | null) => MOUNTS.find((m) => m.id === id) ?? null;
/** sorteia uma montaria: quanto maior a sorte, mais chance das raras */
export function rollMount(luck = 1) {
  const pool = MOUNTS.filter((m) => !m.exclusive);
  const w = pool.map((m) => [50, 30, 14, 5, 1][m.r - 2] * (m.r >= 4 ? luck : 1));
  let x = Math.random() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < pool.length; i++) { x -= w[i]; if (x <= 0) return pool[i]; }
  return pool[0];
}

/* ------------------------------------------------------------------ */
/* Materiais de coleta e alquimia (Exploração)                          */
/* ------------------------------------------------------------------ */
export type MatKind = "herb" | "ore" | "crystal" | "ember";
export const MATS: Record<MatKind, { name: string; icon: string; color: string }> = {
  herb: { name: "Erva Medicinal", icon: "🌿", color: "#4ade80" },
  ore: { name: "Minério Dourado", icon: "🪨", color: "#fbbf24" },
  crystal: { name: "Cristal Sombrio", icon: "💎", color: "#a78bfa" },
  ember: { name: "Brasa Vulcânica", icon: "🔥", color: "#fb923c" },
};
/** material de cada spot (s1…s6) */
export const SPOT_MAT: MatKind[] = ["herb", "herb", "ore", "crystal", "crystal", "ember"];
export type Recipe = { id: string; name: string; icon: string; need: Partial<Record<MatKind, number>>; desc: string };
export const RECIPES: Recipe[] = [
  { id: "pot", name: "5 Poções de Vida", icon: "🧪", need: { herb: 3 }, desc: "Cada uma cura 45%." },
  { id: "big", name: "Poção Grande", icon: "❤️‍🔥", need: { herb: 4, crystal: 1 }, desc: "Enche a vida toda." },
  { id: "elixir", name: "Elixir de Fúria", icon: "⚗️", need: { ember: 2, crystal: 2 }, desc: "+30% de ataque por 60s." },
  { id: "ticket", name: "Pergaminho de Invocação", icon: "📜", need: { crystal: 3, ember: 3 }, desc: "1 tiro de invocação de pet." },
  { id: "gold", name: "Barra de Ouro", icon: "🪙", need: { ore: 5 }, desc: "Vende ao mercador por bastante ouro." },
];
/** baús que os chefes mundiais derrubam no chão (estilo MIR4) */
export const LOOT_TIERS = [
  { name: "Baú Azul", color: "#60a5fa", minR: 5, maxR: 7, luck: 2 },
  { name: "Baú Roxo", color: "#c084fc", minR: 6, maxR: 8, luck: 3 },
  { name: "Baú Dourado", color: "#fbbf24", minR: 6, maxR: 9, luck: 5 },
  { name: "Baú Vermelho", color: "#ef4444", minR: 7, maxR: 10, luck: 9 },
];
export type LootChest = { id: string; tier: number; map: number; src: "mundial" | "gm"; x: number; y: number; lvl: number };
/** altar do spot: +25% XP e +25% drop por 10 min */
export const ALTAR_COST = 5;

/* ------------------------------------------------------------------ */
/* Modo Exploração                                                     */
/* ------------------------------------------------------------------ */
export type ExploreSpot = {
  id: string; name: string; x: number; y: number; r: number;
  dl: number; // nível acima da sua melhor fase
  xpMul: number; exChance: number; exLuck: number; kinds: MonsterKind[]; ground: string;
};
/** mapa 2400×1500: acampamento embaixo à esquerda, chefe mundial em cima à direita */
export const EXPLORE_W = 2400;
export const EXPLORE_H = 1500;
export const EXPLORE_CAMP = { x: 230, y: 1260, r: 150 };
export const EXPLORE_BOSS_AREA = { x: 2020, y: 330, r: 270 };
export const EXPLORE_SPOTS: ExploreSpot[] = [
  { id: "s1", name: "Bosque dos Brotos", x: 560, y: 1120, r: 175, dl: -6, xpMul: 2.5, exChance: 0.012, exLuck: 1, kinds: ["slime", "mushroom", "plant"], ground: "#3f6b3a" },
  { id: "s2", name: "Pântano Sombrio", x: 980, y: 1250, r: 175, dl: -1, xpMul: 3, exChance: 0.018, exLuck: 1.3, kinds: ["snake", "spider", "plant"], ground: "#34503f" },
  { id: "s3", name: "Ruínas Esquecidas", x: 860, y: 700, r: 180, dl: 4, xpMul: 3.5, exChance: 0.024, exLuck: 1.7, kinds: ["skeleton", "ghost", "golem"], ground: "#5a5148" },
  { id: "s4", name: "Caverna de Cristal", x: 1400, y: 1050, r: 180, dl: 9, xpMul: 4.2, exChance: 0.03, exLuck: 2.2, kinds: ["bat", "eye", "golem"], ground: "#3c3f66" },
  { id: "s5", name: "Templo do Vazio", x: 1350, y: 430, r: 185, dl: 15, xpMul: 5, exChance: 0.038, exLuck: 3, kinds: ["imp", "ghost", "eye"], ground: "#4a2f5c" },
  { id: "s6", name: "Cratera Vulcânica", x: 1900, y: 1000, r: 190, dl: 22, xpMul: 6, exChance: 0.05, exLuck: 4, kinds: ["imp", "golem", "spider"], ground: "#5c2e22" },
];
/* ---------- mapas da Exploração (o mesmo desenho, cada vez mais forte) ---------- */
export type ExploreMap = {
  id: number; name: string; icon: string; desc: string; minLvl: number;
  dl: number; xp: number; ex: number; luck: number; theme: string;
  boss: string; spots: { name: string; kinds: MonsterKind[] }[];
};
export const EXPLORE_MAPS: ExploreMap[] = [
  { id: 1, name: "Vale Esquecido", icon: "🌲", desc: "Florestas, ruínas e a cratera do Imperador.", minLvl: 1, dl: 0, xp: 1, ex: 1, luck: 1, theme: "vale",
    boss: "Imperador do Abismo", spots: [] },
  { id: 2, name: "Terras Congeladas", icon: "❄️", desc: "Neve eterna, monstros 25 níveis acima, XP ×1,8 e itens melhores.", minLvl: 50, dl: 25, xp: 1.8, ex: 1.5, luck: 2.2, theme: "gelo",
    boss: "Rainha do Gelo Eterno", spots: [
      { name: "Bosque Nevado", kinds: ["slime", "bat", "plant"] }, { name: "Lago Congelado", kinds: ["snake", "ghost", "spider"] },
      { name: "Fortaleza de Gelo", kinds: ["skeleton", "golem", "ghost"] }, { name: "Gruta Azul", kinds: ["bat", "eye", "golem"] },
      { name: "Pico das Nevascas", kinds: ["imp", "ghost", "eye"] }, { name: "Trono de Cristal", kinds: ["golem", "spider", "imp"] },
    ] },
  { id: 3, name: "Reino Infernal", icon: "🔥", desc: "O lugar mais perigoso: monstros 55 níveis acima, XP ×3 e as raridades mais altas.", minLvl: 80, dl: 55, xp: 3, ex: 2.2, luck: 4, theme: "inferno",
    boss: "Senhor das Chamas Eternas", spots: [
      { name: "Campos de Cinzas", kinds: ["imp", "skeleton", "plant"] }, { name: "Rio de Sangue", kinds: ["snake", "spider", "ghost"] },
      { name: "Cidadela Negra", kinds: ["skeleton", "golem", "imp"] }, { name: "Fornalha Demoníaca", kinds: ["golem", "eye", "imp"] },
      { name: "Portão do Caos", kinds: ["ghost", "eye", "spider"] }, { name: "Coração do Inferno", kinds: ["imp", "golem", "eye"] },
    ] },  { id: 4, name: "Terras Selvagens", icon: "🌄", desc: "O maior mundo aberto: floresta, pântano, montanhas com neve, cânion, deserto, rio e lago. Monstros +10 níveis, XP ×1,4.", minLvl: 1, dl: 10, xp: 1.4, ex: 1.2, luck: 1.5, theme: "selva",
    boss: "Colosso da Montanha", spots: [] },
];
/** só os mapas 1–3 se ligam pela fronteira; as Terras Selvagens são separadas (entra pelo menu Mapas) */
export const CHAIN_MAPS = 3;
export const mapById = (id?: number | null) => EXPLORE_MAPS.find((m) => m.id === id) ?? EXPLORE_MAPS[0];
/** spots de um mapa (mesmas posições, mais fortes nos mapas seguintes) */
export function spotsFor(mapId = 1): ExploreSpot[] {
  const M = mapById(mapId);
  if (M.id === 1) return EXPLORE_SPOTS;
  if (M.id === 4) return SELVA.spots.map((sp, i) => {
    const base = EXPLORE_SPOTS[i];
    return { ...base, id: `i${i + 1}`, name: sp.name, x: sp.x, y: sp.y, r: sp.r, kinds: sp.kinds.map((k) => (k === "golem" ? "golemr" : k)) as MonsterKind[], ground: "transparent",
      dl: base.dl + M.dl, xpMul: Math.round(base.xpMul * M.xp * 10) / 10, exChance: base.exChance * M.ex, exLuck: base.exLuck * M.luck };
  });
  return EXPLORE_SPOTS.map((sp, i) => ({
    ...sp, name: M.spots[i]?.name ?? sp.name, kinds: M.spots[i]?.kinds ?? sp.kinds,
    dl: sp.dl + M.dl, xpMul: Math.round(sp.xpMul * M.xp * 10) / 10, exChance: sp.exChance * M.ex, exLuck: sp.exLuck * M.luck,
  }));
}

/** chances de raridade dos itens exclusivos (Lendário em diante) */
const EX_RARITY_W = [0, 0, 0, 0, 64, 25, 8, 2.2, 0.8, 0.15, 0.03];
export function rollExRarity(luck = 1, minR = 4, maxR = NORMAL_MAX_R) {
  const pool = EX_RARITY_W.map((w, i) => (i < minR || i > maxR ? 0 : w * (i >= 7 ? luck : i >= 5 ? Math.sqrt(luck) : 1)));
  const total = pool.reduce((a, b) => a + b, 0);
  let x = Math.random() * total;
  for (let i = 0; i < pool.length; i++) { x -= pool[i]; if (x <= 0) return i; }
  return minR;
}
const EX_PREFIX = ["Relíquia", "Fragmento", "Eco", "Herança", "Selo"];
/** item exclusivo da Exploração: nome próprio, status 20% maiores */
/** Ancestral, Celestial e Primordial (8–10) só saem dos chefes mundiais: o resto do jogo fica até Cósmico (7) */
export function makeExploreItem(lvl: number, opts: { classes?: HeroId[]; luck?: number; minR?: number; maxR?: number; slot?: Slot; cls?: HeroId } = {}): Item {
  const r = rollExRarity(opts.luck ?? 1, Math.min(opts.minR ?? 4, opts.maxR ?? NORMAL_MAX_R), opts.maxR ?? NORMAL_MAX_R);
  const it = makeItem(lvl, { classes: opts.classes, slot: opts.slot, cls: opts.cls, minR: Math.min(r, NORMAL_MAX_R) });
  const scale = (RARITIES[r].mult / RARITIES[it.r].mult) * 1.2;
  it.r = r;
  it.atk *= scale; it.hp *= scale; it.def *= scale;
  it.crit = it.crit ? it.crit + r * 0.5 : it.crit;
  it.spd = it.spd ? it.spd + r * 0.5 : it.spd;
  it.gold = it.gold ? it.gold * 1.3 : it.gold;
  it.ex = true;
  const base = it.name.split(" ")[0];
  it.name = `${pick(EX_PREFIX)}: ${base} ${pick(SUFFIX[r])}`;
  return it;
}
/** monstro de um spot (para 1 herói sozinho) */
export function exploreMonster(spot: ExploreSpot, best: number) {
  const lvl = Math.max(1, best + spot.dl);
  const kind = pick(spot.kinds);
  const elite = Math.random() < 0.08;
  const hp = Math.round(45 * Math.pow(MON_HP_GROWTH, lvl - 1) * 0.8 * (elite ? 3 : 1));
  const atk = 6.5 * Math.pow(MON_ATK_GROWTH, lvl - 1) * 0.75 * (elite ? 1.5 : 1);
  return { kind, lvl, elite, hp, max: hp, atk };
}

/* ------------------------------------------------------------------ */
/* Bônus de conjunto (estilo MIR4): raridade mínima dos 7 itens e soma dos aprimoramentos */
/* ------------------------------------------------------------------ */
export const RARITY_SET = [
  { r: 2, pct: 3 }, { r: 3, pct: 6 }, { r: 4, pct: 10 }, { r: 5, pct: 15 }, { r: 6, pct: 22 }, { r: 7, pct: 30 },
];
export const PLUS_SET = [
  { plus: 14, pct: 2 }, { plus: 35, pct: 5 }, { plus: 56, pct: 9 }, { plus: 84, pct: 14 }, { plus: 105, pct: 20 },
];
export function setInfo(s: Save, h: HeroId) {
  const eq = s.heroes[h]?.eq ?? {};
  const items = SLOTS.map((x) => eq[x.id]).filter(Boolean) as Item[];
  const full = items.length === SLOTS.length;
  const minR = full ? Math.min(...items.map((x) => x.r)) : -1;
  const plusTotal = items.reduce((a, x) => a + x.plus, 0);
  const rSet = [...RARITY_SET].reverse().find((x) => minR >= x.r) ?? null;
  const rNext = RARITY_SET.find((x) => x.r > minR) ?? null;
  const pSet = [...PLUS_SET].reverse().find((x) => plusTotal >= x.plus) ?? null;
  const pNext = PLUS_SET.find((x) => x.plus > plusTotal) ?? null;
  // quantos itens já têm a raridade do próximo nível de conjunto
  const rNextHave = rNext ? items.filter((x) => x.r >= rNext.r).length : SLOTS.length;
  return { full, minR, plusTotal, rSet, rNext, rNextHave, pSet, pNext, pct: (rSet?.pct ?? 0) + (pSet?.pct ?? 0) };
}

export function heroStats(s: Save, h: HeroId) {
  const b = HEROES[h].base;
  const t = treeMods(s, h);
  let atk = b.atk + s.lvl * b.atkL, hp = b.hp + s.lvl * b.hpL, def = s.lvl * b.defL, crit = b.crit, spd = 0, gold = 0;
  for (const it of Object.values(s.heroes[h].eq)) {
    if (!it) continue;
    const e = eff(it);
    atk += e.atk; hp += e.hp; def += e.def; crit += e.crit; spd += e.spd; gold += e.gold;
  }
  const U = upMods(s);
  const P = petMods(s);
  U.atk += P.atk; U.hp += P.hp; U.def += P.def; U.crit += P.crit;
  const SB = setInfo(s, h).pct;
  const MT = mountById(s.mounts?.active);
  if (MT) { U.atk += MT.atk; U.hp += MT.hp; }
  atk *= (1 + t.atkPct / 100) * (1 + U.atk / 100) * (1 + SB / 100);
  hp *= (1 + t.hpPct / 100) * (1 + U.hp / 100) * (1 + SB / 100);
  def *= (1 + t.defPct / 100) * (1 + U.def / 100) * (1 + SB / 100);
  crit += t.crit + U.crit;
  spd += t.aspdPct + U.spd;
  const aspd = Math.min(4, b.aspd * (1 + spd / 100));
  const critC = Math.min(75, crit);
  return {
    atk: Math.round(atk),
    hp: Math.round(hp),
    def: Math.round(def),
    crit: critC,
    aspd,
    gold,
    dps: Math.round(atk * aspd * (1 + critC / 100)),
    power: Math.round(atk * 3 + hp * 0.35 + def * 2.5 + critC * 4 + spd * 3),
    mods: t,
  };
}

/* ------------------------------------------------------------------ */
/* Árvore de habilidades                                               */
/* ------------------------------------------------------------------ */
export type TreeNode = {
  id: string;
  name: string;
  icon: string;
  tier: 1 | 2 | 3;
  max: number;
  desc: string;
  mod: Partial<Record<"atkPct" | "hpPct" | "defPct" | "crit" | "aspdPct" | "skillPct" | "cdr" | "heal" | "buffTime" | "stun" | "shieldPct", number>>;
  flag?: string;
};
export const TIER_REQ = { 1: 0, 2: 5, 3: 10 } as const;

export const TREE: Record<HeroId, TreeNode[]> = {
  liss: [
    { id: "edge", name: "Lâmina Afiada", icon: "🗡️", tier: 1, max: 5, desc: "+6% de ataque por nível", mod: { atkPct: 6 } },
    { id: "skin", name: "Pele de Pétala", icon: "🌷", tier: 1, max: 5, desc: "+8% de vida por nível", mod: { hpPct: 8 } },
    { id: "bloom", name: "Florescer", icon: "💗", tier: 2, max: 3, desc: "Pétalas Curativas cura +6% a mais por nível", mod: { heal: 6 } },
    { id: "wind", name: "Vento de Pétalas", icon: "🍃", tier: 2, max: 3, desc: "-1s na recarga da habilidade por nível", mod: { cdr: 1 } },
    { id: "bless", name: "Bênção da Sakura", icon: "🌸", tier: 3, max: 1, desc: "Depois da cura, o grupo ganha +25% de ataque por 5s", mod: {}, flag: "bless" },
  ],
  kael: [
    { id: "aim", name: "Mira Certeira", icon: "🎯", tier: 1, max: 5, desc: "+3% de crítico por nível", mod: { crit: 3 } },
    { id: "quick", name: "Dedos Ágeis", icon: "⚡", tier: 1, max: 5, desc: "+5% de velocidade de ataque por nível", mod: { aspdPct: 5 } },
    { id: "herb", name: "Erva Potente", icon: "🌿", tier: 2, max: 3, desc: "Erva Verde dura +1,5s por nível", mod: { buffTime: 1.5 } },
    { id: "heavy", name: "Flecha Pesada", icon: "🏹", tier: 2, max: 3, desc: "Flecha Perfurante +25% de dano por nível", mod: { skillPct: 25 } },
    { id: "multi", name: "Chuva de Flechas", icon: "🌧️", tier: 3, max: 1, desc: "15% de chance de disparar 3 flechas de uma vez", mod: {}, flag: "multi" },
  ],
  nyra: [
    { id: "int", name: "Intelecto", icon: "📘", tier: 1, max: 5, desc: "+7% de ataque por nível", mod: { atkPct: 7 } },
    { id: "focus", name: "Foco Arcano", icon: "🔮", tier: 1, max: 5, desc: "+4% de crítico por nível", mod: { crit: 4 } },
    { id: "big", name: "Meteoro Maior", icon: "☄️", tier: 2, max: 3, desc: "Meteoro +30% de dano por nível", mod: { skillPct: 30 } },
    { id: "daze", name: "Atordoar", icon: "💫", tier: 2, max: 3, desc: "Meteoro atordoa +0,5s por nível", mod: { stun: 0.5 } },
    { id: "rain", name: "Chuva de Meteoros", icon: "🌠", tier: 3, max: 1, desc: "O meteoro cai duas vezes", mod: {}, flag: "double" },
  ],
  tora: [
    { id: "tough", name: "Robustez", icon: "💪", tier: 1, max: 5, desc: "+10% de vida por nível", mod: { hpPct: 10 } },
    { id: "plate", name: "Placas de Aço", icon: "🛡️", tier: 1, max: 5, desc: "+8% de defesa por nível", mod: { defPct: 8 } },
    { id: "wall", name: "Muralha Reforçada", icon: "🧱", tier: 2, max: 3, desc: "Escudo absorve +8% a mais por nível", mod: { shieldPct: 8 } },
    { id: "taunt", name: "Grito de Guerra", icon: "📣", tier: 2, max: 3, desc: "-1s na recarga da Muralha por nível", mod: { cdr: 1 } },
    { id: "thorns", name: "Espinhos", icon: "🌵", tier: 3, max: 1, desc: "Devolve 30% do dano recebido ao inimigo", mod: {}, flag: "thorns" },
  ],
  sweet: [
    { id: "claw", name: "Unhas Afiadas", icon: "🐾", tier: 1, max: 5, desc: "+5% de velocidade de ataque por nível", mod: { aspdPct: 5 } },
    { id: "luck", name: "Sorte de Gato", icon: "🍀", tier: 1, max: 5, desc: "+3% de crítico por nível", mod: { crit: 3 } },
    { id: "purr", name: "Ronronar", icon: "💤", tier: 2, max: 3, desc: "Miado Fofo cura +5% a mais por nível", mod: { heal: 5 } },
    { id: "whisk", name: "Bigodes Atentos", icon: "〰️", tier: 2, max: 3, desc: "-1s na recarga do Miado por nível", mod: { cdr: 1 } },
    { id: "nine", name: "Sete Vidas", icon: "😺", tier: 3, max: 1, desc: "Uma vez por luta, quem cair levanta com 40% da vida", mod: {}, flag: "nine" },
  ],
  tome: [
    { id: "brute", name: "Força Bruta", icon: "💥", tier: 1, max: 5, desc: "+6% de ataque por nível", mod: { atkPct: 6 } },
    { id: "black", name: "Armadura Negra", icon: "🖤", tier: 1, max: 5, desc: "+8% de defesa por nível", mod: { defPct: 8 } },
    { id: "fat", name: "Vaca Gorda", icon: "🐮", tier: 2, max: 3, desc: "Mão de Vaca +35% de dano por nível", mod: { skillPct: 35 } },
    { id: "stamp", name: "Estouro da Boiada", icon: "🌪️", tier: 2, max: 3, desc: "-1s na recarga da Mão de Vaca por nível", mod: { cdr: 1 } },
    { id: "herd", name: "Boiada", icon: "🐄", tier: 3, max: 1, desc: "Invoca três vacas de uma vez (dano dobrado)", mod: {}, flag: "herd" },
  ],
  grigri: [
    { id: "dark", name: "Poder Sombrio", icon: "🌑", tier: 1, max: 5, desc: "+7% de ataque por nível", mod: { atkPct: 7 } },
    { id: "eyes", name: "Olhar Hipnótico", icon: "👁️", tier: 1, max: 5, desc: "+4% de crítico por nível", mod: { crit: 4 } },
    { id: "flame", name: "Fogo Roxo", icon: "🔥", tier: 2, max: 3, desc: "Chamas do Vazio +30% de dano por nível", mod: { skillPct: 30 } },
    { id: "long", name: "Maldição Longa", icon: "⏳", tier: 2, max: 3, desc: "Maldição dura +1,5s por nível", mod: { buffTime: 1.5 } },
    { id: "pact", name: "Pacto do Vazio", icon: "🕳️", tier: 3, max: 1, desc: "A maldição faz o inimigo receber +50% de dano (em vez de 25%)", mod: {}, flag: "pact" },
  ],
  rubi: [
    { id: "aim", name: "Mira Certeira", icon: "🎯", tier: 1, max: 5, desc: "+5% de crítico por nível", mod: { crit: 5 } },
    { id: "trigger", name: "Gatilho Leve", icon: "⚡", tier: 1, max: 5, desc: "+6% de velocidade de ataque por nível", mod: { aspdPct: 6 } },
    { id: "hollow", name: "Bala Rubra", icon: "💥", tier: 2, max: 3, desc: "Chuva de Balas +30% de dano por nível", mod: { skillPct: 30 } },
    { id: "reload", name: "Recarga Rápida", icon: "🔁", tier: 2, max: 3, desc: "-1s na recarga da Chuva de Balas por nível", mod: { cdr: 1 } },
    { id: "storm", name: "Tempestade de Chumbo", icon: "🌪️", tier: 3, max: 1, desc: "A Chuva de Balas dispara 10 tiros em vez de 6", mod: {}, flag: "storm" },
  ],
};

export function treeMods(s: Save, h: HeroId) {
  const out = { atkPct: 0, hpPct: 0, defPct: 0, crit: 0, aspdPct: 0, skillPct: 0, cdr: 0, heal: 0, buffTime: 0, stun: 0, shieldPct: 0, flags: [] as string[] };
  const ranks = s.tree?.[h] ?? {};
  for (const n of TREE[h]) {
    const r = ranks[n.id] ?? 0;
    if (!r) continue;
    for (const [k, v] of Object.entries(n.mod)) (out as Record<string, number | string[]>)[k] = ((out as Record<string, number>)[k] ?? 0) + (v as number) * r;
    if (n.flag) out.flags.push(n.flag);
  }
  return out;
}
export const treeSpent = (s: Save, h: HeroId) => Object.values(s.tree?.[h] ?? {}).reduce((a, b) => a + b, 0);
export const pointsTotal = (s: Save) => Math.max(0, s.lvl - 1) + (s.rec?.mapBosses ?? 0);
export const pointsLeft = (s: Save) => pointsTotal(s) - HERO_IDS.reduce((a, h) => a + treeSpent(s, h), 0);

/* ------------------------------------------------------------------ */
/* Visual: roupas e acessórios                                         */
/* ------------------------------------------------------------------ */
export type CosKind = "outfit" | "head" | "back" | "skin";
export type Cosmetic = { id: string; kind: CosKind; name: string; price: number; r: number; c1: string; c2: string };
export const COSMETICS: Cosmetic[] = [
  { id: "o-noite", kind: "outfit", name: "Traje Noturno", price: 20, r: 1, c1: "#2a2f4a", c2: "#121528" },
  { id: "o-rosa", kind: "outfit", name: "Traje Cerejeira", price: 25, r: 1, c1: "#ff9fcf", c2: "#b8467a" },
  { id: "o-mata", kind: "outfit", name: "Traje do Caçador", price: 25, r: 1, c1: "#3f6a3a", c2: "#1f3a1c" },
  { id: "o-real", kind: "outfit", name: "Traje Real", price: 60, r: 2, c1: "#2a3fa8", c2: "#ffcf3d" },
  { id: "o-sangue", kind: "outfit", name: "Traje Rubro", price: 60, r: 2, c1: "#a8182a", c2: "#2a0a10" },
  { id: "o-neve", kind: "outfit", name: "Traje da Neve", price: 80, r: 3, c1: "#eaf4ff", c2: "#7ab8e8" },
  { id: "o-ouro", kind: "outfit", name: "Traje Dourado", price: 200, r: 4, c1: "#ffcf3d", c2: "#8a5a10" },
  { id: "o-vazio", kind: "outfit", name: "Traje do Vazio", price: 400, r: 5, c1: "#1a0a2a", c2: "#b04aff" },
  { id: "h-gato", kind: "head", name: "Orelhas de Gato", price: 30, r: 1, c1: "#2a2320", c2: "#ff9fcf" },
  { id: "h-flor", kind: "head", name: "Tiara de Flores", price: 30, r: 1, c1: "#ff9fcf", c2: "#ffe27a" },
  { id: "h-faixa", kind: "head", name: "Faixa Ninja", price: 40, r: 2, c1: "#c4302a", c2: "#9aa3b4" },
  { id: "h-chifre", kind: "head", name: "Chifres de Oni", price: 70, r: 3, c1: "#e8e0d0", c2: "#c4302a" },
  { id: "h-coroa", kind: "head", name: "Coroa Real", price: 150, r: 4, c1: "#ffcf3d", c2: "#ff5fae" },
  { id: "h-aureola", kind: "head", name: "Auréola", price: 300, r: 5, c1: "#fff3a0", c2: "#ffffff" },
  { id: "b-capa", kind: "back", name: "Capa Vermelha", price: 40, r: 1, c1: "#c4302a", c2: "#7a1a10" },
  { id: "b-fada", kind: "back", name: "Asas de Fada", price: 90, r: 3, c1: "#9fe7ff", c2: "#ff9fcf" },
  { id: "b-morcego", kind: "back", name: "Asas de Morcego", price: 120, r: 3, c1: "#2a1830", c2: "#ff3a5a" },
  { id: "b-anjo", kind: "back", name: "Asas de Anjo", price: 350, r: 5, c1: "#ffffff", c2: "#ffe27a" },
];
export const cosById = (id?: string) => COSMETICS.find((c) => c.id === id);

/* ---------- skins exclusivas de cada herói (visual completo) ---------- */
export type HeroSkin = { id: string; hero: HeroId; name: string; r: number; price: number; exclusive?: boolean; o1: string; o2: string; head?: string; hc1?: string; hc2?: string; back?: string; bc1?: string; bc2?: string; aura?: string };
const SK = (hero: HeroId, id: string, name: string, r: number, price: number, o1: string, o2: string, head?: string, hc: [string, string] = ["#ffcf3d", "#ffffff"], back?: string, bc: [string, string] = ["#c4302a", "#7a1a10"], aura?: string): HeroSkin =>
  ({ id: `sk-${hero}-${id}`, hero, name, r, price, o1, o2, head, hc1: hc[0], hc2: hc[1], back, bc1: bc[0], bc2: bc[1], aura });
export const HERO_SKINS: HeroSkin[] = [
  SK("liss", "sakura", "Sakura Imperial", 4, 300, "#fff0f6", "#ff5fae", "h-coroa", ["#ffcf3d", "#ff5fae"], "b-fada", ["#ffd1e8", "#ff8fc4"], "#ff8fc4"),
  SK("liss", "lua", "Lâmina Lunar", 3, 180, "#1e1b4b", "#a5b4fc", "h-faixa", ["#c7d2fe", "#6366f1"], "b-capa", ["#312e81", "#1e1b4b"]),
  SK("liss", "sol", "Deusa Solar", 6, 900, "#fde68a", "#f59e0b", "h-aureola", ["#fff3a0", "#ffffff"], "b-anjo", ["#ffffff", "#ffe27a"], "#fde047"),
  SK("kael", "sombra", "Caçador das Sombras", 4, 300, "#111827", "#4ade80", "h-faixa", ["#16a34a", "#052e16"], "b-capa", ["#111827", "#052e16"], "#22c55e"),
  SK("kael", "real", "Arqueiro Real", 3, 180, "#1e3a8a", "#fbbf24", "h-coroa", ["#fbbf24", "#60a5fa"], "b-capa", ["#1e40af", "#172554"]),
  SK("kael", "floresta", "Guardião da Floresta", 5, 500, "#14532d", "#bef264", "h-flor", ["#bef264", "#f0abfc"], "b-fada", ["#bef264", "#4ade80"], "#a3e635"),
  SK("nyra", "fogo", "Arquimaga do Fogo", 4, 300, "#7f1d1d", "#fb923c", "h-chifre", ["#fde68a", "#ef4444"], "b-morcego", ["#7f1d1d", "#fb923c"], "#f97316"),
  SK("nyra", "gelo", "Feiticeira Glacial", 3, 180, "#e0f2fe", "#38bdf8", "h-aureola", ["#e0f2fe", "#ffffff"], "b-fada", ["#bae6fd", "#7dd3fc"]),
  SK("nyra", "cosmo", "Estrela Cósmica", 6, 900, "#1e1b4b", "#22d3ee", "h-coroa", ["#22d3ee", "#c084fc"], "b-anjo", ["#a5f3fc", "#c084fc"], "#22d3ee"),
  SK("tora", "ouro", "Muralha de Ouro", 4, 300, "#fbbf24", "#78350f", "h-coroa", ["#fde047", "#ef4444"], "b-capa", ["#dc2626", "#7f1d1d"], "#fde047"),
  SK("tora", "ferro", "Titã de Ferro", 3, 180, "#475569", "#0f172a", "h-chifre", ["#e2e8f0", "#475569"], "b-capa", ["#334155", "#0f172a"]),
  SK("tora", "paladino", "Paladino Sagrado", 6, 900, "#f8fafc", "#eab308", "h-aureola", ["#fff3a0", "#ffffff"], "b-anjo", ["#ffffff", "#fde68a"], "#fef08a"),
  SK("sweet", "real", "Gatinha Real", 4, 300, "#fdf2f8", "#f472b6", "h-coroa", ["#fbbf24", "#f472b6"], "b-fada", ["#fbcfe8", "#f9a8d4"], "#f9a8d4"),
  SK("sweet", "ninja", "Gata Ninja", 3, 180, "#111827", "#ef4444", "h-faixa", ["#ef4444", "#111827"], "b-capa", ["#111827", "#450a0a"]),
  SK("sweet", "estrela", "Gata Estelar", 6, 900, "#312e81", "#c4b5fd", "h-gato", ["#312e81", "#c4b5fd"], "b-anjo", ["#e0e7ff", "#c4b5fd"], "#c4b5fd"),
  SK("tome", "guerra", "Senhor da Guerra", 4, 300, "#7f1d1d", "#111827", "h-chifre", ["#e8e0d0", "#7f1d1d"], "b-capa", ["#991b1b", "#450a0a"], "#ef4444"),
  SK("tome", "dourado", "Cavaleiro Dourado", 3, 180, "#fbbf24", "#1f2937", "h-coroa", ["#fbbf24", "#1f2937"], "b-capa", ["#fbbf24", "#92400e"]),
  SK("tome", "demonio", "Demônio Roxo", 6, 900, "#3b0764", "#a855f7", "h-chifre", ["#e9d5ff", "#7e22ce"], "b-morcego", ["#3b0764", "#a855f7"], "#a855f7"),
  SK("grigri", "vazio", "Rainha do Vazio", 5, 500, "#1a0a2a", "#b04aff", "h-coroa", ["#c084fc", "#1a0a2a"], "b-morcego", ["#1a0a2a", "#b04aff"], "#a855f7"),
  SK("grigri", "escarlate", "Bruxa Escarlate", 3, 180, "#450a0a", "#f43f5e", "h-chifre", ["#fecdd3", "#9f1239"], "b-capa", ["#9f1239", "#450a0a"]),
  SK("grigri", "oraculo", "Oráculo Celestial", 6, 900, "#f0f9ff", "#38bdf8", "h-aureola", ["#e0f2fe", "#ffffff"], "b-anjo", ["#ffffff", "#7dd3fc"], "#7dd3fc"),
  SK("rubi", "noite", "Pistoleira da Noite", 4, 300, "#0f172a", "#f43f5e", "h-faixa", ["#f43f5e", "#0f172a"], "b-capa", ["#1e293b", "#0f172a"], "#f43f5e"),
  SK("rubi", "gelo", "Atiradora de Gelo", 3, 180, "#e0f2fe", "#38bdf8", "h-tiara", ["#bae6fd", "#ffffff"], "b-capa", ["#7dd3fc", "#0c4a6e"]),
  SK("rubi", "estrela", "Estrela Cadente", 6, 900, "#fff7ed", "#fb7185", "h-aureola", ["#fff3a0", "#ffffff"], "b-anjo", ["#ffffff", "#fecdd3"], "#fb7185"),
  { ...SK("rubi", "apoiadora", "Samy Apoiadora 💖", 7, 0, "#1a0610", "#ff2d6f", "h-coroa", ["#ffd34d", "#ff2d6f"], "b-anjo", ["#ffe4ef", "#ff2d6f"], "#ff2d6f"), exclusive: true },
];
export const skinById = (id?: string) => HERO_SKINS.find((k) => k.id === id);
export const skinPrice = (k: HeroSkin) => k.price * 60;
/** loja: mochila maior */
export const BAG_STEP = 25;
export const BAG_MAX_EXTRA = 10;
export const bagCost = (extra: number, best: number) => Math.round(unit(best) * 120 * Math.pow(1.6, extra));
export const cosPrice = (c: Cosmetic) => c.price * 50;
export type Stats = ReturnType<typeof heroStats>;

/** presente enviado pelo dono (painel do dono) */
export type Gift = {
  kind: "item" | "gold" | "potions" | "tickets" | "protect" | "mat" | "chest" | "pet";
  amount?: number;
  mat?: CraftMat;
  chest?: ChestKind;
  pet?: string;
  item?: { slot: Slot; r: number; lvl?: number | null; cls?: HeroId; plus?: number };
};
export type GiftRow = { id: number; gift: Gift; note: string | null };
export function giftLabel(g: Gift) {
  const n = fmt(Number(g.amount ?? 1));
  switch (g.kind) {
    case "gold": return `${n} de ouro`;
    case "potions": return `${n} poções`;
    case "tickets": return `${n} pergaminhos de invocação`;
    case "protect": return `${n} Pedras de Proteção`;
    case "mat": return `${n} × ${g.mat ? CRAFT_MATS[g.mat]?.name : "material"}`;
    case "chest": return `${n} × ${g.chest ? CHESTS[g.chest]?.name : "baú"}`;
    case "pet": return `Pet ${petById(g.pet)?.name ?? ""}`;
    case "item": return `${SLOTS.find((x) => x.id === g.item?.slot)?.label ?? "Item"}${g.item?.cls && g.item.slot === "weapon" ? ` de ${HEROES[g.item.cls].name}` : ""}${g.item?.plus ? ` +${g.item.plus}` : ""} (${RARITIES[g.item?.r ?? 0]?.name ?? ""})`;
  }
}

/* ------------------------------------------------------------------ */
/* Store (um por conta)                                                */
/* ------------------------------------------------------------------ */
export class AdvStore {
  s: Save;
  ver = 0;
  private ls = new Set<() => void>();
  private key: string;
  private saveT: number | null = null;
  private user: string;
  private cloudOk = false;
  private lastPush = 0;
  private pushT: number | null = null;
  ready: Promise<void>;

  constructor(user: string) {
    this.user = user;
    this.key = `liss-adventure:${user}`;
    let s: Save | null = null;
    try {
      const raw = localStorage.getItem(this.key);
      if (raw) s = migrate(JSON.parse(raw));
    } catch {
      /* sem storage */
    }
    this.s = s ?? fresh();
    this.ready = this.pullCloud();
    supabase.auth.onAuthStateChange((_e, sess) => {
      this.token = sess?.access_token ?? this.token;
    });
  }

  /* ---------- nuvem: cada membro tem o próprio save; só um aparelho/aba joga por vez ---------- */
  sid = Math.random().toString(36).slice(2) + Date.now().toString(36);
  taken = false;
  private token: string | null = null;
  private dirty = false;

  private async pullCloud() {
    if (this.user === "anon") return;
    try {
      const { data: sess } = await supabase.auth.getSession();
      this.token = sess.session?.access_token ?? null;
      const { data, error } = await supabase.rpc("adventure_claim" as never, { p_sid: this.sid } as never);
      if (error) throw error;
      const res = data as { data?: Record<string, unknown> | null; wipe?: number } | null;
      const remote = res?.data;
      const season = Number(res?.wipe ?? 0);
      if (season > (this.s.wipeId ?? 0)) {
        // o dono começou uma temporada nova (ou desfez um wipe): o save deste navegador não vale mais
        this.s = remote && Number(remote.wipeId ?? 0) >= season ? migrate(remote) : { ...fresh(), wipeId: season };
        this.persistLocal();
      } else if (remote) {
        const r = migrate(remote);
        const localFresh = this.s.total === 0 && this.s.lvl === 1;
        // fica com o mais avançado/recente
        if (localFresh || (r.lastSeen || 0) >= (this.s.lastSeen || 0) - 5000) {
          this.s = r;
          this.persistLocal();
        }
      }
      this.taken = false;
      this.cloudOk = true;
      this.emit(false);
      this.pushCloud(true);
      this.watchGrants();
    } catch {
      /* sem conexão: segue só no navegador e tenta de novo depois */
      setTimeout(() => this.pullCloud(), 30000);
    }
  }
  private grantT: ReturnType<typeof setInterval> | null = null;
  /** confere as concessões (apoio, Sala Secreta, presente) agora e a cada minuto */
  watchGrants() {
    const run = () =>
      void this.syncGrants()
        .then((f) => { if (f.length && typeof window !== "undefined") window.dispatchEvent(new CustomEvent("hero-granted", { detail: f })); })
        .catch(() => undefined)
        .then(() => this.syncGifts())
        .then((f) => { if (f.length && typeof window !== "undefined") window.dispatchEvent(new CustomEvent("adv-gifts", { detail: f })); })
        .catch(() => undefined);
    run();
    if (!this.grantT) this.grantT = setInterval(() => { if (!document.hidden) run(); }, 60000);
  }
  /** assume o jogo nesta aba (quando ele estava aberto em outro lugar) */
  async takeOver() {
    this.cloudOk = false;
    await this.pullCloud();
  }
  /** o save na nuvem não leva mais a exploração: ela saiu do site e inchava o tráfego */
  private cloudBody() {
    const data = { ...this.s };
    delete (data as { explore?: unknown }).explore;
    return data;
  }
  pushCloud(force = false) {
    this.dirty = true;
    if (!this.cloudOk || this.taken || this.user === "anon") return;
    const wait = 12000 - (Date.now() - this.lastPush);
    if (!force && wait > 0) {
      if (this.pushT == null) this.pushT = window.setTimeout(() => { this.pushT = null; this.pushCloud(true); }, wait);
      return;
    }
    this.lastPush = Date.now();
    this.dirty = false;
    const s = this.s;
    s.lastSeen = Date.now();
    supabase
      .rpc("adventure_save" as never, { p_sid: this.sid, p_data: this.cloudBody(), p_power: this.power, p_best: s.best, p_lvl: s.lvl } as never)
      .then(({ data, error }) => {
        if (error) {
          console.warn("[aventura] não salvou na nuvem:", error.message);
          this.dirty = true;
          return;
        }
        const res = data as { taken?: boolean; wiped?: boolean } | null;
        if (res?.wiped) {
          void this.takeOver();
          return;
        }
        if (res?.taken) {
          this.taken = true;
          this.emit(false);
        }
      });
  }
  /** ao fechar a aba: envia o save mesmo com a página saindo */
  flush() {
    this.s.lastSeen = Date.now();
    this.persistLocal();
    if (!this.cloudOk || this.taken || !this.token || this.user === "anon" || !this.dirty) return;
    try {
      fetch(`${import.meta.env.VITE_SUPABASE_URL}/rest/v1/rpc/adventure_save`, {
        method: "POST",
        keepalive: true,
        headers: {
          "Content-Type": "application/json",
          apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
          Authorization: `Bearer ${this.token}`,
        },
        body: JSON.stringify({ p_sid: this.sid, p_data: this.cloudBody(), p_power: this.power, p_best: this.s.best, p_lvl: this.s.lvl }),
      });
      this.dirty = false;
    } catch {
      /* ignora */
    }
  }
  private persistLocal() {
    try {
      localStorage.setItem(this.key, JSON.stringify(this.s));
    } catch {
      /* cheio */
    }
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
    this.s.lastSeen = Date.now();
    this.persistLocal();
    this.pushCloud();
  }

  stats(h: HeroId) {
    return heroStats(this.s, h);
  }
  /** espaço da mochila (compra +25 na Loja) */
  get bagMax() {
    return BAG_SIZE + (this.s.bagExtra ?? 0) * BAG_STEP;
  }
  buyBag() {
    const s = this.s;
    if ((s.bagExtra ?? 0) >= BAG_MAX_EXTRA) return "max" as const;
    const c = bagCost(s.bagExtra ?? 0, s.best);
    if (s.gold < c) return "gold" as const;
    s.gold -= c;
    s.bagExtra = (s.bagExtra ?? 0) + 1;
    this.emit();
    return "ok" as const;
  }
  buySkin(id: string) {
    const k = skinById(id);
    const s = this.s;
    if (!k || k.exclusive || s.cos.owned.includes(id)) return false;
    const p = skinPrice(k);
    if (s.gold < p) return false;
    s.gold -= p;
    s.cos.owned.push(id);
    s.cos.eq[k.hero] = { ...s.cos.eq[k.hero], skin: id };
    this.emit();
    return true;
  }
  /** itens especiais da loja */
  specialPrice(k: "tickets" | "xp" | "mats" | "protect") {
    const u = unit(this.s.best);
    return k === "tickets" ? u * 150 : k === "xp" ? u * 80 : k === "protect" ? u * 260 : u * 45;
  }
  buySpecial(k: "tickets" | "xp" | "mats" | "protect") {
    const s = this.s;
    const c = this.specialPrice(k);
    if (s.gold < c) return false;
    s.gold -= c;
    if (k === "protect") s.protect = (s.protect ?? 0) + 1;
    else if (k === "tickets") s.pets.tickets += 10;
    else if (k === "xp") this.gainXp(Math.round(xpReq(s.lvl) * 0.5));
    else { s.mats.ore += 20; s.mats.crystal += 3; }
    this.emit();
    return true;
  }
  /** tenta aprimorar uma vez cada peça equipada */
  enhanceAll(h: HeroId) {
    let ok = 0, fail = 0, spent = 0, broke = 0;
    for (const { id } of SLOTS) {
      const it = this.s.heroes[h].eq[id];
      if (!it || it.plus >= MAX_PLUS) continue;
      if (it.plus >= 5 && !(this.s.useProtect && this.s.protect > 0)) continue; // não arrisca quebrar no automático
      const c = enhanceCost(it);
      if (this.s.gold < c) break;
      spent += c;
      const r = this.enhance(h, id);
      if (r === "ok") ok++; else if (r === "fail" || r === "saved") fail++; else if (r === "broke") broke++;
    }
    return { ok, fail, spent, broke };
  }
  unequipAll(h: HeroId) {
    let n = 0;
    for (const { id } of SLOTS) if (this.s.heroes[h].eq[id] && this.unequip(h, id)) n++;
    return n;
  }
  get owned() {
    return HERO_IDS.filter((h) => this.s.heroes[h].owned);
  }
  /** grupo ativo, do herói da frente para o de trás (na ordem escolhida pelo jogador) */
  get lineup() {
    return this.s.party.filter((h) => this.s.heroes[h]?.owned);
  }
  /** muda a posição do herói na formação (-1 = mais para a frente) */
  moveParty(h: HeroId, dir: -1 | 1) {
    const p = [...this.s.party];
    const i = p.indexOf(h), j = i + dir;
    if (i < 0 || j < 0 || j >= p.length) return;
    [p[i], p[j]] = [p[j], p[i]];
    this.s.party = p;
    this.emit();
  }
  /** pode liberar? (poder do grupo + moedas) */
  canRecruit(h: HeroId) {
    if (HEROES[h].special) return false;
    const r = HEROES[h].req;
    return !this.s.heroes[h].owned && this.power >= r.power && this.s.gold >= r.gold;
  }
  get power() {
    return this.s.party.reduce((a, h) => a + this.stats(h).power, 0);
  }
  get goldBonus() {
    return this.s.party.reduce((a, h) => a + this.stats(h).gold, 0);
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
    if (up) for (const h of s.party) s.heroes[h].hp = this.stats(h).hp;
    return up;
  }

  /** anuncia no mural da guilda (estilo MIR4) quando pega algo raro: item Lendário+ ou pet Épico+ */
  announce(kind: "item" | "pet", r: number, name: string, source: FeedSource, slot?: string) {
    if (kind === "item" ? r < FEED_MIN_ITEM : r < FEED_MIN_PET) return;
    void supabase.auth.getSession().then(({ data }) => {
      const id = data.session?.user.id;
      if (!id) return;
      void supabase
        .from("adventure_feed" as never)
        .insert({ user_id: id, kind, rarity: r, name: name.slice(0, 80), source, slot: slot ?? null } as never)
        .select("*")
        .single()
        .then(({ data: row }) => {
          if (row) pushFeedRow(row as unknown as FeedRow);
        });
    });
  }
  /** guarda o item; devolve false se foi vendido (mochila cheia ou venda automática) */
  addItem(it: Item, source: FeedSource | null = "drop") {
    if (source) this.announce("item", it.r, it.name, source, it.slot);
    this.tickDaily({ items: 1 });
    const auto = this.s.autoSell >= 0 && it.r <= this.s.autoSell && it.plus === 0 && itemScore(it) <= this.worstEquippedPublic(it);
    if (auto || this.s.inv.length >= this.bagMax) {
      this.s.gold += sellPrice(it);
      return false;
    }
    this.s.inv.unshift(it);
    if (it.r > this.s.stats2.bestR) this.s.stats2.bestR = it.r;
    if (this.s.autoEq) this.autoEquipQuiet();
    return true;
  }
  /** equipa sem avisar (usado pelo "equipar sozinho") */
  autoEquipQuiet() {
    for (const h of this.lineup.concat(this.owned.filter((x) => !this.s.party.includes(x)))) {
      for (const { id } of SLOTS) {
        const best = this.s.inv.filter((x) => x.slot === id && this.canUse(h, x)).sort((a, b) => itemScore(b) - itemScore(a))[0];
        const cur = this.s.heroes[h].eq[id];
        if (best && (!cur || itemScore(best) > itemScore(cur))) {
          this.s.inv = this.s.inv.filter((x) => x.id !== best.id);
          if (cur) this.s.inv.unshift(cur);
          this.s.heroes[h].eq[id] = best;
        }
      }
    }
  }
  setAutoEq(v: boolean) {
    this.s.autoEq = v;
    if (v) this.autoEquipQuiet();
    this.emit();
  }
  /* ---------- pets ---------- */
  /** invocação: n tiros (1 ou 10). 10 tiros garantem pelo menos 1 Raro; 60 sem Lendário garantem 1 */
  summon(n: number, useTickets: boolean) {
    const s = this.s;
    if (useTickets) {
      if (s.pets.tickets < n) return { err: "Pergaminhos insuficientes" } as const;
      s.pets.tickets -= n;
    } else {
      const c = summonCost(n, s.best);
      if (s.gold < c) return { err: "Moedas insuficientes" } as const;
      s.gold -= c;
    }
    const out: { pet: PetDef; isNew: boolean; stars: number; gold: number }[] = [];
    const roll = () => {
      s.pets.pity++;
      s.pets.pulls++;
      if (s.pets.pity >= PITY_LEGEND) return 4;
      const x = Math.random() * 100;
      let acc = 0;
      for (let r = 0; r < PET_RARITIES.length; r++) {
        acc += PET_RARITIES[r].rate;
        if (x < acc) return r;
      }
      return 0;
    };
    for (let i = 0; i < n; i++) {
      let r = roll();
      if (n >= 10 && i === n - 1 && out.every((o) => o.pet.r < 2) && r < 2) r = 2;
      if (r === 4) s.pets.pity = 0;
      const pool = PETS.filter((p) => p.r === r && !p.exclusive);
      const pet = pool[Math.floor(Math.random() * pool.length)];
      const cur = s.pets.owned[pet.id] ?? 0;
      let gold = 0;
      if (cur >= PET_MAX_STARS) {
        gold = unit(s.best) * 5 * (r + 1);
        s.gold += gold;
      } else s.pets.owned[pet.id] = cur + 1;
      if (!s.pets.active) s.pets.active = pet.id;
      out.push({ pet, isNew: cur === 0, stars: Math.min(PET_MAX_STARS, cur + 1), gold });
      this.announce("pet", r, pet.name, "invocacao");
    }
    this.emit();
    return { out } as const;
  }
  setPet(id: string | null) {
    if (id && !this.s.pets.owned[id]) return;
    this.s.pets.active = id;
    this.emit();
  }

  /* ---------- conquistas ---------- */
  achState(a: Achievement) {
    return { have: Math.min(a.goal, a.val(this.s)), done: a.val(this.s) >= a.goal, got: this.s.ach.includes(a.id) };
  }
  claimAch(id: string) {
    const a = ACHIEVEMENTS.find((x) => x.id === id);
    const s = this.s;
    if (!a || s.ach.includes(id) || a.val(s) < a.goal) return null;
    s.ach.push(id);
    if (a.reward.gold) s.gold += a.reward.gold * unit(s.best);
    if (a.reward.chest) s.chests[a.reward.chest] = (s.chests[a.reward.chest] ?? 0) + (a.reward.n ?? 1);
    this.emit();
    return a;
  }
  get achReady() {
    return ACHIEVEMENTS.filter((a) => !this.s.ach.includes(a.id) && a.val(this.s) >= a.goal).length;
  }
  worstEquippedPublic(it: Item) {
    let worst = Infinity;
    for (const h of this.owned) {
      if (it.slot === "weapon" && it.cls !== h) continue;
      const cur = this.s.heroes[h].eq[it.slot];
      worst = Math.min(worst, cur ? itemScore(cur) : -1);
    }
    return worst === Infinity ? Number.MAX_VALUE : worst;
  }
  setAutoSell(v: number) {
    this.s.autoSell = v;
    this.emit();
  }

  /* ---------- missões diárias ---------- */
  tickDaily(d: Partial<Omit<Daily, "day" | "claimed">>) {
    const s = this.s;
    if (!s.daily || s.daily.day !== todayKey()) s.daily = { day: todayKey(), kills: 0, bosses: 0, chests: 0, items: 0, time: 0, crafts: 0, claimed: [] };
    for (const [k, v] of Object.entries(d)) (s.daily as unknown as Record<string, number>)[k] += v as number;
  }
  claimDaily(id: string) {
    const s = this.s;
    const m = DAILY.find((x) => x.id === id);
    if (!m || s.daily.claimed.includes(id) || s.daily[m.key] < m.goal) return null;
    s.daily.claimed.push(id);
    const u = unit(s.best);
    if (m.reward.gold) s.gold += m.reward.gold * u;
    if (m.reward.chest) s.chests[m.reward.chest] = (s.chests[m.reward.chest] ?? 0) + 1;
    if (m.reward.potions) s.potions += m.reward.potions;
    this.emit();
    return m;
  }
  get dailyReady() {
    return DAILY.filter((m) => !this.s.daily.claimed.includes(m.id) && this.s.daily[m.key] >= m.goal).length;
  }

  wipeStreak = 0;
  lastRetreat = false;
  kill(m: Monster) {
    const s = this.s;
    this.wipeStreak = 0;
    const gold = Math.round(3 * Math.pow(1.12, m.stage - 1) * (m.mapBoss ? 25 : m.boss ? 10 : m.elite ? 3 : rnd(0.8, 1.2)) * (1 + (this.goldBonus + upMods(s).gold) / 100));
    const xp = Math.round(5 * Math.pow(1.11, m.stage - 1) * (m.mapBoss ? 20 : m.boss ? 8 : m.elite ? 3 : 1) * (1 + upMods(s).xp / 100));
    s.gold += gold;
    s.total++;
    const up = this.gainXp(xp);
    let drop: Item | null = null;
    if ((m.mapBoss || (m.boss && Math.random() < 0.4) || (m.elite && Math.random() < 0.25)) || Math.random() < 0.03 * (1 + upMods(s).drop / 100)) {
      drop = makeItem(m.stage, { minR: m.mapBoss ? 2 : m.boss || m.elite ? 1 : 0, luck: m.mapBoss ? 2 : m.boss ? 1.5 : m.elite ? 1.3 : 1, classes: this.owned });
      rollTrade(drop);
      this.addItem(drop, m.mapBoss || m.boss ? "chefe" : "drop");
    }
    const mats = this.dropMats(m);
    if (!m.boss && Math.random() < 0.04) s.potions++;
    let advanced = false;
    if (m.elite) s.rec.elites++;
    if (m.mapBoss) s.pets.tickets += 1;
    else if (m.boss && Math.random() < 0.15) s.pets.tickets += 1;
    if (m.boss) {
      s.bosses++;
      if (m.mapBoss) s.rec.mapBosses++;
      s.kills = 0;
      if (s.mode === "map" && m.mapBoss) {
        s.stage = s.stage - STAGES_PER_SCENARIO + 1; // volta ao começo do mesmo mapa
      } else if (s.mode !== "stage") {
        s.stage++;
        advanced = true;
      }
      s.best = Math.max(s.best, s.stage);
    } else s.kills++;
    // baús caem no chão como no Taskbar Hero
    let chest: ChestKind | null = null;
    const ch = m.mapBoss ? 1 : m.boss ? 0.4 : m.elite ? 0.2 : 0.03;
    if (Math.random() < ch) {
      chest = rollChest(m.mapBoss ? 2 : m.boss ? 1 : 0);
      s.chests[chest] = (s.chests[chest] ?? 0) + 1;
    }
    const unlocked: HeroId[] = [];
    this.tickDaily({ kills: 1, bosses: m.boss ? 1 : 0 });
    this.emit();
    return { gold, xp, up, drop, advanced, unlocked, chest, mats };
  }

  /** grupo caiu: depois de 3 derrotas seguidas, volta uma fase para farmar (como no Taskbar Hero) */
  wipe() {
    this.s.kills = 0;
    this.s.rec.wipes++;
    this.wipeStreak++;
    let retreated = false;
    if (this.wipeStreak >= 3 && this.s.stage > 1) {
      this.s.stage--;
      this.wipeStreak = 0;
      retreated = true;
    }
    this.lastRetreat = retreated;
    for (const h of this.s.party) this.s.heroes[h].hp = this.stats(h).hp;
    this.emit();
  }

  offline() {
    const s = this.s;
    const secs = Math.min(8 * 3600, (Date.now() - (s.lastSeen || Date.now())) / 1000);
    if (secs < 120) return null;
    const m = monsterFor(s.stage, false);
    const dps = s.party.reduce((a, h) => {
      const st = this.stats(h);
      return a + st.atk * st.aspd;
    }, 0);
    const killTime = Math.max(3, m.max / Math.max(1, dps) + 4);
    const kills = Math.floor((secs / killTime) * 0.6);
    if (kills < 1) return null;
    const gold = Math.round(kills * 3 * Math.pow(1.12, s.stage - 1) * (1 + this.goldBonus / 100));
    const xp = Math.round(kills * 5 * Math.pow(1.11, s.stage - 1));
    s.gold += gold;
    s.total += kills;
    const up = this.gainXp(xp);
    const items = Math.min(4, Math.floor(kills * 0.025));
    for (let i = 0; i < items; i++) this.addItem(makeItem(s.stage, { classes: this.owned }), null);
    s.lastSeen = Date.now();
    this.emit();
    return { mins: Math.round(secs / 60), kills, gold, xp, up, items };
  }

  /* ---------- heróis ---------- */
  canUse(h: HeroId, it: Item) {
    return it.slot !== "weapon" || it.cls === h;
  }
  recruit(h: HeroId) {
    const s = this.s;
    const req = HEROES[h].req;
    if (s.heroes[h].owned) return "owned" as const;
    if (HEROES[h].special) return "special" as const;
    if (this.power < req.power) return "power" as const;
    if (s.gold < req.gold) return "gold" as const;
    s.gold -= req.gold;
    const kept = s.heroes[h].eq ?? {};
    s.heroes[h] = { owned: true, eq: kept.weapon ? kept : { ...kept, weapon: starter(h, `${WEAPON_NAMES[h][0]} de Treino`) }, hp: 9999 };
    if (s.party.length < partySize(s.best)) s.party.push(h);
    this.emit();
    return "ok" as const;
  }
  /** libera uma heroína especial (apoio / Sala Secreta / presente) com a arma inicial */
  grantHero(h: HeroId) {
    const s = this.s;
    if (s.heroes[h].owned) return false;
    const kept = s.heroes[h].eq ?? {};
    s.heroes[h] = { owned: true, eq: kept.weapon ? kept : { ...kept, weapon: starter(h, `${WEAPON_NAMES[h][0]} de Treino`) }, hp: 9999 };
    if (s.party.length < partySize(s.best)) s.party.push(h);
    this.emit();
    return true;
  }
  /** busca no servidor o que foi concedido (apoio, Sala Secreta, presente) e aplica uma vez só */
  async syncGrants() {
    if (this.user === "anon") return [];
    // só as concessões desta conta (owner/GM conseguem ler as de todo mundo)
    const { data } = await supabase.from("hero_grants" as never).select("id,hero,source,extras").eq("user_id" as never, this.user as never).order("id", { ascending: true });
    const rows = (data ?? []) as unknown as { id: number; hero: HeroId; source: string; extras: Record<string, unknown> }[];
    const done = new Set(this.s.grantsDone ?? []);
    const fresh: typeof rows = [];
    for (const g of rows) {
      if (!HEROES[g.hero]) continue;
      // a heroína fica liberada sempre que existe a concessão (mesmo se o save foi resetado)
      if (!this.s.heroes[g.hero].owned) this.grantHero(g.hero);
      if (done.has(g.id)) continue;
      const x = g.extras ?? {};
      if (typeof x.tickets === "number") this.s.pets.tickets += x.tickets;
      if (typeof x.protect === "number") this.s.protect = (this.s.protect ?? 0) + x.protect;
      if (typeof x.pet === "string" && petById(x.pet)) {
        this.s.pets.owned[x.pet] = Math.max(this.s.pets.owned[x.pet] ?? 0, typeof x.stars === "number" ? Math.min(PET_MAX_STARS, x.stars) : 1);
        this.s.pets.active = x.pet;
      }
      if (typeof x.mount === "string") {
        const mt = mountById(x.mount);
        if (mt && !this.s.mounts.owned.includes(mt.id)) { this.giveMount(mt); this.s.mounts.active = mt.id; }
      }
      if (typeof x.bag === "number") this.s.bagExtra = Math.min(BAG_MAX_EXTRA, (this.s.bagExtra ?? 0) + x.bag);
      if (typeof x.skin === "string") {
        const id = `sk-${g.hero}-${x.skin.replace(/^rubi-/, "")}`;
        if (skinById(id) && !this.s.cos.owned.includes(id)) {
          this.s.cos.owned.push(id);
          this.s.cos.eq[g.hero] = { ...this.s.cos.eq[g.hero], skin: id };
        }
      }
      this.s.grantsDone = [...(this.s.grantsDone ?? []), g.id].slice(-200);
      fresh.push(g);
    }
    if (fresh.length) this.emit();
    return fresh;
  }
  /** recebe os presentes que o dono mandou pelo painel. Cada um é aplicado uma vez só. */
  async syncGifts(): Promise<GiftRow[]> {
    if (this.user === "anon" || !this.cloudOk || this.taken) return [];
    const { data } = await supabase.from("adventure_gifts" as never).select("id,gift,note").eq("user_id" as never, this.user as never).is("claimed_at" as never, null as never).is("cancelled_at" as never, null as never).order("id", { ascending: true }).limit(50);
    const rows = (data ?? []) as unknown as GiftRow[];
    if (!rows.length || this.taken) return [];
    const done = new Set(this.s.giftsDone);
    const got = rows.filter((g) => !done.has(g.id));
    for (const g of got) this.applyGift(g.gift);
    this.s.giftsDone = [...this.s.giftsDone, ...got.map((g) => g.id)].slice(-300);
    this.emit();
    this.persistLocal();
    this.pushCloud(true);
    await supabase.rpc("adventure_gift_ack" as never, { p_ids: rows.map((g) => g.id) } as never);
    return got;
  }
  private applyGift(g: Gift) {
    const s = this.s;
    const n = Math.max(0, Math.floor(Number(g.amount ?? 0)));
    if (g.kind === "gold") s.gold += n;
    else if (g.kind === "potions") s.potions += n;
    else if (g.kind === "tickets") s.pets.tickets += n;
    else if (g.kind === "protect") s.protect += n;
    else if (g.kind === "mat" && g.mat && g.mat in CRAFT_MATS) s.mats[g.mat] += n;
    else if (g.kind === "chest" && g.chest && g.chest in CHESTS) s.chests[g.chest] += n;
    else if (g.kind === "pet" && petById(g.pet)) s.pets.owned[g.pet!] = Math.max(s.pets.owned[g.pet!] ?? 0, 1);
    else if (g.kind === "item" && g.item && RARITIES[g.item.r] && SLOTS.some((x) => x.id === g.item!.slot)) {
      const i = g.item;
      // entra mesmo com a mochila cheia, para o presente não se perder
      s.inv.unshift(this.gmItem({ slot: i.slot, r: i.r, lvl: i.lvl || s.best, cls: i.cls, plus: i.plus ?? 0, trade: false, ex: i.r > NORMAL_MAX_R }));
      if (i.r > s.stats2.bestR) s.stats2.bestR = i.r;
    }
  }
  toggleParty(h: HeroId) {
    const s = this.s;
    if (!s.heroes[h].owned) return false;
    if (s.party.includes(h)) {
      if (s.party.length <= 1) return false;
      s.party = s.party.filter((x) => x !== h);
    } else {
      if (s.party.length >= partySize(s.best)) return false;
      s.party.push(h);
      s.heroes[h].hp = this.stats(h).hp;
    }
    this.emit();
    return true;
  }

  /* ---------- mochila / equipamento ---------- */
  equip(h: HeroId, id: string) {
    const s = this.s;
    const i = s.inv.findIndex((x) => x.id === id);
    if (i < 0) return false;
    const it = s.inv[i];
    if (!this.canUse(h, it)) return false;
    const hero = s.heroes[h];
    const cur = hero.eq[it.slot];
    s.inv.splice(i, 1);
    if (cur) s.inv.unshift(cur);
    hero.eq[it.slot] = it;
    hero.hp = Math.min(hero.hp, this.stats(h).hp);
    this.emit();
    return true;
  }
  unequip(h: HeroId, slot: Slot) {
    const s = this.s;
    const hero = s.heroes[h];
    const cur = hero.eq[slot];
    if (!cur || s.inv.length >= this.bagMax) return false;
    delete hero.eq[slot];
    s.inv.unshift(cur);
    hero.hp = Math.min(hero.hp, this.stats(h).hp);
    this.emit();
    return true;
  }
  /** pior item equipado nessa parte entre quem pode usar (para saber se vale guardar) */
  private worstEquipped(it: Item) {
    let worst = Infinity;
    for (const h of this.owned) {
      if (!this.canUse(h, it)) continue;
      const cur = this.s.heroes[h].eq[it.slot];
      worst = Math.min(worst, cur ? itemScore(cur) : -1);
    }
    return worst;
  }
  /** vende vários itens de uma vez (os protegidos ficam) */
  sellMany(ids: string[]) {
    const s = this.s;
    const set = new Set(ids);
    let g = 0, n = 0;
    s.inv = s.inv.filter((it) => {
      if (set.has(it.id) && !it.lock) {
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

  toggleLock(id: string) {
    const it = this.s.inv.find((x) => x.id === id) ?? Object.values(this.s.heroes).flatMap((h) => Object.values(h.eq)).find((x) => x?.id === id);
    if (!it) return;
    it.lock = !it.lock;
    this.emit();
  }

  /* ---------- Cubo de Fusão (estilo Taskbar Hero): 3 itens iguais em raridade viram 1 melhor ---------- */
  combine(ids: string[]) {
    const s = this.s;
    const items = ids.map((id) => s.inv.find((x) => x.id === id)).filter(Boolean) as Item[];
    if (items.length !== 3) return { err: "Coloque 3 itens no cubo" } as const;
    const r = items[0].r;
    if (items.some((x) => x.r !== r)) return { err: "Os 3 itens precisam ser da mesma raridade" } as const;
    if (items.some((x) => x.lock)) return { err: "Tire o cadeado dos itens primeiro" } as const;
    if (r >= NORMAL_MAX_R) return { err: "Itens Cósmicos (ou da Exploração) já são o máximo do Cubo" } as const;
    const cost = cubeCost(r, s.best);
    if (s.gold < cost) return { err: "Moedas insuficientes" } as const;
    s.gold -= cost;
    const sameSlot = items.every((x) => x.slot === items[0].slot) ? items[0].slot : undefined;
    const sameCls = sameSlot === "weapon" && items.every((x) => x.cls === items[0].cls) ? items[0].cls : undefined;
    if (Math.random() * 100 >= cubeChance(r)) {
      // falhou: perde só o pior dos 3 (e as moedas); os outros dois voltam
      const worst = [...items].sort((a, b) => itemScore(a) - itemScore(b))[0];
      s.inv = s.inv.filter((x) => x.id !== worst.id);
      this.emit();
      return { fail: worst } as const;
    }
    const lucky = Math.random() < 0.05 && r < 4;
    const nr = r + (lucky ? 2 : 1);
    const lvl = Math.max(...items.map((x) => x.lvl));
    let out = makeItem(lvl, { slot: sameSlot, cls: sameCls, classes: this.owned, minR: nr });
    for (let i = 0; i < 20 && out.r !== nr; i++) out = makeItem(lvl, { slot: sameSlot, cls: sameCls, classes: this.owned, minR: nr });
    out.r = nr;
    // herda o melhor aprimoramento pela metade
    out.plus = Math.floor(Math.max(...items.map((x) => x.plus)) / 2);
    s.inv = s.inv.filter((x) => !ids.includes(x.id));
    s.inv.unshift(out);
    s.stats2.fusions++;
    this.announce("item", out.r, out.name, "cubo", out.slot);
    if (out.r > s.stats2.bestR) s.stats2.bestR = out.r;
    this.emit();
    return { item: out, lucky } as const;
  }
  /** junta automaticamente os itens Comuns e Incomuns de 3 em 3 (não mexe nos protegidos) */
  autoCombine(maxR = 1) {
    let made = 0;
    for (let r = 0; r <= maxR; r++) {
      for (;;) {
        const pool = this.s.inv.filter((x) => x.r === r && !x.lock && x.plus === 0 && itemScore(x) <= this.worstEquippedPublic(x));
        if (pool.length < 3 || this.s.gold < cubeCost(r, this.s.best)) break;
        const res = this.combine(pool.slice(0, 3).map((x) => x.id));
        if (!("item" in res)) break;
        made++;
      }
    }
    return made;
  }

  /* ---------- Oficina ---------- */
  /** materiais que o monstro deixa cair */
  dropMats(m: Monster): CraftBag {
    const o: CraftBag = { ore: 0, crystal: 0, ember: 0 };
    if (m.mapBoss) { o.ore = 6; o.crystal = 3; o.ember = Math.random() < 0.35 ? 1 : 0; }
    else if (m.boss) { o.ore = 3; o.crystal = Math.random() < 0.5 ? 1 : 0; }
    else if (m.elite) { o.ore = 2; o.crystal = Math.random() < 0.25 ? 1 : 0; }
    else if (Math.random() < 0.15) o.ore = 1;
    for (const k of Object.keys(o) as CraftMat[]) this.s.mats[k] += o[k];
    return o;
  }
  /** desmonta itens da mochila em materiais (os protegidos ficam) */
  salvage(ids: string[]) {
    const set = new Set(ids);
    const got: CraftBag = { ore: 0, crystal: 0, ember: 0 };
    let n = 0;
    this.s.inv = this.s.inv.filter((it) => {
      if (!set.has(it.id) || it.lock) return true;
      const g = salvageOf(it);
      for (const k of Object.keys(got) as CraftMat[]) got[k] += g[k];
      n++;
      return false;
    });
    for (const k of Object.keys(got) as CraftMat[]) this.s.mats[k] += got[k];
    if (n) this.emit();
    return { n, got };
  }
  /** itens até essa raridade que são piores que os equipados e não têm aprimoramento nem cadeado */
  weakIds(maxR: number) {
    return this.s.inv.filter((x) => x.r <= maxR && !x.lock && x.plus === 0 && itemScore(x) <= this.worstEquippedPublic(x)).map((x) => x.id);
  }
  canCraftItem(r: number) {
    const rc = CRAFT_RECIPES.find((x) => x.r === r);
    if (!rc) return false;
    return this.s.gold >= craftGold(rc.gold, this.s.best) && (Object.keys(rc.need) as CraftMat[]).every((k) => this.s.mats[k] >= rc.need[k]);
  }
  /** fabrica um item da peça e raridade escolhidas, no nível da fase recorde. Sai sempre negociável. */
  craftItem(slot: Slot, r: number, cls?: HeroId) {
    const s = this.s;
    const rc = CRAFT_RECIPES.find((x) => x.r === r);
    if (!rc) return { err: "Receita não encontrada" } as const;
    if (s.inv.length >= this.bagMax) return { err: "Mochila cheia" } as const;
    if (!this.canCraftItem(r)) return { err: "Faltam materiais ou ouro" } as const;
    s.gold -= craftGold(rc.gold, s.best);
    for (const k of Object.keys(rc.need) as CraftMat[]) s.mats[k] -= rc.need[k];
    const it = this.gmItem({ slot, r, lvl: s.best, cls: slot === "weapon" ? cls : undefined, plus: 0, trade: true, ex: false });
    s.inv.unshift(it);
    if (it.r > s.stats2.bestR) s.stats2.bestR = it.r;
    this.tickDaily({ crafts: 1 });
    this.announce("item", it.r, it.name, "oficina", it.slot);
    this.emit();
    return { item: it } as const;
  }

  sell(id: string) {
    const s = this.s;
    const i = s.inv.findIndex((x) => x.id === id);
    if (i < 0 || s.inv[i].lock) return 0;
    const g = sellPrice(s.inv[i]);
    s.gold += g;
    s.inv.splice(i, 1);
    this.emit();
    return g;
  }
  sellJunk(maxR: number) {
    const s = this.s;
    let g = 0, n = 0;
    s.inv = s.inv.filter((it) => {
      const useless = it.slot === "weapon" && it.cls && !s.heroes[it.cls].owned ? false : itemScore(it) <= this.worstEquipped(it);
      if (it.r <= maxR && useless && it.plus === 0 && !it.lock) {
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
  autoEquip() {
    let n = 0;
    for (const h of this.lineup.concat(this.owned.filter((x) => !this.s.party.includes(x)))) {
      for (const { id } of SLOTS) {
        const best = this.s.inv.filter((x) => x.slot === id && this.canUse(h, x)).sort((a, b) => itemScore(b) - itemScore(a))[0];
        const cur = this.s.heroes[h].eq[id];
        if (best && (!cur || itemScore(best) > itemScore(cur))) {
          this.equip(h, best.id);
          n++;
        }
      }
    }
    this.emit();
    return n;
  }
  /** melhor item da mochila para este herói neste espaço (ou null se o equipado já é melhor) */
  bestFor(h: HeroId, slot: Slot) {
    const best = this.s.inv.filter((x) => x.slot === slot && this.canUse(h, x)).sort((a, b) => itemScore(b) - itemScore(a))[0];
    const cur = this.s.heroes[h].eq[slot];
    return best && (!cur || itemScore(best) > itemScore(cur)) ? best : null;
  }
  /** equipa o melhor da mochila só neste herói */
  autoEquipHero(h: HeroId) {
    let n = 0;
    for (const { id } of SLOTS) {
      const b = this.bestFor(h, id);
      if (b && this.equip(h, b.id)) n++;
    }
    this.emit();
    return n;
  }
  /** tenta aprimorar várias vezes seguidas até subir 1 nível (ou acabar o ouro / tentativas) */
  enhanceUntil(h: HeroId, slot: Slot, tries = 10) {
    let n = 0, spent = 0;
    while (n < tries) {
      const it = this.s.heroes[h].eq[slot];
      if (!it || it.plus >= MAX_PLUS) break;
      const c = enhanceCost(it);
      if (this.s.gold < c) break;
      n++; spent += c;
      const r = this.enhance(h, slot);
      if (r === "ok") return { ok: true, n, spent };
      if (r === "broke") return { ok: false, n, spent, broke: true };
    }
    return { ok: false, n, spent };
  }
  enhance(h: HeroId, slot: Slot) {
    const s = this.s;
    const it = s.heroes[h].eq[slot];
    if (!it || it.plus >= MAX_PLUS) return "max" as const;
    const c = enhanceCost(it);
    if (s.gold < c) return "gold" as const;
    s.gold -= c;
    const ok = Math.random() * 100 < enhanceChance(it);
    if (ok) it.plus++;
    if (it.plus > s.stats2.maxPlus) s.stats2.maxPlus = it.plus;
    if (!ok && Math.random() * 100 < breakChance(it)) {
      if (s.useProtect && (s.protect ?? 0) > 0) {
        s.protect--;
        this.emit();
        return "saved" as const;
      }
      delete s.heroes[h].eq[slot];
      this.emit();
      return "broke" as const;
    }
    this.emit();
    return ok ? ("ok" as const) : ("fail" as const);
  }

  /* ---------- exploração ---------- */
  setExploreHero(h: HeroId) {
    if (!this.s.heroes[h]?.owned) return;
    this.s.explore.hero = h;
    this.emit();
  }
  /** monstro morto num spot da exploração */
  exploreKill(spot: ExploreSpot, lvl: number, elite: boolean) {
    const s = this.s;
    const U = upMods(s);
    const gold = Math.round(3 * Math.pow(1.12, lvl - 1) * (elite ? 3 : 1) * (1 + (U.gold + heroStats(s, s.explore.hero ?? "liss").gold) / 100));
    const xp = Math.round(5 * Math.pow(1.11, lvl - 1) * spot.xpMul * (elite ? 3 : 1) * (1 + U.xp / 100));
    s.gold += gold;
    s.total++;
    s.explore.kills++;
    this.tickDaily({ kills: 1 });
    const up = this.gainXp(xp);
    let item: Item | null = null;
    if (Math.random() < spot.exChance * 0.45 * (elite ? 3 : 1) * (1 + U.drop / 100)) {
      item = makeExploreItem(lvl, { classes: this.owned, luck: spot.exLuck });
      s.explore.exItems++;
      if (!this.addItem(item, "exploracao")) item = null;
    } else if (Math.random() < 0.07 * (elite ? 2 : 1)) {
      item = makeItem(lvl, { classes: this.owned, luck: 2 + spot.exLuck, minR: elite ? 2 : 1 });
      if (!this.addItem(item, "exploracao")) item = null;
    }
    if (Math.random() < 0.05) s.potions++;
    this.emit();
    return { gold, xp, up, item };
  }
  /** prêmio do Chefe Mundial pela posição no ranking de dano */
  /** prêmio do chefe (mundial ou do GM): ouro na hora + baús coloridos no chão para coletar */
  exploreBossReward(kill: number, rank: number, players: number, share: number, map = 1, gm = false, at = { x: 2020, y: 330 }) {
    const s = this.s;
    if (s.explore.claimed.includes(kill) || rank <= 0) return null;
    s.explore.claimed = [...s.explore.claimed, kill].slice(-40);
    s.explore.bossKills++;
    const M = mapById(map);
    const lvl = Math.max(s.best, 10) + 10 + M.dl + (gm ? 10 : 0);
    // quantos baús de cada cor: [azul, roxo, dourado, vermelho]
    const plan = rank === 1 ? [2, 2, 2, 1] : rank <= 3 ? [2, 2, 1, share > 0.15 ? 1 : 0] : rank <= 10 ? [2, 1, 1, 0] : [2, 1, 0, 0];
    if (gm) { plan[2] += 1; plan[3] += rank <= 3 ? 1 : 0; }
    if (map >= 3) plan[3] += rank <= 5 ? 1 : 0;
    const chests: LootChest[] = [];
    plan.forEach((n, tier) => {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2, d = 60 + Math.random() * 150;
        chests.push({ id: uid(), tier, map, src: gm ? "gm" : "mundial", x: at.x + Math.cos(a) * d, y: at.y + 60 + Math.sin(a) * d * 0.6, lvl });
      }
    });
    s.explore.loot = [...s.explore.loot, ...chests].slice(-40);
    const gold = Math.round(unit(lvl) * 400 * (1 + share * 4) * (gm ? 2 : 1));
    s.gold += gold;
    s.pets.tickets += rank <= 3 ? 5 : 2;
    const mChance = (rank === 1 ? 0.25 : rank <= 3 ? 0.12 : 0.05) * (map === 4 ? 1.2 : 1 + (map - 1) * 0.5) * (gm ? 1.5 : 1);
    const mount = Math.random() < mChance ? this.giveMount(rollMount((rank === 1 ? 3 : rank <= 3 ? 2 : 1) * M.luck)) : null;
    this.emit();
    return { items: [] as Item[], chests, gold, tickets: rank <= 3 ? 5 : 2, chests2: 0, rank, players, mount, gm };
  }
  /** abre um baú do chão */
  openLoot(id: string) {
    const s = this.s;
    const c = s.explore.loot.find((x) => x.id === id);
    if (!c) return null;
    if (s.inv.length >= this.bagMax) return "full" as const;
    s.explore.loot = s.explore.loot.filter((x) => x.id !== id);
    const T = LOOT_TIERS[c.tier];
    const M = mapById(c.map);
    const it = makeExploreItem(c.lvl, { classes: this.owned, luck: T.luck * M.luck * (c.src === "gm" ? 1.5 : 1), minR: T.minR, maxR: T.maxR });
    it.trade = Math.random() < (c.src === "gm" ? 0.8 : 0.3);
    s.explore.exItems++;
    this.addItem(it, it.r >= FEED_MIN_ITEM ? "mundial" : null);
    if (!s.inv.includes(it)) { this.emit(); return it; }
    this.emit();
    return it;
  }


  /** loja do mercador da Exploração */
  exploreShopPrice(k: "pot" | "big" | "elixir") {
    const p = potionPrice(this.s.best);
    return k === "pot" ? p : k === "big" ? p * 3 : p * 6;
  }
  buyExplore(k: "pot" | "big" | "elixir", n: number) {
    const c = this.exploreShopPrice(k) * n;
    if (this.s.gold < c) return false;
    this.s.gold -= c;
    if (k === "pot") this.s.potions += n;
    else if (k === "big") this.s.explore.bigPots += n;
    else this.s.explore.elixirs += n;
    this.emit();
    return true;
  }
  /* ---------- caça parada no spot (continua mesmo fora do jogo) ---------- */
  startAfk(spot: number, hero: HeroId, map = 1) {
    this.s.explore.afk = { spot, since: Date.now(), hero, map };
    this.emit();
  }
  /** recolhe o que o herói caçou enquanto você estava fora (até 8h, 60% do ritmo normal) */
  collectAfk() {
    const s = this.s;
    const a = s.explore.afk;
    if (!a) return null;
    s.explore.afk = null;
    const secs = Math.min(8 * 3600, (Date.now() - a.since) / 1000);
    const sp = spotsFor(a.map ?? 1)[a.spot];
    if (!sp || secs < 60 || !s.heroes[a.hero]?.owned) { this.emit(); return null; }
    const st = heroStats(s, a.hero);
    const mon = exploreMonster(sp, s.best);
    const killTime = Math.max(2, mon.hp / Math.max(1, st.dps) + 1.2);
    // se o herói é fraco para o spot, rende bem menos
    const danger = (mon.atk * (60 / (60 + st.def))) / Math.max(1, st.hp);
    const eff = danger > 0.08 ? 0.25 : danger > 0.04 ? 0.45 : 0.6;
    const kills = Math.floor((secs / killTime) * eff);
    if (kills < 1) { this.emit(); return null; }
    const U = upMods(s);
    const lvl = mon.lvl;
    const gold = Math.round(kills * 3 * Math.pow(1.12, lvl - 1) * (1 + (U.gold + st.gold) / 100));
    const xp = Math.round(kills * 5 * Math.pow(1.11, lvl - 1) * sp.xpMul * (1 + U.xp / 100));
    s.gold += gold;
    s.total += kills;
    s.explore.kills += kills;
    const up = this.gainXp(xp);
    const items: Item[] = [];
    const nEx = Math.min(6, Math.floor(kills * sp.exChance * 0.3 + Math.random() * 0.7));
    for (let i = 0; i < nEx; i++) {
      const it = makeExploreItem(lvl, { classes: this.owned, luck: sp.exLuck });
      s.explore.exItems++;
      if (this.addItem(it, "exploracao")) items.push(it);
    }
    const nN = Math.min(10, Math.floor(kills * 0.02));
    for (let i = 0; i < nN; i++) {
      const it = makeItem(lvl, { classes: this.owned, luck: 2 + sp.exLuck, minR: 1 });
      if (this.addItem(it, null)) items.push(it);
    }
    this.emit();
    return { mins: Math.round(secs / 60), kills, gold, xp, up, items, spot: sp.name };
  }
  setUseProtect(v: boolean) { this.s.useProtect = v; this.emit(); }
  setPvpMode(m: "paz" | "hostil" | "massacre") {
    this.s.explore.mode = m;
    this.emit();
  }
  addPk() { this.s.explore.pk++; this.emit(); }
  addDeath() { this.s.explore.deaths++; this.emit(); }

  /* ---------- mercado ---------- */
  takeForMarket(id: string) {
    const i = this.s.inv.findIndex((x) => x.id === id);
    if (i < 0 || this.s.inv[i].lock) return null;
    const [it] = this.s.inv.splice(i, 1);
    this.emit();
    this.persist();
    return it;
  }
  receiveItem(it: Item) {
    if (this.s.inv.length >= this.bagMax) return false;
    it.id = uid();
    it.lock = false;
    this.s.inv.unshift(it);
    if (it.r > this.s.stats2.bestR) this.s.stats2.bestR = it.r;
    this.emit();
    this.persist();
    return true;
  }
  spendGold(n: number) {
    if (this.s.gold < n) return false;
    this.s.gold -= n;
    this.emit();
    return true;
  }
  addGold(n: number) {
    this.s.gold += n;
    this.emit();
    this.persist();
  }
  /* ---------- Líder do spot (mini chefe) ---------- */
  exploreLeaderKill(spotIdx: number, lvl: number, map = 1) {
    const s = this.s;
    const sp = spotsFor(map)[spotIdx];
    const U = upMods(s);
    const gold = Math.round(3 * Math.pow(1.12, lvl - 1) * 25 * (1 + U.gold / 100));
    const xp = Math.round(5 * Math.pow(1.11, lvl - 1) * sp.xpMul * 15 * (1 + U.xp / 100));
    s.gold += gold;
    s.explore.leaders++;
    s.explore.boxes[(map - 1) * 6 + spotIdx] = (s.explore.boxes[(map - 1) * 6 + spotIdx] ?? 0) + 1;
    const up = this.gainXp(xp);
    const mount = Math.random() < 0.015 + spotIdx * 0.003 ? this.giveMount(rollMount(1 + spotIdx * 0.2)) : null;
    this.emit();
    return { gold, xp, up, mount };
  }
  /** abre a Caixa do Líder: 2 itens, cada um com 50% de chance de vir com ⚖️ (negociável) */
  openLeaderBox(boxIdx: number) {
    const s = this.s;
    if ((s.explore.boxes[boxIdx] ?? 0) <= 0) return null;
    if (s.inv.length >= this.bagMax - 1) return "full" as const;
    s.explore.boxes[boxIdx]--;
    const sp = spotsFor(Math.floor(boxIdx / 6) + 1)[boxIdx % 6];
    const lvl = Math.max(1, s.best + sp.dl);
    const out: Item[] = [];
    const n = Math.random() < 0.3 ? 2 : 1;
    for (let i = 0; i < n; i++) {
      const it = i === 0 && Math.random() < 0.6
        ? makeExploreItem(lvl, { classes: this.owned, luck: sp.exLuck * 1.5 })
        : makeItem(lvl, { classes: this.owned, luck: 4 + sp.exLuck, minR: 2 });
      it.trade = Math.random() < 0.5;
      if (it.ex) s.explore.exItems++;
      if (this.addItem(it, it.r >= FEED_MIN_ITEM ? "exploracao" : null)) out.push(it);
    }
    this.emit();
    return out;
  }
  /* ---------- montarias ---------- */
  giveMount(m: MountDef) {
    const s = this.s;
    const isNew = !s.mounts.owned.includes(m.id);
    if (isNew) s.mounts.owned.push(m.id);
    else s.gold += unit(s.best) * 200 * (m.r - 1);
    if (!s.mounts.active) s.mounts.active = m.id;
    this.announce("item", m.r, `Montaria ${m.name}`, "mundial");
    this.emit();
    return { m, isNew };
  }
  setMount(id: string | null) {
    if (id && !this.s.mounts.owned.includes(id)) return;
    this.s.mounts.active = id;
    this.emit();
  }

  /* ---------- ferramentas do desenvolvedor (dono / GM) ---------- */
  gmItem(o: { slot: Slot; r: number; lvl: number; cls?: HeroId; plus: number; trade: boolean; ex: boolean }) {
    const mk = () => o.ex || o.r > NORMAL_MAX_R
      ? makeExploreItem(o.lvl, { slot: o.slot, cls: o.cls, classes: this.owned, minR: o.r, maxR: o.r, luck: 999 })
      : makeItem(o.lvl, { slot: o.slot, cls: o.cls, classes: this.owned, minR: o.r });
    let it = mk();
    for (let i = 0; i < 20 && it.r !== o.r; i++) it = mk();
    if (it.r !== o.r) {
      const k = RARITIES[o.r].mult / RARITIES[it.r].mult;
      it.atk *= k; it.hp *= k; it.def *= k; it.r = o.r;
    }
    it.plus = Math.max(0, Math.min(MAX_PLUS, o.plus));
    it.trade = o.trade;
    return it;
  }
  gmAdd(it: Item) {
    if (this.s.inv.length >= this.bagMax) return false;
    this.s.inv.unshift(it);
    this.emit();
    return true;
  }
  gmEquip(h: HeroId, it: Item) {
    const hero = this.s.heroes[h];
    if (!hero?.owned) return false;
    if (it.slot === "weapon") it.cls = h;
    const cur = hero.eq[it.slot];
    if (cur && this.s.inv.length < this.bagMax) this.s.inv.unshift(cur);
    hero.eq[it.slot] = it;
    this.emit();
    return true;
  }
  gmGold(n: number) { this.s.gold += n; this.emit(); }
  gmPet(id: string) { this.s.pets.owned[id] = PET_MAX_STARS; this.s.pets.active = id; this.emit(); }
  gmMount(id: string) { if (!this.s.mounts.owned.includes(id)) this.s.mounts.owned.push(id); this.s.mounts.active = id; this.emit(); }
  gmUnlockHeroes() { for (const h of HERO_IDS) this.s.heroes[h].owned = true; this.emit(); }
  gmAllPets() { for (const p of PETS) this.s.pets.owned[p.id] = PET_MAX_STARS; this.emit(); }
  gmPotions(n: number) { this.s.potions += n; this.s.explore.bigPots += n; this.s.explore.elixirs += Math.ceil(n / 5); this.emit(); }
  gmAllMounts() { for (const m of MOUNTS) if (!this.s.mounts.owned.includes(m.id)) this.s.mounts.owned.push(m.id); this.emit(); }
  /* ---------- coleta e alquimia ---------- */
  gather(kind: MatKind, n: number) {
    this.s.explore.mats[kind] = (this.s.explore.mats[kind] ?? 0) + n;
    this.s.explore.gathered += n;
    this.emit();
  }
  canCraft(r: Recipe) {
    return (Object.entries(r.need) as [MatKind, number][]).every(([k, v]) => (this.s.explore.mats[k] ?? 0) >= v);
  }
  craft(id: string) {
    const r = RECIPES.find((x) => x.id === id);
    if (!r || !this.canCraft(r)) return false;
    for (const [k, v] of Object.entries(r.need) as [MatKind, number][]) this.s.explore.mats[k] -= v;
    if (id === "pot") this.s.potions += 5;
    else if (id === "big") this.s.explore.bigPots++;
    else if (id === "elixir") this.s.explore.elixirs++;
    else if (id === "ticket") this.s.pets.tickets++;
    else if (id === "gold") this.s.gold += unit(this.s.best) * 60;
    this.emit();
    return true;
  }
  payAltar(kind: MatKind) {
    if ((this.s.explore.mats[kind] ?? 0) < ALTAR_COST) return false;
    this.s.explore.mats[kind] -= ALTAR_COST;
    this.emit();
    return true;
  }
  addBossDmg(d: number) {
    this.s.explore.bossDmg += d;
  }

  /* ---------- loja ---------- */
  ensureShop(force = false) {
    const s = this.s;
    if (force || !s.shop.items.length || Date.now() - s.shop.at > 10 * 60 * 1000) {
      const own = this.owned;
      const items: Item[] = [];
      // uma arma para cada herói + equipamentos variados
      for (const h of own.slice(0, 4)) items.push(makeItem(s.best, { slot: "weapon", cls: h, luck: 1.3 }));
      while (items.length < SHOP_SIZE) items.push(makeItem(s.best, { luck: 1.3, classes: own }));
      s.shop = { items, at: Date.now() };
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
    if (s.gold < p || s.inv.length >= this.bagMax) return false;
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
  /** cura o herói mais ferido em 45% */
  usePotion() {
    const s = this.s;
    if (s.potions <= 0) return null;
    let target: HeroId | null = null, worst = 1;
    for (const h of s.party) {
      const hp = s.heroes[h].hp, max = this.stats(h).hp;
      if (hp > 0 && hp / max < worst) {
        worst = hp / max;
        target = h;
      }
    }
    if (!target || worst >= 1) return null;
    s.potions--;
    const max = this.stats(target).hp;
    s.heroes[target].hp = Math.min(max, s.heroes[target].hp + max * 0.45);
    this.emit();
    return target;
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
    if (s.chests[k] <= 0 || s.inv.length >= this.bagMax) return null;
    s.chests[k]--;
    this.tickDaily({ chests: 1 });
    const c = CHESTS[k];
    const it = rollTrade(makeItem(s.best, { minR: c.minR, luck: c.luck, classes: this.owned }));
    s.inv.unshift(it);
    s.stats2.chests++;
    this.announce("item", it.r, it.name, "bau", it.slot);
    if (it.r > s.stats2.bestR) s.stats2.bestR = it.r;
    if (s.autoEq) this.autoEquipQuiet();
    this.emit();
    return it;
  }
  guildChest() {
    this.s.chests.g++;
    this.emit();
  }

  /* ---------- árvore ---------- */
  learn(h: HeroId, id: string) {
    const s = this.s;
    const n = TREE[h].find((x) => x.id === id);
    if (!n || !s.heroes[h].owned) return "no" as const;
    const r = s.tree[h][id] ?? 0;
    if (r >= n.max) return "max" as const;
    if (treeSpent(s, h) < TIER_REQ[n.tier]) return "tier" as const;
    if (pointsLeft(s) <= 0) return "points" as const;
    s.tree[h] = { ...s.tree[h], [id]: r + 1 };
    this.emit();
    return "ok" as const;
  }
  resetTree(h: HeroId) {
    const p = unit(this.s.best) * 20;
    if (this.s.gold < p) return false;
    this.s.gold -= p;
    this.s.tree[h] = {};
    this.emit();
    return true;
  }

  /* ---------- visual ---------- */
  buyCos(id: string) {
    const c = cosById(id);
    const s = this.s;
    if (!c || s.cos.owned.includes(id)) return false;
    const p = cosPrice(c);
    if (s.gold < p) return false;
    s.gold -= p;
    s.cos.owned.push(id);
    this.emit();
    return true;
  }
  wearCos(h: HeroId, id: string | null, kind: CosKind) {
    const s = this.s;
    if (id && !s.cos.owned.includes(id)) return;
    s.cos.eq[h] = { ...s.cos.eq[h], [kind]: id ?? undefined };
    this.emit();
  }
  /** Caixa de Visual: dá uma roupa/acessório que você ainda não tem */
  openCosBox() {
    const s = this.s;
    const price = unit(s.best) * 40;
    const left = COSMETICS.filter((c) => !s.cos.owned.includes(c.id));
    if (!left.length || s.gold < price) return null;
    s.gold -= price;
    const weights = left.map((c) => RARITIES[c.r].w);
    let x = Math.random() * weights.reduce((a, b) => a + b, 0);
    let got = left[0];
    for (let i = 0; i < left.length; i++) {
      x -= weights[i];
      if (x <= 0) {
        got = left[i];
        break;
      }
    }
    s.cos.owned.push(got.id);
    this.emit();
    return got;
  }

  /* ---------- registros ---------- */
  record(h: HeroId, dmg: number) {
    const r = this.s.rec;
    r.dmg[h] = (r.dmg[h] ?? 0) + dmg;
    if (dmg > (r.best[h] ?? 0)) r.best[h] = dmg;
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
    this.s.mode = v ? "advance" : "stage";
    this.emit();
  }
  setMode(m: Save["mode"]) {
    this.s.mode = m;
    this.s.auto = m === "advance";
    this.emit();
  }
  buyUpgrade(id: string) {
    const u = UPGRADES.find((x) => x.id === id);
    const s = this.s;
    if (!u) return "no" as const;
    const lv = s.up[id] ?? 0;
    if (lv >= u.max) return "max" as const;
    if (!upgradeOpen(s, u)) return "locked" as const;
    const c = upgradeCost(u, lv);
    if (s.gold < c) return "gold" as const;
    s.gold -= c;
    s.up = { ...s.up, [id]: lv + 1 };
    this.emit();
    return "ok" as const;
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
