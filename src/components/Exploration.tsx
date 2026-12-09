import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { Link } from "@tanstack/react-router";
import {
  Anchor, ChevronDown, ChevronUp, Code2, Crown, Crosshair, Home, LogOut, Mail, Map as MapIcon, Moon, Shield, ShoppingCart, Skull, Store, Swords, UserRound, UserPlus, Users, X, Zap,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import {
  EXPLORE_BOSS_AREA, EXPLORE_CAMP, EXPLORE_H, EXPLORE_SPOTS, EXPLORE_W, HEROES, RARITIES, exploreMonster, fmt, heroStats, petById, petPower, LOOT_TIERS, EXPLORE_MAPS, CHAIN_MAPS, mapById, spotsFor, MATS, SPOT_MAT, RECIPES, ALTAR_COST, unit, type MatKind, PETS, PET_RARITIES, MOUNTS, mountById, SLOTS, NORMAL_MAX_R, MAX_PLUS, HERO_IDS, type Slot,
  useAdvStore, type ExploreSpot, type HeroId, type Item, type MonsterKind,
} from "@/game/adventure";
import { HeroFace, HeroSprite, lookOf } from "@/game/heroes";
import { MonsterSprite } from "@/game/sprites";
import { REAL_MONS, SelvaDeco, SelvaGround, Liss3D, dir8, type Dir5 } from "@/game/selvaArt";
import { SELVA, selvaBlocked, selvaPath } from "@/game/selvaMap";
import { ItemIcon } from "@/game/ItemArt";
import { sfx, unlockAudio } from "@/game/sfx";
import { Avatar } from "@/components/Avatar";
import { CowArt, FeedTicker } from "@/components/LissAdventure";
import { ALCHEMIST, AbyssEmperor, AlchemistArt, AltarArt, Camp, ExploreDeco, ExploreGround, ExploreParticles, GatherNode, MERCHANT, MerchantArt } from "@/game/exploreArt";
import { PetSprite } from "@/game/pets";
import { MountList, MountSprite, MOUNT_3D } from "@/game/mounts";
import { ItemTile, LissAdventurePanel, type AdvTab } from "@/components/LissAdventurePanel";
import { useRoles } from "@/hooks/use-roles";
import { FriendRowView, InspectModal, MarketModal, loadProfiles, profileName, useFriends } from "@/components/GameSocial";

/* ------------------------------------------------------------------ */
type Mon = {
  id: number; spot: number; x: number; y: number; hp: number; max: number; atk: number; lvl: number; elite: boolean;
  kind: MonsterKind; c1: string; c2: string; dead: number; cd: number; aggro: boolean; hitAt: number; face: 1 | -1; stun: number; curse: number; atkAt: number; leader?: boolean;
};
const MON_NAME: Record<MonsterKind, string> = { slime: "Geleia", bat: "Morcego", mushroom: "Cogumelo", ghost: "Fantasma", eye: "Olho Maldito", golem: "Golem", skeleton: "Esqueleto", imp: "Diabrete", spider: "Aranha", plant: "Planta Carnívora", snake: "Serpente", lobisomem: "Lobisomem", yeti: "Yeti", golemr: "Golem de Pedra", zumbi: "Zumbi", criatura: "Criatura das Sombras", orc: "Orc", demonio: "Demônio", demazul: "Demônio Azul" };
const LEADER_RESPAWN = 180000;
/** mapa atual (só existe um mundo aberto por vez) */
let CUR_MAP = 1;
const XS = () => spotsFor(CUR_MAP);
/** tamanho do mundo atual (as Terras Selvagens são bem maiores que os outros mapas) */
const WORLD = { w: EXPLORE_W, h: EXPLORE_H };
const ISLAND = () => CUR_MAP === 4;
/** dá para pisar aqui? (só as Terras Selvagens têm água e pedras que bloqueiam) */
const walkable = (x: number, y: number) => !ISLAND() || !selvaBlocked(x, y);
/** empurra um ponto para o chão livre mais próximo */
function freeSpot(p: { x: number; y: number }) {
  if (walkable(p.x, p.y)) return p;
  for (let r = 32; r < 400; r += 32) for (let a = 0; a < 16; a++) {
    const x = p.x + Math.cos((a / 16) * Math.PI * 2) * r, y = p.y + Math.sin((a / 16) * Math.PI * 2) * r;
    if (walkable(x, y)) return { x, y };
  }
  return p;
}
const DEF_LAYOUT = { camp: { ...EXPLORE_CAMP }, boss: { ...EXPLORE_BOSS_AREA }, merchant: { ...MERCHANT }, alch: { ...ALCHEMIST } };
/** troca acampamento, covil, área do GM e NPCs de lugar conforme o mapa */
function applyLayout(mapId: number) {
  CUR_MAP = mapId;
  const isl = mapId === 4;
  Object.assign(WORLD, isl ? { w: SELVA.w, h: SELVA.h } : { w: EXPLORE_W, h: EXPLORE_H });
  Object.assign(EXPLORE_CAMP, isl ? SELVA.camp : DEF_LAYOUT.camp);
  Object.assign(EXPLORE_BOSS_AREA, isl ? SELVA.boss : DEF_LAYOUT.boss);
  Object.assign(GM_AREA, isl ? SELVA.gm : { x: 1150, y: 820, r: 170 });
  Object.assign(MERCHANT, isl ? { x: SELVA.camp.x - 90, y: SELVA.camp.y + 70 } : DEF_LAYOUT.merchant);
  Object.assign(ALCHEMIST, isl ? { x: SELVA.camp.x + 95, y: SELVA.camp.y - 60 } : DEF_LAYOUT.alch);
}
/** arena do chefe invocado pelo GM (meio do mapa) */
const GM_AREA = { x: 1150, y: 820, r: 170 };
const GM_BOSS_NAME = ["", "Avatar do Caos", "Avatar do Gelo Primordial", "Avatar do Fim dos Tempos", "Avatar da Fúria Selvagem"];
const SECRET_BOSS_NAME = ["", "Guardião da Sala Secreta", "Guardião Congelado", "Guardião Infernal", "Guardião das Terras Selvagens"];
const INV_PERIOD = 360000, INV_LEN = 90000;
/** invasão: a cada 6 min um spot (o mesmo para todos) fica com XP ×2 por 1min30 */
const invasionNow = (t = Date.now()) => ({ spot: Math.floor(t / INV_PERIOD) % XS().length, active: t % INV_PERIOD < INV_LEN, left: INV_LEN - (t % INV_PERIOD), next: INV_PERIOD - (t % INV_PERIOD) });
type Node = { spot: number; kind: MatKind; x: number; y: number; readyAt: number };
const makeNodes = (): Node[] => XS().flatMap((sp, i) => [0.6, 2.7, 4.6].map((a) => ({ spot: i, kind: SPOT_MAT[i], ...freeSpot({ x: sp.x + Math.cos(a) * sp.r * 0.72, y: sp.y + Math.sin(a) * sp.r * 0.72 }), readyAt: 0 })));
const altarPos = (i: number) => freeSpot({ x: XS()[i].x + XS()[i].r * 0.6, y: XS()[i].y - XS()[i].r * 0.58 });
type Float = { id: number; x: number; y: number; t: string; c: string; at: number; big?: boolean };
type Other = { id: string; name: string; hero: HeroId; x: number; y: number; rx: number; ry: number; hp: number; mhp: number; dead: boolean; team: string | null; act: number; face: 1 | -1; at: number; dir?: Dir5; mode?: PvpMode; pet?: string | null; mount?: string | null; gm?: boolean };
type PvpMode = "paz" | "hostil" | "massacre";
const MODE_INFO: Record<PvpMode, { label: string; icon: string; color: string; desc: string }> = {
  paz: { label: "Pacífico", icon: "🕊️", color: "#e5e7eb", desc: "Não ataca jogadores. Só quem está em Massacre pode te atacar." },
  hostil: { label: "Hostil", icon: "⚔️", color: "#fb923c", desc: "Pode atacar e ser atacado por quem também está Hostil ou em Massacre." },
  massacre: { label: "Massacre", icon: "☠️", color: "#ef4444", desc: "Pode atacar qualquer um (menos a sua equipe) e todos podem te atacar." },
};
/** regra estilo MIR4: quem pode atacar quem */
function canHit(att: PvpMode, vic: PvpMode) {
  if (att === "paz") return false;
  if (att === "massacre") return true;
  return vic !== "paz";
}
type Boss = { id?: number; kill_no: number; lvl: number; hp: number; max_hp: number; alive: boolean; spawn_at: string; killed_at: string | null };
type Team = { id: string; name: string; leader: string };
type Member = { user_id: string; team_id: string };

const MON_COLORS: Record<MonsterKind, [string, string]> = {
  slime: ["#5bd16f", "#c9ffd2"], bat: ["#4b3a7a", "#c9a0ff"], mushroom: ["#d9473f", "#fff2e0"], ghost: ["#cfd8ff", "#7d8bd6"],
  eye: ["#9b3ad9", "#ffd1ff"], golem: ["#6b6b7a", "#ffb34d"], skeleton: ["#e8e2d0", "#7a6f5a"], imp: ["#c43a2a", "#ffe0a0"],
  spider: ["#3a2a4a", "#ff5fae"], plant: ["#3f9e5a", "#ff8fc4"], snake: ["#7fbf4a", "#ffe27a"],
  lobisomem: ["#555", "#ddd"], yeti: ["#eef", "#9cf"], golemr: ["#777", "#9c6"], zumbi: ["#6a8", "#a85"], criatura: ["#bbb", "#888"], orc: ["#7c4", "#4af"], demonio: ["#c22", "#222"], demazul: ["#28c", "#fc4"],
};
const RANGED: HeroId[] = ["kael", "nyra", "grigri", "rubi"];
const SPEED = 230;
// câmera 3D (estilo MIR4): inclinação do chão, distância da perspectiva e altura do herói na tela
const TILT = 50, CAM_D = 950, CAM_Y = 0.64;
const TILT_SIN = Math.sin((TILT * Math.PI) / 180), TILT_COS = Math.cos((TILT * Math.PI) / 180);
const BOSS_NAME = "Imperador do Abismo";
const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const inCircle = (p: { x: number; y: number }, c: { x: number; y: number; r: number }, pad = 0) => dist(p, c) <= c.r + pad;
const names = new Map<string, { nome: string; avatar: string | null }>();
async function loadNames(ids: string[]) {
  const miss = [...new Set(ids)].filter((i) => i && !names.has(i));
  if (!miss.length) return;
  const { data } = await supabase.from("profiles").select("id,nome,avatar_url").in("id", miss);
  for (const p of (data ?? []) as { id: string; nome: string | null; avatar_url: string | null }[]) names.set(p.id, { nome: p.nome || "Membro", avatar: p.avatar_url });
}
const nameOf = (id: string) => names.get(id)?.nome ?? "Membro";

function spawnPoint(sp: ExploreSpot) {
  for (let k = 0; k < 12; k++) {
    const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * (sp.r - 30);
    const p = { x: sp.x + Math.cos(a) * r, y: sp.y + Math.sin(a) * r };
    if (walkable(p.x, p.y)) return p;
  }
  return freeSpot({ x: sp.x, y: sp.y });
}

/* ------------------------------------------------------------------ */
export function Exploration() {
  const [uid, setUid] = useState<string | null>(null);
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setUid(data.session?.user.id ?? null));
  }, []);
  if (!uid) return <p className="text-sm text-muted-foreground">Carregando…</p>;
  return <ExplorationInner uid={uid} />;
}

function ExplorationInner({ uid }: { uid: string }) {
  const store = useAdvStore(uid);
  const s = store.s;
  const [myName, setMyName] = useState("Você");
  useEffect(() => {
    void loadNames([uid]).then(() => setMyName(nameOf(uid)));
  }, [uid]);
  const [playing, setPlaying] = useState(false);
  // mundo aberto: ao passar pela fronteira, a próxima região começa onde você chegou
  const spawnRef = useRef<{ x: number; y: number; hp: number } | null>(null);
  const [mapId, setMapId] = useState<number>(() => { try { return Number(localStorage.getItem("xp-map")) || 1; } catch { return 1; } });
  useEffect(() => { try { localStorage.setItem("xp-map", String(mapId)); } catch { /* */ } }, [mapId]);
  const hero = s.explore.hero && s.heroes[s.explore.hero]?.owned ? s.explore.hero : null;

  if (store.taken) {
    return (
      <div className="xp-panel p-8 text-center">
        <p className="mb-3 text-sm">Seu jogo está aberto em outra aba ou aparelho.</p>
        <button className="xp-btn xp-btn-gold" onClick={() => store.takeOver()}>Jogar aqui</button>
      </div>
    );
  }
  if (!playing || !hero) return <HeroPick uid={uid} store={store} hero={hero} mapId={mapId} setMapId={setMapId} onEnter={(h) => { store.setExploreHero(h); unlockAudio(); setPlaying(true); }} />;
  return (
    <World key={mapId} uid={uid} myName={myName} hero={hero} store={store} mapId={mapId} onExit={() => setPlaying(false)}
      spawn={spawnRef.current}
      onCross={(to, x, y, hp) => { spawnRef.current = { x, y, hp }; setMapId(to); }} />
  );
}

/* ------------------------------ fronteira entre regiões (mundo aberto) ------------------------------ */
function Frontier({ side, to, lvl }: { side: "l" | "r"; to: ReturnType<typeof mapById>; lvl: number }) {
  const locked = lvl < to.minLvl;
  return (
    <>
      <div className={`xp-frontier is-${side} ${locked ? "is-locked" : ""}`} style={{ left: side === "r" ? WORLD.w - 60 : 0, height: WORLD.h }} />
      {[260, 750, 1240].map((y) => (
        <span key={y} className={`xp-frontier-sign ${locked ? "is-locked" : ""}`} style={{ left: side === "r" ? WORLD.w - 70 : 70, top: y }}>
          {side === "l" ? "⬅ " : ""}{to.icon} {to.name}{side === "r" ? " ➡" : ""}
          <small>{locked ? `🔒 Nível ${to.minLvl}` : `Nv ${to.minLvl}+ · XP ×${to.xp}`}</small>
        </span>
      ))}
    </>
  );
}

/* ------------------------------ escolher herói ------------------------------ */
function HeroPick({ uid, store, hero, onEnter, mapId, setMapId }: { uid: string; store: ReturnType<typeof useAdvStore>; hero: HeroId | null; onEnter: (h: HeroId) => void; mapId: number; setMapId: (m: number) => void }) {
  const s = store.s;
  const { topRole } = useRoles();
  const isDev = ["owner", "gm"].includes(topRole(uid) ?? "");
  const [sel, setSel] = useState<HeroId | null>(hero ?? store.lineup[0] ?? "liss");
  const [afk, setAfk] = useState<ReturnType<typeof store.collectAfk>>(null);
  const [market, setMarket] = useState(false);
  const [insp, setInsp] = useState(false);
  const afkRun = s.explore.afk;
  const collect = () => {
    const r = store.collectAfk();
    if (r) { sfx("victory"); setAfk(r); } else toast("Ainda não deu tempo de caçar nada (mínimo 1 minuto).");
  };
  return (
    <div className="xp-panel space-y-4 p-5">
      <div>
        <p className="xp-eyebrow">Modo Exploração</p>
        <h2 className="font-display text-xl font-bold">Escolha 1 herói para entrar</h2>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
          Ande pelo mapa, cace nos <b>spots</b> (mais XP que no jogo normal) e pegue <b>itens exclusivos</b> com raridades que só existem aqui:
          {" "}<b style={{ color: RARITIES[8].color }}>Ancestral</b>, <b style={{ color: RARITIES[9].color }}>Celestial</b> e <b style={{ color: RARITIES[10].color }}>Primordial</b>.
          No canto do mapa vive o <b>{BOSS_NAME}</b>, um chefe mundial com vida compartilhada: junte a guilda e monte uma equipe para derrubá-lo.
        </p>
      </div>
      <p className="xp-eyebrow">1. Escolha o mapa</p>
      <div className="grid gap-2 md:grid-cols-3">
        {EXPLORE_MAPS.map((M) => {
          const locked = s.lvl < M.minLvl && !isDev;
          return (
            <button key={M.id} className={`xp-mapcard xp-mapcard-${M.theme} ${mapId === M.id ? "is-on" : ""} ${locked ? "is-locked" : ""}`} disabled={locked} onClick={() => setMapId(M.id)}>
              <span className="text-3xl">{M.icon}</span>
              <span className="min-w-0 text-left">
                <b className="block">{M.name}</b>
                <small className="block text-white/70">{M.desc}</small>
                <small className="block font-bold text-[#ffb3b3]">👑 {M.boss}</small>
                <small className={`block font-bold ${locked ? "text-rose-300" : "text-emerald-300"}`}>{locked ? `🔒 Libera no Nv ${M.minLvl} (você: ${s.lvl})` : M.id === 1 ? "Aberto" : `Aberto · monstros +${M.dl} níveis`}</small>
              </span>
            </button>
          );
        })}
      </div>
      <p className="xp-eyebrow">2. Escolha o herói</p>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {store.owned.map((h) => {
          const st = heroStats(s, h);
          const lk = lookOf(s, h);
          return (
            <button key={h} onClick={() => setSel(h)} className={`xp-pick ${sel === h ? "is-on" : ""}`} style={{ ["--hc" as string]: HEROES[h].color }}>
              <span className="xp-pick-fig"><HeroSprite id={h} pose="idle" weapon={lk.weapon} wr={lk.wr} look={lk.look} /></span>
              <span className="min-w-0 text-left">
                <b style={{ color: HEROES[h].color }}>{HEROES[h].name}</b>
                <small className="block text-muted-foreground">{HEROES[h].cls} · {RANGED.includes(h) ? "à distância" : "corpo a corpo"}</small>
                <small className="mt-1 block font-bold text-[#f3d98c]">⚡ {fmt(st.power)}</small>
                <small className="block text-muted-foreground">❤ {fmt(st.hp)} · ⚔ {fmt(st.atk)}</small>
              </span>
            </button>
          );
        })}
      </div>
      {afkRun && (
        <div className="xp-afk">
          <Moon className="h-5 w-5 text-[#a78bfa]" />
          <div className="min-w-0 flex-1 text-sm">
            <b>{HEROES[afkRun.hero].name}</b> está caçando sozinho em <b>{XS()[afkRun.spot]?.name}</b> há {fmtDur(Date.now() - afkRun.since)} (máx. 8h).
          </div>
          <button className="xp-btn xp-btn-gold" onClick={collect}>Recolher caça</button>
        </div>
      )}
      {afk && (
        <div className="xp-afk xp-afk-done">
          <div className="min-w-0 flex-1 text-sm">
            <b>Caça parada em {afk.spot}</b> ({afk.mins} min): {fmt(afk.kills)} monstros · +{fmt(afk.xp)} XP{afk.up ? ` · subiu ${afk.up} nível(is)` : ""} · +{fmt(afk.gold)} ouro · {afk.items.length} itens
            <div className="mt-1 flex flex-wrap gap-1">{afk.items.slice(0, 16).map((it) => <span key={it.id} title={it.name}><ItemIcon it={it} size={26} /></span>)}</div>
          </div>
          <button className="xp-link" onClick={() => setAfk(null)}>ok</button>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <button className="xp-btn xp-btn-dark" onClick={() => setMarket(true)}><ShoppingCart className="h-4 w-4" /> Mercado</button>
        <button className="xp-btn xp-btn-dark" onClick={() => setInsp(true)}><UserRound className="h-4 w-4" /> Meu personagem</button>
        {market && <MarketModal store={store} me={uid} onClose={() => setMarket(false)} />}
        {insp && <InspectModal userId={uid} me={uid} onClose={() => setInsp(false)} />}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button className="xp-btn xp-btn-gold" disabled={!sel || !!afkRun} onClick={() => sel && onEnter(sel)} title={afkRun ? "Recolha a caça parada primeiro" : ""}>
          <MapIcon className="h-4 w-4" /> Entrar na Exploração
        </button>
        <span className="text-xs text-muted-foreground">
          Exploração: {fmt(s.explore.kills)} monstros · {s.explore.exItems} itens exclusivos · {s.explore.bossKills} vitórias contra o chefe
        </span>
      </div>
    </div>
  );
}

/* ------------------------------ habilidades (estilo MIR4) ------------------------------ */
type SkillKind = "strike" | "aoe" | "heal" | "buff" | "shield" | "summon" | "drain";
type XSkill = {
  name: string; icon: string; cd: number; kind: SkillKind; mult?: number; radius?: number; heal?: number;
  stun?: number; curse?: number; buff?: { atk?: number; aspd?: number; crit?: number; def?: number; regen?: number; dur: number }; shield?: number; selfCost?: number;
  fx: string; color: string; desc: string;
};
const KIT: Record<HeroId, XSkill[]> = {
  liss: [
    { name: "Corte de Pétala", icon: "🗡️", cd: 4, kind: "strike", mult: 2.4, fx: "slash", color: "#ff8fc4", desc: "Golpe rápido: 2,4× o ataque." },
    { name: "Pétalas Curativas", icon: "🌸", cd: 9, kind: "heal", heal: 0.3, mult: 1.4, radius: 160, fx: "heal", color: "#ff8fc4", desc: "Cura 30% da vida (sua e da equipe por perto) e fere em volta (1,4×)." },
    { name: "Bênção da Sakura", icon: "💮", cd: 22, kind: "buff", buff: { regen: 0.04, def: 0.3, dur: 10 }, fx: "buff", color: "#ffd1e8", desc: "Por 10s: regenera 4% da vida por segundo e +30% de defesa." },
    { name: "Tempestade de Pétalas", icon: "🌪️", cd: 14, kind: "aoe", mult: 3.6, radius: 230, fx: "storm", color: "#ff5fae", desc: "Redemoinho de pétalas: 3,6× o ataque em área." },
  ],
  kael: [
    { name: "Flecha Perfurante", icon: "🏹", cd: 5, kind: "strike", mult: 4, fx: "beam", color: "#86efac", desc: "Disparo carregado: 4× o ataque." },
    { name: "Chuva de Flechas", icon: "🌧️", cd: 11, kind: "aoe", mult: 2.8, radius: 200, fx: "rain", color: "#4ade80", desc: "Flechas caem em área: 2,8× o ataque." },
    { name: "Erva Verde", icon: "🌿", cd: 20, kind: "buff", buff: { aspd: 0.7, crit: 25, dur: 8 }, fx: "buff", color: "#4ade80", desc: "Por 8s: +70% de velocidade e +25% de crítico." },
    { name: "Erva Medicinal", icon: "🍃", cd: 16, kind: "heal", heal: 0.28, fx: "heal", color: "#86efac", desc: "Cura 28% da vida (sua e da equipe por perto)." },
  ],
  nyra: [
    { name: "Bola de Fogo", icon: "🔥", cd: 4, kind: "strike", mult: 3, fx: "fire", color: "#fb923c", desc: "Bola de fogo: 3× o ataque." },
    { name: "Meteoro", icon: "☄️", cd: 12, kind: "aoe", mult: 5, radius: 170, stun: 1.5, fx: "meteor", color: "#f97316", desc: "Meteoro em área: 5× o ataque e atordoa 1,5s." },
    { name: "Escudo Arcano", icon: "🔷", cd: 20, kind: "shield", shield: 0.35, fx: "shield", color: "#60a5fa", desc: "Escudo que absorve 35% da sua vida." },
    { name: "Nevasca", icon: "❄️", cd: 16, kind: "aoe", mult: 2.4, radius: 260, stun: 2, fx: "frost", color: "#7dd3fc", desc: "Nevasca enorme: 2,4× o ataque e congela 2s." },
  ],
  tora: [
    { name: "Golpe de Escudo", icon: "🛡️", cd: 5, kind: "strike", mult: 2.2, stun: 1.2, fx: "slash", color: "#fbbf24", desc: "2,2× o ataque e atordoa 1,2s." },
    { name: "Muralha Dourada", icon: "🏰", cd: 16, kind: "shield", shield: 0.45, fx: "shield", color: "#fbbf24", desc: "Escudo que absorve 45% da sua vida." },
    { name: "Terremoto", icon: "🌋", cd: 12, kind: "aoe", mult: 2.4, radius: 200, stun: 1, fx: "quake", color: "#d97706", desc: "Abala o chão: 2,4× em área e atordoa." },
    { name: "Segundo Fôlego", icon: "💛", cd: 24, kind: "heal", heal: 0.4, fx: "heal", color: "#fde68a", desc: "Recupera 40% da vida (e da equipe por perto)." },
  ],
  sweet: [
    { name: "Arranhão Triplo", icon: "🐾", cd: 4, kind: "strike", mult: 3, fx: "slash", color: "#f0abfc", desc: "Três arranhões: 3× o ataque." },
    { name: "Miado Fofo", icon: "😻", cd: 12, kind: "heal", heal: 0.2, radius: 180, stun: 2, fx: "heal", color: "#f0abfc", desc: "Cura 20% (você e equipe) e encanta os inimigos em volta por 2s." },
    { name: "Ronronar", icon: "💤", cd: 18, kind: "buff", buff: { crit: 30, aspd: 0.3, dur: 8 }, fx: "buff", color: "#f5d0fe", desc: "Por 8s: +30% de crítico e +30% de velocidade." },
    { name: "Bola de Pelo", icon: "🧶", cd: 10, kind: "aoe", mult: 2.6, radius: 190, fx: "storm", color: "#e879f9", desc: "Rola um novelo gigante: 2,6× em área." },
  ],
  tome: [
    { name: "Golpe Brutal", icon: "🪓", cd: 5, kind: "strike", mult: 3.2, fx: "slash", color: "#a855f7", desc: "Golpe pesado: 3,2× o ataque." },
    { name: "Mão de Vaca", icon: "🐄", cd: 12, kind: "summon", mult: 4.5, radius: 210, stun: 1, fx: "cow", color: "#fff", desc: "Uma vaca atropela tudo: 4,5× em área e atordoa. Muuu!" },
    { name: "Grito de Guerra", icon: "📣", cd: 20, kind: "buff", buff: { atk: 0.4, dur: 9 }, fx: "buff", color: "#c084fc", desc: "Por 9s: +40% de ataque." },
    { name: "Redemoinho", icon: "🌀", cd: 11, kind: "aoe", mult: 3, radius: 180, fx: "storm", color: "#a855f7", desc: "Gira o espadão: 3× em área." },
  ],
  grigri: [
    { name: "Raio Sombrio", icon: "⚡", cd: 4, kind: "strike", mult: 3.4, fx: "beam", color: "#c084fc", desc: "Raio sombrio: 3,4× o ataque." },
    { name: "Chamas do Vazio", icon: "🔮", cd: 11, kind: "aoe", mult: 3, radius: 200, curse: 6, fx: "void", color: "#a855f7", desc: "3× em área e amaldiçoa: inimigos recebem +25% de dano por 6s." },
    { name: "Drenar Vida", icon: "🩸", cd: 9, kind: "drain", mult: 2.6, heal: 0.18, fx: "drain", color: "#f43f5e", desc: "2,6× o ataque e rouba 18% da sua vida." },
    { name: "Pacto Sombrio", icon: "🌑", cd: 24, kind: "buff", buff: { atk: 0.55, dur: 10 }, selfCost: 0.1, fx: "buff", color: "#7c3aed", desc: "Gasta 10% da vida: +55% de ataque por 10s." },
  ],
  rubi: [
    { name: "Tiro Duplo", icon: "🔫", cd: 3, kind: "strike", mult: 2.8, fx: "beam", color: "#ff4fb8", desc: "Dispara as duas pistolas: 2,8× o ataque." },
    { name: "Chuva de Balas", icon: "💥", cd: 10, kind: "aoe", mult: 3.4, radius: 210, fx: "rain", color: "#ff4fb8", desc: "Gira atirando para todo lado: 3,4× em área." },
    { name: "Foco da Estrela", icon: "⭐", cd: 20, kind: "buff", buff: { aspd: 0.8, crit: 20, dur: 8 }, fx: "buff", color: "#fbcfe8", desc: "As presilhas brilham: +80% de velocidade de tiro e +20% de crítico por 8s." },
    { name: "Tiro Rubro", icon: "❤️‍🔥", cd: 14, kind: "drain", mult: 4.2, heal: 0.15, fx: "beam", color: "#be123c", desc: "Bala carregada: 4,2× o ataque e recupera 15% da vida." },
  ],
};

type Fx = { id: number; kind: string; x: number; y: number; x2?: number; y2?: number; r?: number; color: string; at: number; dur: number };
type Tele = { id: number; kind: "circle" | "line"; x: number; y: number; x2?: number; y2?: number; r: number; at: number; start: number; dmg: number; name: string };

/* ------------------------------ mundo ------------------------------ */
function World({ uid, myName, hero, store, onExit, mapId, spawn, onCross }: { uid: string; myName: string; hero: HeroId; store: ReturnType<typeof useAdvStore>; onExit: () => void; mapId: number; spawn?: { x: number; y: number; hp: number } | null; onCross?: (to: number, x: number, y: number, hp: number) => void }) {
  applyLayout(mapId);
  const MAP = mapById(mapId);
  const BOSS_NAME = MAP.boss;
  const BOSS_POW = mapId === 4 ? 1.15 : 1 + (mapId - 1) * 0.3;
  const s = store.s;
  const { topRole } = useRoles();
  const isDev = ["owner", "gm"].includes(topRole(uid) ?? "");
  const [gm, setGm] = useState<{ on: boolean; god: boolean; mult: number }>(() => {
    try { return { on: false, god: false, mult: 20, ...JSON.parse(localStorage.getItem("xp-gm") ?? "{}") }; } catch { return { on: false, god: false, mult: 20 }; }
  });
  useEffect(() => { try { localStorage.setItem("xp-gm", JSON.stringify(gm)); } catch { /* */ } }, [gm]);
  const gmOn = isDev && gm.on;
  // GM ligado = imortal sempre
  const gmRef = useRef({ on: gmOn, god: gmOn || (isDev && gm.god) });
  gmRef.current = { on: gmOn, god: gmOn || (isDev && gm.god) };
  const st = useMemo(() => {
    const b = heroStats(s, hero);
    if (!gmOn) return b;
    const k = gm.mult;
    return { ...b, atk: b.atk * k, hp: b.hp * k, def: b.def * k, crit: Math.min(75, b.crit + 30), dps: b.dps * k, power: b.power * k };
  }, [store.ver, hero, gmOn, gm.mult]); // eslint-disable-line react-hooks/exhaustive-deps
  const mount = mountById(s.mounts.active);
  const mountRef = useRef(mount);
  mountRef.current = mount;
  const [dev, setDev] = useState(false);
  const [charTab, setCharTab] = useState<AdvTab | null>(null);
  const [mountPick, setMountPick] = useState(false);
  const stRef = useRef(st);
  stRef.current = st;
  const lk = lookOf(s, hero);
  const kit = KIT[hero];
  const ranged = RANGED.includes(hero);
  const range = ranged ? 230 : 75;

  const vp = useRef<HTMLDivElement>(null);
  const [vpSize, setVpSize] = useState({ w: 900, h: 560 });
  // painéis dentro do jogo (estilo MIR4): gaveta da direita e rastreador de spots da esquerda
  type Panel = "spots" | "coleta" | "rank" | "equipe" | "social" | "itens";
  const [panel, setPanel] = useState<Panel | null>(null);
  const [tracker, setTracker] = useState(() => { try { return localStorage.getItem("xp-tracker") !== "0"; } catch { return true; } });
  const [full, setFull] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  // tela cheia de verdade (API do navegador); se não der, o CSS faz a tela inteira
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    if (full && !document.fullscreenElement) el.requestFullscreen?.().catch(() => { /* fica no modo CSS */ });
    if (!full && document.fullscreenElement === el) void document.exitFullscreen?.();
  }, [full]);
  useEffect(() => {
    const f = () => { if (!document.fullscreenElement) setFull(false); };
    document.addEventListener("fullscreenchange", f);
    return () => document.removeEventListener("fullscreenchange", f);
  }, []);
  const crossing = useRef(false);
  const gateMsg = useRef(0);
  // câmera 3D inclinada (estilo MIR4) — pode desligar para PC/celular fraco
  const [tilt3d, setTilt3d] = useState(() => { try { return localStorage.getItem("xp-3d") !== "0"; } catch { return true; } });
  useEffect(() => { try { localStorage.setItem("xp-3d", tilt3d ? "1" : "0"); } catch { /* */ } }, [tilt3d]);
  const [banner, setBanner] = useState<string | null>(spawn ? `${mapById(mapId).icon} ${mapById(mapId).name}` : null);
  useEffect(() => { if (!banner) return; const t = setTimeout(() => setBanner(null), 2800); return () => clearTimeout(t); }, [banner]);
  useEffect(() => {
    if (!vp.current) return;
    const ro = new ResizeObserver(() => setVpSize({ w: vp.current!.clientWidth, h: vp.current!.clientHeight }));
    ro.observe(vp.current);
    return () => ro.disconnect();
  }, []);

  // ---- estado da simulação (refs) ----
  const me = useRef({
    x: spawn?.x ?? EXPLORE_CAMP.x, y: spawn?.y ?? EXPLORE_CAMP.y, tx: null as number | null, ty: null as number | null, hp: spawn ? Math.max(1, Math.min(st.hp, spawn.hp)) : st.hp, dead: 0, cd: 0, face: 1 as 1 | -1, act: 0, hurtAt: 0,
    target: null as number | "boss" | string | null, cds: [0, 0, 0, 0], shield: 0,
    buffs: [] as { until: number; atk?: number; aspd?: number; crit?: number; def?: number; regen?: number; icon: string; name: string }[],
    potCd: 0, castAt: 0, castName: "", riding: false, mvAt: 0, dir: "se" as Dir5, svx: 1, svy: 0.4,
  });
  const mons = useRef<Mon[]>([]);
  const floats = useRef<Float[]>([]);
  const fx = useRef<Fx[]>([]);
  const tele = useRef<Tele[]>([]);
  const keys = useRef(new Set<string>());
  const fid = useRef(0);
  const [auto, setAuto] = useState(true);
  const autoRef = useRef(auto);
  autoRef.current = auto;
  const [autoSkill, setAutoSkill] = useState(true);
  const autoSkillRef = useRef(autoSkill);
  autoSkillRef.current = autoSkill;
  const [, setFrame] = useState(0);
  const [loot, setLoot] = useState<Item[]>([]);
  const [shop, setShop] = useState(false);
  const others = useRef<Map<string, Other>>(new Map());
  const [online, setOnline] = useState<{ id: string; name: string; hero: HeroId; team: string | null }[]>([]);
  const bossRef = useRef<Boss | null>(null);
  const [boss, setBoss] = useState<Boss | null>(null);
  const pendingBoss = useRef(0);
  const bossAi = useRef({ claw: 1.5, slam: 6, breath: 11, rain: 16, anim: "idle" as "idle" | "atk" | "cast" | "hit", animUntil: 0 });
  const [rank, setRank] = useState<{ user_id: string; dmg: number }[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const myTeam = members.find((m) => m.user_id === uid)?.team_id ?? null;
  const myTeamRef = useRef(myTeam);
  myTeamRef.current = myTeam;
  const [reward, setReward] = useState<ReturnType<typeof store.exploreBossReward> | null>(null);
  const chan = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const nameRef = useRef(myName);
  nameRef.current = myName;
  const mode = (s.explore.mode ?? "paz") as PvpMode;
  const modeRef = useRef(mode);
  modeRef.current = mode;
  const [pin, setPin] = useState<number | null>(null);
  const pinRef = useRef(pin);
  pinRef.current = pin;
  const pet = petById(s.pets.active);
  const petRef = useRef({ x: EXPLORE_CAMP.x - 40, y: EXPLORE_CAMP.y, cd: 1, sp: 6, revived: 0, act: 0 });
  const petDefRef = useRef(pet);
  petDefRef.current = pet;
  const petStars = pet ? s.pets.owned[pet.id] ?? 1 : 0;
  const petStarsRef = useRef(petStars);
  petStarsRef.current = petStars;
  const [inspect, setInspect] = useState<string | null>(null);
  const [market, setMarket] = useState<{ sellTo: string | null } | null>(null);
  const fr = useFriends(uid);
  const leaderAt = useRef<number[]>(XS().map(() => performance.now() + rnd(15000, 45000)));
  const [boxes, setBoxes] = useState(false);
  const pathRef = useRef<{ tx: number; ty: number; at: number; pts: { x: number; y: number }[] } | null>(null);
  const nodes = useRef<Node[]>([]);
  if (!nodes.current.length) nodes.current = makeNodes();
  const gatherRef = useRef<{ node: number; start: number; end: number } | null>(null);
  const altarUntil = useRef<number[]>(XS().map(() => 0));
  const [shopTab, setShopTab] = useState<"shop" | "alchemy">("shop");
  const lastInv = useRef(-1);

  const float = (x: number, y: number, t: string, c: string, big = false) => {
    floats.current.push({ id: ++fid.current, x, y, t, c, at: performance.now(), big });
    if (floats.current.length > 50) floats.current.shift();
  };
  const addFx = (f: Omit<Fx, "id" | "at">) => {
    fx.current.push({ ...f, id: ++fid.current, at: performance.now() });
    if (fx.current.length > 30) fx.current.shift();
  };
  /** status com os buffs ativos */
  const eff = () => {
    const b = stRef.current;
    const now = performance.now();
    let atk = 1, aspd = 1, crit = 0, def = 1, regen = 0;
    for (const x of me.current.buffs) if (x.until > now) { atk += x.atk ?? 0; aspd += x.aspd ?? 0; crit += x.crit ?? 0; def += x.def ?? 0; regen += x.regen ?? 0; }
    return { atk: b.atk * atk, aspd: Math.min(5, b.aspd * aspd), crit: Math.min(90, b.crit + crit), def: b.def * def, hp: b.hp, regen };
  };
  const damageMe = (d: number) => {
    const m = me.current;
    if (gmRef.current.god) { m.hurtAt = performance.now(); m.hp = stRef.current.hp; if (Math.random() < 0.2) float(m.x + rnd(-10, 10), m.y - 95, "IMORTAL", "#22d3ee"); return 0; }
    if (m.shield > 0) {
      const a = Math.min(m.shield, d);
      m.shield -= a; d -= a;
      if (a > 0) float(m.x + 14, m.y - 80, `🛡 ${fmt(Math.round(a))}`, "#93c5fd");
    }
    m.hp -= d;
    m.hurtAt = performance.now();
    return d;
  };

  // ---- monstros iniciais ----
  useEffect(() => {
    const list: Mon[] = [];
    let id = 0;
    XS().forEach((sp, i) => {
      for (let k = 0; k < 10; k++) list.push(makeMon(++id, i, sp, s.best));
    });
    mons.current = list;
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- chefe mundial ----
  const loadBoss = useCallback(async () => {
    const { data } = await supabase.rpc("explore_boss_state" as never, { p_map: mapId } as never);
    if (data) { bossRef.current = data as Boss; setBoss(data as Boss); }
  }, []);
  const claimIfAny = useCallback(async (kill: number, bossId = mapId) => {
    const key = bossId === 1 ? kill : bossId * 100000 + kill;
    if (store.s.explore.claimed.includes(key)) return;
    const { data } = await supabase.rpc("explore_boss_rank" as never, { p_kill: kill, p_map: bossId } as never);
    const r = ((data ?? []) as { dmg: number; rank: number; players: number; total: number }[])[0];
    if (!r || r.rank <= 0) return;
    const gm = bossId > 10;
    const out = store.exploreBossReward(key, r.rank, r.players, r.total ? Number(r.dmg) / Number(r.total) : 0, mapId, gm, gm ? GM_AREA : EXPLORE_BOSS_AREA);
    if (out) { sfx("victory"); setReward(out); }
  }, [store]);
  // chefe do GM (id 10+mapa) e Sala Secreta (id 20+mapa): os dois usam a mesma arena no meio do mapa
  const gmBossRef = useRef<Boss | null>(null);
  const [gmBoss, setGmBoss] = useState<Boss | null>(null);
  const gmIdRef = useRef(10 + mapId);
  const pendingGm = useRef(0);
  const gmAi = useRef({ claw: 2, anim: "idle" as "idle" | "atk" | "hit", until: 0 });
  const isSecret = gmBoss ? (gmBoss.id ?? gmIdRef.current) > 20 : false;
  const gmName = isSecret ? SECRET_BOSS_NAME[mapId] : GM_BOSS_NAME[mapId];
  const rollSecret = useCallback(async (id: number, kill: number) => {
    const { data, error } = await supabase.rpc("secret_box_roll" as never, { p_map: id, p_kill: kill } as never);
    if (error) return;
    if (data === true) {
      sfx("legend");
      toast.success("💖 CAIXA DA RUBI! Você tirou os 5%! Abrindo…", { duration: 8000 });
      const f = await store.syncGrants();
      if (f.length) window.dispatchEvent(new CustomEvent("hero-granted", { detail: f }));
    } else toast("🔮 A Caixa da Samy não veio desta vez (5% de chance por abate).");
  }, [store]);
  const onGmDead = useCallback((b: Boss) => {
    const id = b.id ?? gmIdRef.current;
    setTimeout(() => void claimIfAny(b.kill_no, id), 1500);
    if (id > 20) setTimeout(() => void rollSecret(id, b.kill_no), 2200);
  }, [claimIfAny, rollSecret]);
  useEffect(() => {
    const ids = [10 + mapId, 20 + mapId];
    const pick = (list: Boss[]) => {
      const alive = list.find((b) => b.alive && (b.id ?? 0) > 20) ?? list.find((b) => b.alive);
      return alive ?? list.find((b) => b.id === gmIdRef.current) ?? list[0];
    };
    const load = async (first = false) => {
      const res = await Promise.all(ids.map((id) => supabase.rpc("explore_boss_state" as never, { p_map: id } as never)));
      const list = res.map((r, i) => (r.data ? { ...(r.data as Boss), id: ids[i] } : null)).filter(Boolean) as Boss[];
      if (!list.length) return;
      const b = pick(list);
      gmIdRef.current = b.id ?? 10 + mapId;
      gmBossRef.current = b;
      setGmBoss(b);
      if (first) for (const x of list) if (!x.alive && x.kill_no > 0) { void claimIfAny(x.kill_no, x.id); if ((x.id ?? 0) > 20) void rollSecret(x.id!, x.kill_no); }
    };
    void load(true);
    const t = setInterval(() => void load(), 15000);
    const ch = supabase
      .channel(`xg-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "explore_boss", filter: `id=in.(${ids.join(",")})` }, (p) => {
        const b = { ...(p.new as Boss), id: (p.new as { id: number }).id };
        const cur = gmBossRef.current;
        const secret = (b.id ?? 0) > 20;
        const name = secret ? SECRET_BOSS_NAME[mapId] : GM_BOSS_NAME[mapId];
        // a arena mostra o chefe vivo; a Sala Secreta tem prioridade
        if (b.alive || !cur || cur.id === b.id || !cur.alive) {
          const prev = cur?.id === b.id ? cur : null;
          gmIdRef.current = b.id ?? gmIdRef.current;
          gmBossRef.current = b;
          setGmBoss(b);
          if (!prev?.alive && b.alive) {
            sfx("roar");
            if (secret) toast(`🔮 O GM abriu a SALA SECRETA! Entre pelo portal no acampamento — o ${name} pode dar a Caixa da Samy (5%)!`, { duration: 12000 });
            else toast(`✨ O GM invocou o ${name}! Vá para o meio do mapa — muitos itens de grau alto e negociáveis!`, { duration: 10000 });
          }
          if (prev?.alive && !b.alive) { sfx("bossDie"); toast(`👑 ${name} derrotado! Baús caíram no chão.`); onGmDead(b); }
        }
      })
      .subscribe();
    const t2 = setInterval(async () => {
      const d = Math.round(pendingGm.current);
      if (d <= 0) return;
      pendingGm.current = 0;
      const id = gmIdRef.current;
      const { data } = await supabase.rpc("explore_boss_hit" as never, { p_dmg: d, p_map: id } as never);
      if (data) {
        const prev = gmBossRef.current;
        const b = { ...(data as Boss), id };
        if (prev && prev.id !== id) return;
        gmBossRef.current = b;
        setGmBoss(b);
        if (prev?.alive && !b.alive) onGmDead(b);
      }
    }, 650);
    return () => { clearInterval(t); clearInterval(t2); void supabase.removeChannel(ch); };
  }, [mapId, claimIfAny, rollSecret, onGmDead]);
  const pendingLoot = useRef<string | null>(null);

  useEffect(() => {
    void loadBoss().then(() => {
      const b = bossRef.current;
      if (b) void claimIfAny(b.alive ? b.kill_no - 1 : b.kill_no);
    });
    const t = setInterval(loadBoss, 15000);
    const ch = supabase
      .channel(`xb-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "explore_boss", filter: `id=eq.${mapId}` }, (p) => {
        const prev = bossRef.current;
        const b = p.new as Boss;
        bossRef.current = b;
        setBoss(b);
        if (prev?.alive && !b.alive) {
          sfx("bossDie");
          toast(`👑 O ${BOSS_NAME} foi derrotado!`, { duration: 8000 });
          setTimeout(() => void claimIfAny(b.kill_no), 1500);
        }
        if (!prev?.alive && b.alive) toast(`⚠️ O ${BOSS_NAME} renasceu (Nv ${b.lvl})!`);
      })
      .subscribe();
    return () => { clearInterval(t); void supabase.removeChannel(ch); };
  }, [loadBoss, claimIfAny]);

  useEffect(() => {
    const load = async () => {
      const b = bossRef.current;
      if (!b) return;
      const { data } = await supabase.from("explore_boss_dmg" as never).select("user_id,dmg").eq("map", mapId).eq("kill_no", b.kill_no).order("dmg", { ascending: false }).limit(8);
      const rows = ((data ?? []) as unknown) as { user_id: string; dmg: number }[];
      await loadNames(rows.map((r) => r.user_id));
      setRank(rows);
    };
    void load();
    const t = setInterval(load, 5000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    const t = setInterval(async () => {
      const d = Math.round(pendingBoss.current);
      if (d <= 0) return;
      pendingBoss.current = 0;
      const { data } = await supabase.rpc("explore_boss_hit" as never, { p_dmg: d, p_map: mapId } as never);
      if (data) {
        const b = data as Boss;
        store.addBossDmg(d);
        const prev = bossRef.current;
        bossRef.current = b;
        setBoss(b);
        if (prev?.alive && !b.alive) setTimeout(() => void claimIfAny(b.kill_no), 1500);
      }
    }, 650);
    return () => clearInterval(t);
  }, [store, claimIfAny]);

  // ---- equipes ----
  const loadTeams = useCallback(async () => {
    const [{ data: t }, { data: m }] = await Promise.all([
      supabase.from("explore_teams" as never).select("id,name,leader"),
      supabase.from("explore_team_members" as never).select("user_id,team_id"),
    ]);
    const mm = ((m ?? []) as unknown) as Member[];
    await loadNames(mm.map((x) => x.user_id));
    setTeams(((t ?? []) as unknown) as Team[]);
    setMembers(mm);
  }, []);
  useEffect(() => {
    void loadTeams();
    const ch = supabase
      .channel(`xt-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "explore_team_members" }, () => void loadTeams())
      .on("postgres_changes", { event: "*", schema: "public", table: "explore_teams" }, () => void loadTeams())
      .subscribe();
    return () => { void supabase.removeChannel(ch); };
  }, [loadTeams]);
  const createTeam = async () => {
    const name = window.prompt("Nome da equipe", `Equipe de ${myName}`.slice(0, 24));
    if (!name || name.trim().length < 2) return;
    const { error } = await supabase.rpc("explore_team_create" as never, { p_name: name.trim() } as never);
    if (error) toast.error("Não deu para criar a equipe");
    else { toast.success("Equipe criada! Convide quem está explorando."); void loadTeams(); }
  };
  const joinTeam = async (id: string) => {
    const { data } = await supabase.rpc("explore_team_join" as never, { p_team: id } as never);
    if (data) { toast.success("Você entrou na equipe!"); void loadTeams(); } else toast.error("Equipe cheia (5) ou não existe mais");
  };
  const leaveTeam = async () => {
    await supabase.rpc("explore_team_leave" as never);
    void loadTeams();
  };
  const invite = (to: string) => {
    if (!myTeam) return toast.error("Crie uma equipe primeiro");
    const t = teams.find((x) => x.id === myTeam);
    void chan.current?.send({ type: "broadcast", event: "invite", payload: { to, from: uid, fromName: myName, team: myTeam, teamName: t?.name ?? "Equipe" } });
    toast.success(`Convite enviado para ${online.find((o) => o.id === to)?.name ?? "o jogador"}`);
  };

  // ---- multiplayer ----
  useEffect(() => {
    const ch = supabase.channel(`explore-world-${mapId}`, { config: { presence: { key: uid }, broadcast: { self: false } } });
    chan.current = ch;
    ch.on("broadcast", { event: "pos" }, ({ payload }) => {
      const p = payload as Omit<Other, "rx" | "ry" | "at">;
      const o = others.current.get(p.id);
      others.current.set(p.id, { ...p, rx: o?.rx ?? p.x, ry: o?.ry ?? p.y, at: performance.now() });
    });
    ch.on("broadcast", { event: "fx" }, ({ payload }) => {
      const p = payload as Omit<Fx, "id" | "at">;
      addFx(p);
    });
    ch.on("broadcast", { event: "heal" }, ({ payload }) => {
      const p = payload as { to: string[]; pct: number; from: string; name: string };
      if (!p.to.includes(uid)) return;
      const m = me.current;
      if (m.dead) return;
      const h = stRef.current.hp * p.pct;
      m.hp = Math.min(stRef.current.hp, m.hp + h);
      float(m.x, m.y - 100, `+${fmt(Math.round(h))} (${p.from})`, "#5ef08a");
      addFx({ kind: "heal", x: m.x, y: m.y, color: "#5ef08a", dur: 700 });
    });
    ch.on("broadcast", { event: "pvp" }, ({ payload }) => {
      const p = payload as { to: string; from: string; fromName: string; dmg: number; mode: PvpMode };
      if (p.to !== uid) return;
      const m = me.current;
      if (m.dead || inCircle(m, EXPLORE_CAMP)) return;
      const o = others.current.get(p.from);
      if (o?.team && o.team === myTeamRef.current) return;
      if (!canHit(p.mode, modeRef.current)) return;
      const d = damageMe(p.dmg * 0.5);
      float(m.x, m.y - 100, `-${fmt(Math.round(d))} (${p.fromName})`, "#ff3b3b");
      addFx({ kind: "claw", x: m.x, y: m.y - 30, color: "#ff3b3b", dur: 300 });
      if (m.hp <= 0 && !m.dead) {
        void chan.current?.send({ type: "broadcast", event: "pvpkill", payload: { to: p.from, victim: nameRef.current } });
        toast.error(`☠️ ${p.fromName} te derrotou!`);
      }
    });
    ch.on("broadcast", { event: "pvpkill" }, ({ payload }) => {
      const p = payload as { to: string; victim: string };
      if (p.to !== uid) return;
      store.addPk();
      sfx("victory");
      toast.success(`⚔️ Você derrotou ${p.victim}!`);
      if (me.current.target === `p:${p.to}`) me.current.target = null;
    });
    ch.on("broadcast", { event: "invite" }, ({ payload }) => {
      const p = payload as { to: string; fromName: string; team: string; teamName: string };
      if (p.to !== uid) return;
      sfx("buff");
      toast(`📨 ${p.fromName} te convidou para a equipe "${p.teamName}"`, { duration: 20000, action: { label: "Entrar", onClick: () => void joinTeam(p.team) } });
    });
    ch.on("presence", { event: "sync" }, () => {
      const st0 = ch.presenceState() as Record<string, { name: string; hero: HeroId; team: string | null }[]>;
      setOnline(Object.entries(st0).map(([id, arr]) => ({ id, ...arr[0] })).filter((x) => x.id !== uid));
      for (const id of [...others.current.keys()]) if (!st0[id]) others.current.delete(id);
    });
    ch.subscribe((status) => {
      if (status === "SUBSCRIBED") void ch.track({ name: nameRef.current, hero, team: myTeamRef.current });
    });
    return () => { chan.current = null; void supabase.removeChannel(ch); };
  }, [uid, hero]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    void chan.current?.track({ name: myName, hero, team: myTeam });
  }, [myName, hero, myTeam]);

  // ---- ações ----
  const potion = (k: "pot" | "big" | "elixir") => {
    const m = me.current;
    const now = performance.now();
    if (m.dead || now < m.potCd) return;
    const ex = store.s.explore;
    if (k === "pot") {
      if (store.s.potions <= 0 || m.hp >= stRef.current.hp) return;
      store.s.potions--;
      m.hp = Math.min(stRef.current.hp, m.hp + stRef.current.hp * 0.45);
      float(m.x, m.y - 100, "+45% ❤", "#5ef08a");
    } else if (k === "big") {
      if (ex.bigPots <= 0 || m.hp >= stRef.current.hp) return;
      ex.bigPots--;
      m.hp = stRef.current.hp;
      float(m.x, m.y - 100, "VIDA CHEIA", "#5ef08a", true);
    } else {
      if (ex.elixirs <= 0) return;
      ex.elixirs--;
      m.buffs.push({ until: now + 60000, atk: 0.3, crit: 10, icon: "⚗️", name: "Elixir de Fúria" });
      float(m.x, m.y - 110, "ELIXIR: +30% ATAQUE", "#fbbf24", true);
    }
    m.potCd = now + 1000;
    addFx({ kind: "heal", x: m.x, y: m.y, color: k === "elixir" ? "#fbbf24" : "#5ef08a", dur: 700 });
    sfx("heal");
    store.emit();
  };
  const cast = (i: number) => {
    const m = me.current;
    const now = performance.now();
    const sk = kit[i];
    if (!sk || m.dead || now < m.cds[i]) return false;
    const e = eff();
    const dmgOf0 = (mult: number) => e.atk * mult * rnd(0.92, 1.08);
    const b = bossRef.current;
    const nearBoss = !!b?.alive && inCircle(m, EXPLORE_BOSS_AREA, 40);
    // alvo para golpes únicos
    let tgt: Mon | "boss" | null = null;
    if (sk.kind === "strike" || sk.kind === "drain") {
      if (m.target === "gmboss" && gmBossRef.current?.alive && inCircle(m, GM_AREA, 80)) { m.cds[i] = now + sk.cd * 1000; m.act = now; m.castAt = now; float(m.x, m.y - 128, sk.name, sk.color, true); addFx({ kind: sk.fx, x: m.x, y: m.y - 40, x2: GM_AREA.x, y2: GM_AREA.y - 60, color: sk.color, dur: 450 }); hitGm(dmgOf0(sk.mult ?? 2), e.crit); return true; }
      if (m.target === "boss" && nearBoss) tgt = "boss";
      else {
        const mo = typeof m.target === "number" ? mons.current.find((x) => x.id === m.target && !x.dead) : null;
        tgt = mo && dist(mo, m) < range + 120 ? mo : nearest(m, range + 120);
        if (!tgt && nearBoss) tgt = "boss";
      }
      if (!tgt) return false;
    }
    m.cds[i] = now + sk.cd * 1000;
    m.act = now; m.castAt = now; m.castName = sk.name;
    float(m.x, m.y - 128, sk.name, sk.color, true);
    const dmgOf = (mult: number) => e.atk * mult * rnd(0.92, 1.08);
    const sendFx = (f: Omit<Fx, "id" | "at">) => { addFx(f); void chan.current?.send({ type: "broadcast", event: "fx", payload: f }); };
    switch (sk.kind) {
      case "strike":
      case "drain": {
        const tx = tgt === "boss" ? EXPLORE_BOSS_AREA.x : (tgt as Mon).x, ty = tgt === "boss" ? EXPLORE_BOSS_AREA.y - 60 : (tgt as Mon).y - 20;
        m.face = tx >= m.x ? 1 : -1;
        { const dd = dir8(tx - m.x, ty - m.y); m.dir = dd.d; if (dd.f) m.face = dd.f; }
        sendFx({ kind: sk.fx, x: m.x, y: m.y - 40, x2: tx, y2: ty, color: sk.color, dur: 450 });
        const d = dmgOf(sk.mult ?? 2);
        if (tgt === "boss") hitBoss(d, e.crit); else hitMon(tgt as Mon, d, e.crit, true, sk);
        if (sk.kind === "drain") { const h = stRef.current.hp * (sk.heal ?? 0.15); m.hp = Math.min(stRef.current.hp, m.hp + h); float(m.x, m.y - 100, `+${fmt(Math.round(h))}`, "#5ef08a"); }
        sfx(ranged ? "magic" : "crit");
        break;
      }
      case "aoe":
      case "summon": {
        const c = sk.kind === "summon" || !ranged ? { x: m.x, y: m.y } : (() => { const t = nearest(m, 320); return t ? { x: t.x, y: t.y } : { x: m.x + m.face * 120, y: m.y }; })();
        sendFx({ kind: sk.fx, x: c.x, y: c.y, r: sk.radius ?? 180, x2: m.x, y2: m.y, color: sk.color, dur: sk.fx === "cow" ? 900 : 700 });
        for (const mo of mons.current) if (!mo.dead && dist(mo, c) < (sk.radius ?? 180)) hitMon(mo, dmgOf(sk.mult ?? 2), e.crit, true, sk);
        if (nearBoss && dist(c, EXPLORE_BOSS_AREA) < (sk.radius ?? 180) + 160) hitBoss(dmgOf(sk.mult ?? 2), e.crit);
        if (gmBossRef.current?.alive && dist(c, GM_AREA) < (sk.radius ?? 180) + 140) hitGm(dmgOf(sk.mult ?? 2), e.crit);
        sfx(sk.fx === "cow" ? "moo" : sk.fx === "meteor" ? "meteor" : "magic");
        break;
      }
      case "heal": {
        const h = stRef.current.hp * (sk.heal ?? 0.25);
        m.hp = Math.min(stRef.current.hp, m.hp + h);
        float(m.x, m.y - 100, `+${fmt(Math.round(h))}`, "#5ef08a", true);
        sendFx({ kind: "heal", x: m.x, y: m.y, r: 320, color: sk.color, dur: 900 });
        if (sk.radius) {
          for (const mo of mons.current) if (!mo.dead && dist(mo, m) < sk.radius) { if (sk.mult) hitMon(mo, dmgOf(sk.mult), e.crit, true, sk); else if (sk.stun) mo.stun = now + sk.stun * 1000; }
        }
        // cura a equipe por perto (estilo taoista)
        const mates = [...others.current.values()].filter((o) => myTeamRef.current && o.team === myTeamRef.current && !o.dead && dist(o, m) < 320).map((o) => o.id);
        if (mates.length) {
          void chan.current?.send({ type: "broadcast", event: "heal", payload: { to: mates, pct: sk.heal ?? 0.25, from: nameRef.current } });
          float(m.x, m.y - 145, `curou ${mates.length} da equipe`, "#86efac");
        }
        sfx("heal");
        break;
      }
      case "buff": {
        if (sk.selfCost) damageMe(stRef.current.hp * sk.selfCost);
        const bf = sk.buff!;
        m.buffs = m.buffs.filter((x) => x.name !== sk.name && x.until > now);
        m.buffs.push({ until: now + bf.dur * 1000, atk: bf.atk, aspd: bf.aspd, crit: bf.crit, def: bf.def, regen: bf.regen, icon: sk.icon, name: sk.name });
        sendFx({ kind: "buff", x: m.x, y: m.y, color: sk.color, dur: 900 });
        sfx("buff");
        break;
      }
      case "shield": {
        m.shield = Math.max(m.shield, stRef.current.hp * (sk.shield ?? 0.3));
        m.buffs.push({ until: now + 12000, icon: sk.icon, name: sk.name });
        sendFx({ kind: "shield", x: m.x, y: m.y, color: sk.color, dur: 900 });
        sfx("shield");
        break;
      }
    }
    return true;
  };
  const actRef = useRef({ cast, potion });
  actRef.current = { cast, potion };

  // ---- teclado ----
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if ((e.target as HTMLElement)?.tagName === "INPUT") return;
      if (["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(k)) {
        keys.current.add(k);
        me.current.tx = null; me.current.target = null;
        e.preventDefault();
      }
      const idx = ["1", "2", "3", "4"].indexOf(k);
      if (idx >= 0) actRef.current.cast(idx);
      if (k === "q") actRef.current.cast(0);
      if (k === "e" || k === "5") actRef.current.potion("pot");
      if (k === "6") actRef.current.potion("big");
      if (k === "7") actRef.current.potion("elixir");
    };
    const up = (e: KeyboardEvent) => keys.current.delete(e.key.toLowerCase());
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => { window.removeEventListener("keydown", down); window.removeEventListener("keyup", up); };
  }, []);

  const nearest = (p: { x: number; y: number }, max: number, spot?: number | null) => {
    let best: Mon | null = null, bd = max;
    for (const mo of mons.current) {
      if (mo.dead) continue;
      if (spot != null && mo.spot !== spot) continue;
      const d = dist(mo, p);
      if (d < bd) { bd = d; best = mo; }
    }
    return best;
  };
  const teamInArena = () => {
    if (!myTeamRef.current) return 0;
    let n = 0;
    for (const o of others.current.values()) if (o.team === myTeamRef.current && !o.dead && inCircle(o, EXPLORE_BOSS_AREA, 40)) n++;
    return Math.min(4, n);
  };
  const hitBoss = (dmg: number, crit: number) => {
    const c = Math.random() * 100 < crit;
    const mult = 1 + teamInArena() * 0.15;
    const d = dmg * mult * (c ? 2 : 1);
    pendingBoss.current += d;
    const b = bossRef.current;
    if (b) b.hp = Math.max(0, b.hp - d);
    bossAi.current.anim = bossAi.current.anim === "idle" ? "hit" : bossAi.current.anim;
    bossAi.current.animUntil = Math.max(bossAi.current.animUntil, performance.now() + 90);
    float(EXPLORE_BOSS_AREA.x + rnd(-70, 70), EXPLORE_BOSS_AREA.y - 150 + rnd(-30, 10), c ? `${fmt(Math.round(d))}!` : fmt(Math.round(d)), c ? "#ff8a3d" : mult > 1 ? "#7cf3ff" : "#ffd34d", c);
  };
  const hitGm = (dmg: number, crit: number) => {
    const c = Math.random() * 100 < crit;
    const d = dmg * (1 + teamInArena() * 0.15) * (c ? 2 : 1);
    pendingGm.current += d;
    const g = gmBossRef.current;
    if (g) g.hp = Math.max(0, g.hp - d);
    gmAi.current.anim = "hit"; gmAi.current.until = performance.now() + 90;
    float(GM_AREA.x + rnd(-60, 60), GM_AREA.y - 150 + rnd(-30, 10), c ? `${fmt(Math.round(d))}!` : fmt(Math.round(d)), c ? "#ff8a3d" : "#fde047", c);
  };
  const hitMon = (mo: Mon, dmg: number, crit: number, skillHit = false, sk?: XSkill) => {
    const now = performance.now();
    const c = Math.random() * 100 < crit;
    const cursed = mo.curse > now ? 1.25 : 1;
    const d = Math.round(dmg * (c ? 2 : 1) * cursed);
    mo.hp -= d;
    mo.aggro = true;
    mo.hitAt = now;
    if (sk?.stun) mo.stun = now + sk.stun * 1000;
    if (sk?.curse) mo.curse = now + sk.curse * 1000;
    float(mo.x + rnd(-12, 12), mo.y - 60, c ? `${fmt(d)}!` : fmt(d), c ? "#ff8a3d" : skillHit ? "#e9d5ff" : "#fff", c || skillHit);
    if (mo.hp <= 0) killMon(mo);
  };
  const killMon = (mo: Mon) => {
    if (mo.leader) {
      mo.dead = Infinity;
      mons.current = mons.current.filter((x) => x.id !== mo.id);
      leaderAt.current[mo.spot] = performance.now() + LEADER_RESPAWN;
      const r = store.exploreLeaderKill(mo.spot, mo.lvl, mapId);
      float(mo.x, mo.y - 110, "📦 CAIXA DO LÍDER!", "#f3d98c", true);
      float(mo.x, mo.y - 86, `+${fmt(r.xp)} XP · +${fmt(r.gold)} ouro`, "#a78bfa");
      addFx({ kind: "loot", x: mo.x, y: mo.y, r: 120, color: "#f3d98c", dur: 1400 });
      if (r.up) { float(me.current.x, me.current.y - 130, "SUBIU DE NÍVEL!", "#ffd34d", true); sfx("level"); }
      if (r.mount) { sfx("legend"); toast.success(r.mount.isNew ? `🐎 MONTARIA NOVA: ${r.mount.m.name}!` : `Montaria repetida (${r.mount.m.name}) virou ouro`); }
      sfx("bossDie");
      toast.success(`Líder de ${XS()[mo.spot].name} derrotado! Ganhou uma Caixa do Líder 📦 (pode vir item ⚖️ negociável)`);
      if (me.current.target === mo.id) me.current.target = null;
      return;
    }
    mo.dead = performance.now() + rnd(1200, 2200);
    const sp = XS()[mo.spot];
    const teamNear = myTeamRef.current ? [...others.current.values()].filter((o) => o.team === myTeamRef.current && dist(o, me.current) < 500).length : 0;
    const r = store.exploreKill(sp, mo.lvl, mo.elite);
    if (teamNear) store.gainXp(Math.round(r.xp * 0.1 * teamNear));
    const inv = invasionNow();
    if (inv.active && inv.spot === mo.spot) { store.gainXp(r.xp); mo.dead = performance.now() + 400; }
    if (altarUntil.current[mo.spot] > performance.now()) { store.gainXp(Math.round(r.xp * 0.25)); store.addGold(Math.round(r.gold * 0.25)); }
    float(mo.x, mo.y - 82, `+${fmt(r.xp)} XP`, "#a78bfa");
    addFx({ kind: "poof", x: mo.x, y: mo.y - 20, color: mo.c1, dur: 500 });
    if (r.up) { float(me.current.x, me.current.y - 130, "SUBIU DE NÍVEL!", "#ffd34d", true); sfx("level"); }
    if (r.item) {
      const it = r.item;
      float(mo.x, mo.y - 104, `✦ ${it.name}`, RARITIES[it.r].color, true);
      addFx({ kind: "loot", x: mo.x, y: mo.y, color: RARITIES[it.r].color, dur: 1200 });
      setLoot((l) => [it, ...l].slice(0, 6));
      if (it.ex) { sfx(it.r >= 6 ? "legend" : "item"); toast.success(`Item exclusivo: ${it.name} (${RARITIES[it.r].name})`); }
      else sfx("coin");
    } else sfx("coin");
    if (me.current.target === mo.id) me.current.target = null;
  };

  // ---- laço do jogo ----
  useEffect(() => {
    let raf = 0, last = performance.now(), lastSend = 0, lastPos = "", lastAuto = 0;
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const m = me.current;
      const stt = stRef.current;
      const e = eff();
      m.hp = Math.min(m.hp, stt.hp);
      m.buffs = m.buffs.filter((x) => x.until > now);
      const b = bossRef.current;
      const inArena = inCircle(m, EXPLORE_BOSS_AREA);
      if (m.dead) {
        if (now >= m.dead) { m.dead = 0; m.hp = stt.hp; m.shield = 0; m.x = EXPLORE_CAMP.x; m.y = EXPLORE_CAMP.y; m.tx = null; m.target = null; }
      } else {
        // coleta
        if (pendingGather.current != null && m.tx == null) { const pi = pendingGather.current; pendingGather.current = null; if (dist(nodes.current[pi], m) <= 70) gatherRef.current = { node: pi, start: now, end: now + 2200 }; }
        if (gatherRef.current) {
          const g = gatherRef.current;
          if (keys.current.size || m.tx != null || now - m.hurtAt < 200) { gatherRef.current = null; }
          else if (now >= g.end) {
            const n = nodes.current[g.node];
            const amt = 1 + Math.floor(Math.random() * 3) + (altarUntil.current[n.spot] > now ? 1 : 0);
            store.gather(n.kind, amt);
            n.readyAt = now + 40000;
            float(n.x, n.y - 50, `+${amt} ${MATS[n.kind].icon} ${MATS[n.kind].name}`, MATS[n.kind].color, true);
            addFx({ kind: "loot", x: n.x, y: n.y, r: 50, color: MATS[n.kind].color, dur: 700 });
            sfx("item");
            gatherRef.current = null;
          }
        }
        // invasão (mesmo spot para todos)
        const inv = invasionNow();
        const invKey = inv.active ? Math.floor(Date.now() / INV_PERIOD) : -1;
        if (invKey !== lastInv.current) {
          lastInv.current = invKey;
          if (inv.active) { toast(`⚔️ INVASÃO em ${XS()[inv.spot].name}! XP ×2 e monstros sem parar por 1min30`, { duration: 8000 }); sfx("roar"); }
        }
        let vx = 0, vy = 0;
        const k = keys.current;
        if (k.has("w") || k.has("arrowup")) vy -= 1;
        if (k.has("s") || k.has("arrowdown")) vy += 1;
        if (k.has("a") || k.has("arrowleft")) vx -= 1;
        if (k.has("d") || k.has("arrowright")) vx += 1;
        if (!vx && !vy && m.target == null && m.tx == null && autoRef.current && !gatherRef.current) {
          if (inArena && b?.alive) m.target = "boss";
          else if (gmBossRef.current?.alive && inCircle(m, GM_AREA)) m.target = "gmboss";
          else {
            const pinned = pinRef.current;
            const n = nearest(m, pinned != null ? 900 : 520, pinned);
            if (n) m.target = n.id;
            else if (pinned != null && !inCircle(m, XS()[pinned], -40)) { m.tx = XS()[pinned].x; m.ty = XS()[pinned].y; }
          }
        }
        let tgt: { x: number; y: number } | null = null;
        if (m.target === "boss") {
          if (b?.alive && inCircle(m, EXPLORE_BOSS_AREA, 60)) tgt = { x: EXPLORE_BOSS_AREA.x, y: EXPLORE_BOSS_AREA.y };
          else m.target = null;
        } else if (m.target === "gmboss") {
          if (gmBossRef.current?.alive && inCircle(m, GM_AREA, 80)) tgt = { x: GM_AREA.x, y: GM_AREA.y };
          else m.target = null;
        } else if (typeof m.target === "string" && m.target.startsWith("p:")) {
          const o = others.current.get(m.target.slice(2));
          if (o && !o.dead && canHit(modeRef.current, o.mode ?? "paz") && !(o.team && o.team === myTeamRef.current) && !inCircle(o, EXPLORE_CAMP) && !inCircle(m, EXPLORE_CAMP, -10)) tgt = { x: o.rx, y: o.ry };
          else m.target = null;
        } else if (m.target != null) {
          const mo = mons.current.find((x) => x.id === m.target);
          if (mo && !mo.dead) tgt = mo; else m.target = null;
        }
        const reach = m.target === "boss" || m.target === "gmboss" ? range + 70 : range;
        if (!vx && !vy) {
          if (tgt && dist(tgt, m) > reach) { vx = tgt.x - m.x; vy = tgt.y - m.y; }
          else if (!tgt && m.tx != null && m.ty != null) {
            vx = m.tx - m.x; vy = m.ty - m.y;
            if (Math.hypot(vx, vy) < 6) { m.tx = null; vx = vy = 0; }
          }
          // nas Terras Selvagens anda pelo caminho (contorna água e pedras)
          if ((vx || vy) && ISLAND()) {
            const dx2 = m.x + vx, dy2 = m.y + vy;
            let P = pathRef.current;
            if (!P || Math.hypot(P.tx - dx2, P.ty - dy2) > 40 || (tgt && now - P.at > 700)) {
              P = pathRef.current = { tx: dx2, ty: dy2, at: now, pts: selvaPath(m.x, m.y, dx2, dy2) };
            }
            while (P.pts.length > 1 && Math.hypot(P.pts[0].x - m.x, P.pts[0].y - m.y) < 16) P.pts.shift();
            const aim = P.pts[0];
            if (aim) {
              if (P.pts.length === 1 && Math.hypot(aim.x - dx2, aim.y - dy2) > 20 && Math.hypot(aim.x - m.x, aim.y - m.y) < 8) { m.tx = null; vx = vy = 0; }
              else { vx = aim.x - m.x; vy = aim.y - m.y; }
            }
          }
        }
        const len = Math.hypot(vx, vy);
        const mt = mountRef.current;
        m.riding = !!mt && !(tgt && dist(tgt, m) <= reach + 60);
        const spd = SPEED * (m.riding && mt ? 1 + mt.speed / 100 : 1) * (gmRef.current.on ? 1.5 : 1);
        if (len > 0.01) {
          const nx = m.x + (vx / len) * spd * dt;
          // fronteira do mundo aberto: anda direto para a região vizinha (se tiver nível)
          const to = mapId > CHAIN_MAPS ? 0 : nx > WORLD.w - 24 && mapId < CHAIN_MAPS ? mapId + 1 : nx < 24 && mapId > 1 ? mapId - 1 : 0;
          if (to && !m.dead && !crossing.current) {
            const M2 = mapById(to);
            if (store.s.lvl >= M2.minLvl || isDev) {
              crossing.current = true;
              onCross?.(to, to > mapId ? 70 : WORLD.w - 70, m.y, m.hp);
            } else if (now - gateMsg.current > 2500) {
              gateMsg.current = now;
              toast.error(`🔒 ${M2.icon} ${M2.name} libera no nível ${M2.minLvl} (você está no ${store.s.lvl}).`);
              m.tx = null;
            }
          }
          const px2 = Math.max(30, Math.min(WORLD.w - 30, nx));
          const py2 = Math.max(60, Math.min(WORLD.h - 20, m.y + (vy / len) * spd * dt));
          // água e pedras: desliza pela borda em vez de atravessar
          const ox = m.x, oy = m.y;
          if (walkable(px2, py2) || !walkable(m.x, m.y)) { m.x = px2; m.y = py2; }
          else if (walkable(px2, m.y)) m.x = px2;
          else if (walkable(m.x, py2)) m.y = py2;
          else if (!tgt) m.tx = null;
          if (Math.hypot(m.x - ox, m.y - oy) > 0.05) m.mvAt = now;
          // vira para onde anda (8 direções), com a direção suavizada para não piscar no caminho em zigue-zague
          const kk = Math.min(1, dt * 12);
          m.svx += (vx / len - m.svx) * kk; m.svy += (vy / len - m.svy) * kk;
          const dd = dir8(m.svx, m.svy); m.dir = dd.d; if (dd.f) m.face = dd.f;
        }
        // habilidades automáticas (como o auto do MIR4)
        if (autoSkillRef.current && now - lastAuto > 350) {
          lastAuto = now;
          const hpPct = m.hp / stt.hp;
          const inFight = !!tgt && dist(tgt, m) <= reach + 40;
          for (let i = 0; i < kit.length; i++) {
            const sk = kit[i];
            if (now < m.cds[i]) continue;
            if (sk.kind === "heal" && hpPct < 0.55) { if (actRef.current.cast(i)) break; }
            else if (sk.kind === "shield" && inFight && hpPct < 0.8) { if (actRef.current.cast(i)) break; }
            else if (sk.kind === "buff" && inFight && (!sk.selfCost || hpPct > 0.5)) { if (actRef.current.cast(i)) break; }
            else if ((sk.kind === "strike" || sk.kind === "drain" || sk.kind === "aoe" || sk.kind === "summon") && inFight) { if (actRef.current.cast(i)) break; }
          }
        }
        // ataque básico
        m.cd -= dt;
        if (tgt && dist(tgt, m) <= reach + 4 && m.cd <= 0) {
          m.cd = 1 / e.aspd;
          m.act = now;
          m.face = tgt.x >= m.x ? 1 : -1;
          { const dd = dir8(tgt.x - m.x, tgt.y - m.y); m.dir = dd.d; if (dd.f) m.face = dd.f; const l2 = Math.hypot(tgt.x - m.x, tgt.y - m.y) || 1; m.svx = (tgt.x - m.x) / l2; m.svy = (tgt.y - m.y) / l2; }
          const dmg = e.atk * rnd(0.9, 1.1);
          if (m.target === "boss") { hitBoss(dmg, e.crit); sfx(ranged ? "arrow" : "hit"); }
          else if (m.target === "gmboss") { hitGm(dmg, e.crit); sfx(ranged ? "arrow" : "hit"); }
          else if (typeof m.target === "string" && m.target.startsWith("p:")) {
            const id = m.target.slice(2);
            const c = Math.random() * 100 < e.crit;
            const d = Math.round(dmg * (c ? 2 : 1));
            void chan.current?.send({ type: "broadcast", event: "pvp", payload: { to: id, from: uid, fromName: nameRef.current, dmg: d, mode: modeRef.current } });
            const o = others.current.get(id);
            if (o) float(o.rx, o.ry - 70, c ? `${fmt(d / 2)}!` : fmt(d / 2), "#fca5a5");
            sfx(ranged ? "arrow" : "hit");
          } else {
            const mo = mons.current.find((x) => x.id === m.target);
            if (mo) { hitMon(mo, dmg, e.crit); sfx(ranged ? "arrow" : "swing"); }
          }
          if (ranged) addFx({ kind: "shot", x: m.x, y: m.y - 40, x2: tgt.x, y2: tgt.y - 30, color: HEROES[hero].color, dur: 220 });
        }
        // chefe: ataques com aviso no chão
        if (b?.alive && inArena) {
          const ai = bossAi.current;
          const rage = b.hp / b.max_hp < 0.3;
          const sp2 = rage ? 1.5 : 1;
          ai.claw -= dt * sp2; ai.slam -= dt * sp2; ai.breath -= dt * sp2; ai.rain -= dt * sp2;
          const base = stt.hp;
          if (ai.claw <= 0) {
            ai.claw = 2.4;
            ai.anim = "atk"; ai.animUntil = now + 450;
            const d = damageMe((base * 0.08 + b.lvl * 40) * BOSS_POW);
            float(m.x, m.y - 96, `-${fmt(Math.round(d))}`, "#ff4a5a");
            addFx({ kind: "claw", x: m.x, y: m.y - 30, color: "#ff3b3b", dur: 350 });
          }
          if (ai.slam <= 0) {
            ai.slam = 9;
            ai.anim = "cast"; ai.animUntil = now + 1400;
            tele.current.push({ id: ++fid.current, kind: "circle", x: m.x, y: m.y, r: 110, start: now, at: now + 1500, dmg: 0.42, name: "Esmagar" });
          }
          if (ai.breath <= 0) {
            ai.breath = 13;
            ai.anim = "cast"; ai.animUntil = now + 1600;
            const ang = Math.atan2(m.y - EXPLORE_BOSS_AREA.y, m.x - EXPLORE_BOSS_AREA.x);
            tele.current.push({ id: ++fid.current, kind: "line", x: EXPLORE_BOSS_AREA.x, y: EXPLORE_BOSS_AREA.y, x2: EXPLORE_BOSS_AREA.x + Math.cos(ang) * 420, y2: EXPLORE_BOSS_AREA.y + Math.sin(ang) * 420, r: 70, start: now, at: now + 1700, dmg: 0.38, name: "Sopro do Abismo" });
          }
          if (ai.rain <= 0) {
            ai.rain = 17;
            ai.anim = "cast"; ai.animUntil = now + 1800;
            for (let i = 0; i < 5; i++) {
              const a = Math.random() * Math.PI * 2, d = Math.random() * (EXPLORE_BOSS_AREA.r - 40);
              const p = i === 0 ? { x: m.x, y: m.y } : { x: EXPLORE_BOSS_AREA.x + Math.cos(a) * d, y: EXPLORE_BOSS_AREA.y + Math.sin(a) * d };
              tele.current.push({ id: ++fid.current, kind: "circle", x: p.x, y: p.y, r: 85, start: now, at: now + 1900 + i * 150, dmg: 0.3, name: "Chuva Infernal" });
            }
          }
        }
        // chefe do GM ataca quem está na arena dele
        const gmb = gmBossRef.current;
        if (gmb?.alive && inCircle(m, GM_AREA)) {
          const ga = gmAi.current;
          ga.claw -= dt;
          if (ga.claw <= 0) {
            ga.claw = 2.2; ga.anim = "atk"; ga.until = now + 450;
            const d = damageMe(stt.hp * 0.1 * BOSS_POW * 1.3);
            float(m.x, m.y - 96, `-${fmt(Math.round(d))}`, "#ff4a5a");
            addFx({ kind: "claw", x: m.x, y: m.y - 30, color: "#fde047", dur: 350 });
          }
        }
        if (gmAi.current.until < now) gmAi.current.anim = "idle";
        // coleta dos baús do chão
        if (pendingLoot.current) {
          const lc = store.s.explore.loot.find((x) => x.id === pendingLoot.current);
          if (!lc) pendingLoot.current = null;
          else if (dist(lc, m) < 60) { pendingLoot.current = null; openLootAt(lc.id); }
        }
        // avisos que explodem
        tele.current = tele.current.filter((t) => {
          if (now < t.at) return true;
          let hit = false;
          if (t.kind === "circle") hit = dist(t, m) < t.r;
          else {
            const ax = t.x, ay = t.y, bx = t.x2!, by = t.y2!;
            const u = Math.max(0, Math.min(1, ((m.x - ax) * (bx - ax) + (m.y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2)));
            hit = Math.hypot(m.x - (ax + u * (bx - ax)), m.y - (ay + u * (by - ay))) < t.r;
          }
          addFx({ kind: t.kind === "line" ? "breath" : "boom", x: t.x, y: t.y, x2: t.x2, y2: t.y2, r: t.r, color: "#ff3b3b", dur: 500 });
          if (hit && !m.dead) {
            const d = damageMe(stt.hp * t.dmg * BOSS_POW);
            float(m.x, m.y - 115, `${t.name} -${fmt(Math.round(d))}`, "#ff2a2a", true);
          }
          sfx(t.kind === "line" ? "roar" : "meteor");
          return false;
        });
        // regeneração
        const safe = inCircle(m, EXPLORE_CAMP);
        if (safe) m.hp = Math.min(stt.hp, m.hp + stt.hp * 0.25 * dt);
        else if (now - m.hurtAt > 4000) m.hp = Math.min(stt.hp, m.hp + stt.hp * 0.03 * dt);
        if (e.regen) m.hp = Math.min(stt.hp, m.hp + stt.hp * e.regen * dt);
        if (store.s.autoPot && !safe && m.hp < stt.hp * 0.3) actRef.current.potion(m.hp < stt.hp * 0.15 && store.s.explore.bigPots > 0 ? "big" : "pot");
        if (gmRef.current.god) m.hp = stt.hp;
        if (m.hp <= 0) {
          const pd2 = petDefRef.current;
          if (pd2?.special === "revive" && now - petRef.current.revived > 300000) {
            petRef.current.revived = now;
            m.hp = stt.hp * 0.4;
            addFx({ kind: "heal", x: m.x, y: m.y, r: 120, color: "#fde047", dur: 1000 });
            float(m.x, m.y - 130, `🐱 ${pd2.name} te ressuscitou!`, "#fde047", true);
            sfx("heal");
          } else {
            m.hp = 0; m.dead = now + 6000; m.target = null; m.shield = 0; m.buffs = [];
            store.addDeath();
            sfx("defeat");
            toast.error("Você caiu! Voltando ao acampamento…");
          }
        }
      }
      // pet: segue o herói e ajuda na luta
      const pd = petDefRef.current;
      if (pd) {
        const pr = petRef.current;
        const fx0 = m.x - m.face * 46, fy0 = m.y + 8;
        const dp = Math.hypot(fx0 - pr.x, fy0 - pr.y);
        if (dp > 4) { const k2 = Math.min(1, (dt * 260) / dp); pr.x += (fx0 - pr.x) * k2; pr.y += (fy0 - pr.y) * k2; }
        if (dp > 600) { pr.x = fx0; pr.y = fy0; }
        if (!m.dead) {
          const pw = 0.25 + petStarsRef.current * 0.08 + pd.r * 0.06;
          pr.cd -= dt; pr.sp -= dt;
          const tId = m.target;
          const tMon = typeof tId === "number" ? mons.current.find((x) => x.id === tId && !x.dead) : null;
          const onBoss = tId === "boss" && bossRef.current?.alive;
          if (pr.cd <= 0 && (tMon || onBoss)) {
            pr.cd = 1.4; pr.act = now;
            const d = e.atk * pw * rnd(0.9, 1.1);
            if (tMon) { addFx({ kind: "shot", x: pr.x, y: pr.y - 20, x2: tMon.x, y2: tMon.y - 20, color: "#fde68a", dur: 200 }); hitMon(tMon, d, 5); }
            else { addFx({ kind: "shot", x: pr.x, y: pr.y - 20, x2: EXPLORE_BOSS_AREA.x, y2: EXPLORE_BOSS_AREA.y - 60, color: "#fde68a", dur: 200 }); hitBoss(d, 5); }
          }
          if (pr.sp <= 0) {
            if (pd.special === "fire" && (tMon || onBoss)) {
              pr.sp = 8; pr.act = now;
              const c = tMon ? { x: tMon.x, y: tMon.y } : { x: EXPLORE_BOSS_AREA.x, y: EXPLORE_BOSS_AREA.y };
              addFx({ kind: "meteor", x: c.x, y: c.y, r: 110, color: "#f97316", dur: 600 });
              for (const mo of mons.current) if (!mo.dead && dist(mo, c) < 110) hitMon(mo, e.atk * pw * 3, 10, true);
              if (onBoss) hitBoss(e.atk * pw * 3, 10);
              float(pr.x, pr.y - 50, "🔥 Sopro de Fogo", "#fb923c");
            } else if (pd.special === "heal" && m.hp < stt.hp * 0.85) {
              pr.sp = 10; pr.act = now;
              m.hp = Math.min(stt.hp, m.hp + stt.hp * 0.1);
              addFx({ kind: "heal", x: m.x, y: m.y, color: "#f0abfc", dur: 700 });
              float(pr.x, pr.y - 50, "✨ +10% vida", "#f0abfc");
            } else if (!pd.special || pd.special === "revive") pr.sp = 5;
          }
        }
      }
      if (bossAi.current.animUntil < now) bossAi.current.anim = "idle";
      // líderes dos spots (mini chefes)
      for (let i = 0; i < XS().length; i++) {
        if (now < leaderAt.current[i] || mons.current.some((x) => x.leader && x.spot === i)) continue;
        leaderAt.current[i] = Infinity;
        const sp = XS()[i];
        const base = makeMon(900000 + i * 1000 + Math.floor(Math.random() * 999), i, sp, store.s.best);
        const L: Mon = { ...base, x: sp.x, y: sp.y, leader: true, elite: false, hp: base.max * (base.elite ? 4 : 12), max: base.max * (base.elite ? 4 : 12), atk: base.atk * 2.2 };
        mons.current.push(L);
        if (inCircle(m, sp, 400)) { toast(`👑 Um Líder apareceu em ${sp.name}!`); sfx("roar"); }
      }
      // monstros
      for (const mo of mons.current) {
        if (mo.dead) {
          if (now >= mo.dead) Object.assign(mo, makeMon(mo.id, mo.spot, XS()[mo.spot], store.s.best));
          continue;
        }
        if (mo.stun > now) continue;
        const sp = XS()[mo.spot];
        const dme = dist(mo, m);
        if (!m.dead && dme < 210) mo.aggro = true;
        if (m.dead || !inCircle(m, sp, 120)) mo.aggro = false;
        if (mo.aggro && !m.dead) {
          if (dme > 46) {
            const sp2 = 95 * dt;
            const mx2 = mo.x + ((m.x - mo.x) / dme) * sp2, my2 = mo.y + ((m.y - mo.y) / dme) * sp2;
            if (walkable(mx2, my2)) { mo.x = mx2; mo.y = my2; } else if (walkable(mx2, mo.y)) mo.x = mx2; else if (walkable(mo.x, my2)) mo.y = my2;
            mo.face = m.x >= mo.x ? 1 : -1;
          } else {
            mo.cd -= dt;
            if (mo.cd <= 0) {
              mo.cd = 1.5;
              mo.hitAt = 0; mo.atkAt = now;
              const d = damageMe(Math.max(1, mo.atk * (60 / (60 + e.def)) * rnd(0.85, 1.15)));
              float(m.x + rnd(-12, 12), m.y - 90, `-${fmt(Math.round(d))}`, "#ff6b6b");
            }
          }
        }
      }
      for (const o of others.current.values()) {
        o.rx += (o.x - o.rx) * Math.min(1, dt * 8);
        o.ry += (o.y - o.ry) * Math.min(1, dt * 8);
        if (now - o.at > 8000) others.current.delete(o.id);
      }
      floats.current = floats.current.filter((f) => now - f.at < 1300);
      fx.current = fx.current.filter((f) => now - f.at < f.dur);
      if (now - lastSend > 180) {
        const key = `${Math.round(m.x)},${Math.round(m.y)},${Math.round(m.hp)},${m.dead ? 1 : 0},${m.act}`;
        if (key !== lastPos || now - lastSend > 2500) {
          lastPos = key;
          lastSend = now;
          void chan.current?.send({
            type: "broadcast", event: "pos",
            payload: { id: uid, name: nameRef.current, hero, x: Math.round(m.x), y: Math.round(m.y), hp: Math.round(m.hp), mhp: Math.round(stt.hp), dead: !!m.dead, team: myTeamRef.current, act: m.act, face: m.face, mode: modeRef.current, pet: petDefRef.current?.species ?? null, mount: m.riding ? mountRef.current?.id ?? null : null, gm: gmRef.current.on },
          });
        }
      }
      setFrame((f) => (f + 1) % 1e6);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const cam = {
    x: Math.max(0, Math.min(WORLD.w - vpSize.w, me.current.x - vpSize.w / 2)),
    y: Math.max(0, Math.min(WORLD.h - vpSize.h, me.current.y - vpSize.h / 2)),
  };
  // projeção da câmera 3D: ponto do chão → tela (e o inverso para o clique)
  const proj = (x: number, y: number) => {
    const mm = me.current, dx = x - mm.x, dy = y - mm.y;
    const sc = CAM_D / Math.max(60, CAM_D - dy * TILT_SIN);
    return { sx: vpSize.w / 2 + dx * sc, sy: vpSize.h * CAM_Y + dy * TILT_COS * sc, s: sc };
  };
  const onMapClick = (e: React.PointerEvent) => {
    unlockAudio();
    const r = vp.current!.getBoundingClientRect();
    const m = me.current;
    const cx = e.clientX - r.left, cy = e.clientY - r.top;
    let wx: number, wy: number;
    if (tilt3d) {
      const u = cy - vpSize.h * CAM_Y;
      const den = CAM_D * TILT_COS + u * TILT_SIN;
      if (den < 40) return; // clicou no céu
      const dy = (u * CAM_D) / den;
      const sc = CAM_D / (CAM_D - dy * TILT_SIN);
      wx = m.x + (cx - vpSize.w / 2) / sc; wy = m.y + dy;
    } else { wx = cx + cam.x; wy = cy + cam.y; }
    // acerta objetos em pé: no 3D compara na tela, no 2D no chão
    const near = (ox: number, oy: number, h: number, rad: number) => {
      if (!tilt3d) return dist({ x: wx, y: wy }, { x: ox, y: oy - h }) < rad;
      const p = proj(ox, oy);
      return Math.hypot(cx - p.sx, cy - (p.sy - h * p.s)) < rad * p.s;
    };
    if (near(MERCHANT.x, MERCHANT.y, 40, 50)) { setShop(true); return; }
    if (near(ALCHEMIST.x, ALCHEMIST.y, 40, 45)) { setShopTab("alchemy"); setShop(true); return; }
    const lc = store.s.explore.loot.find((x) => x.map === mapId && near(x.x, x.y, 14, 36));
    if (lc) { if (dist(lc, m) < 60) openLootAt(lc.id); else { m.target = null; m.tx = lc.x; m.ty = lc.y + 10; pendingLoot.current = lc.id; } return; }
    if (gmBossRef.current?.alive && near(GM_AREA.x, GM_AREA.y, 60, 110)) { m.target = "gmboss"; m.tx = null; return; }
    const ni = nodes.current.findIndex((n) => near(n.x, n.y, 10, 34));
    if (ni >= 0) { startGather(ni); return; }
    const ai = XS().findIndex((_, i) => { const ap = altarPos(i); return near(ap.x, ap.y, 30, 36); });
    if (ai >= 0) { useAltar(ai); return; }
    const pl = [...others.current.values()].find((o) => near(o.rx, o.ry, 40, 40));
    if (pl) { setInspect(pl.id); return; }
    if (near(m.x, m.y, 40, 34)) { setCharTab("gear"); return; }
    const mo = mons.current.find((x) => !x.dead && near(x.x, x.y, 20, 40));
    if (mo) { m.target = mo.id; m.tx = null; return; }
    if (bossRef.current?.alive && near(EXPLORE_BOSS_AREA.x, EXPLORE_BOSS_AREA.y, 60, 120)) { m.target = "boss"; m.tx = null; return; }
    // pode clicar além da fronteira: o herói anda até a região vizinha
    m.target = null; m.tx = Math.max(-40, Math.min(WORLD.w + 40, wx)); m.ty = Math.max(60, Math.min(WORLD.h - 20, wy));
    addFx({ kind: "move", x: wx, y: wy, color: "#f3d98c", dur: 450 });
  };
  const openLootAt = (id: string) => {
    const lc = store.s.explore.loot.find((x) => x.id === id);
    if (!lc) return;
    const r = store.openLoot(id);
    if (r === "full") return toast.error("Mochila cheia! Libere espaço para pegar o baú");
    if (!r) return;
    const T = LOOT_TIERS[lc.tier];
    addFx({ kind: "loot", x: lc.x, y: lc.y, r: 90, color: RARITIES[r.r].color, dur: 1400 });
    float(lc.x, lc.y - 70, `✦ ${r.name}${r.trade ? " ⚖️" : ""}`, RARITIES[r.r].color, true);
    sfx(r.r >= 8 ? "legend" : "chest");
    setLoot((l) => [r, ...l].slice(0, 6));
    toast.success(`${T.name}: ${r.name} (${RARITIES[r.r].name})${r.trade ? " ⚖️ negociável" : ""}`);
  };
  const goTo = (x: number, y: number) => { const m = me.current; m.target = null; m.tx = x; m.ty = y; gatherRef.current = null; };
  const startGather = (i: number) => {
    const n = nodes.current[i];
    if (n.readyAt > performance.now()) return toast(`${MATS[n.kind].icon} Ainda brotando… volta em ${Math.ceil((n.readyAt - performance.now()) / 1000)}s`);
    const m = me.current;
    m.target = null;
    if (dist(n, m) > 60) { m.tx = n.x - 30; m.ty = n.y + 10; pendingGather.current = i; return; }
    m.tx = null;
    gatherRef.current = { node: i, start: performance.now(), end: performance.now() + 2200 };
  };
  const pendingGather = useRef<number | null>(null);
  const useAltar = (i: number) => {
    const now = performance.now();
    if (altarUntil.current[i] > now) return toast(`Altar ativo: +25% XP e ouro aqui por mais ${Math.ceil((altarUntil.current[i] - now) / 60000)} min`);
    const k = SPOT_MAT[i];
    if (dist(altarPos(i), me.current) > 160) { goTo(altarPos(i).x - 40, altarPos(i).y + 50); return toast("Chegue perto do altar"); }
    if (!store.payAltar(k)) return toast.error(`Precisa de ${ALTAR_COST} ${MATS[k].name} ${MATS[k].icon} (colete no spot)`);
    altarUntil.current[i] = now + 600000;
    addFx({ kind: "buff", x: altarPos(i).x, y: altarPos(i).y, r: 120, color: MATS[k].color, dur: 1200 });
    sfx("buff");
    toast.success(`Altar de ${XS()[i].name} ativado: +25% XP e ouro aqui por 10 min!`);
  };
  const teleport = (x: number, y: number, name: string) => {
    const m = me.current;
    if (m.dead) return;
    if (performance.now() - m.hurtAt < 3000) return toast.error("Não dá para teleportar em combate");
    const c = unit(store.s.best) * 3;
    if (!store.spendGold(c)) return toast.error("Ouro insuficiente");
    addFx({ kind: "buff", x: m.x, y: m.y, r: 80, color: "#7dd3fc", dur: 600 });
    m.x = x; m.y = y; m.tx = null; m.target = null; gatherRef.current = null;
    addFx({ kind: "heal", x, y, r: 90, color: "#7dd3fc", dur: 800 });
    sfx("magic");
    toast(`⚡ Teleportado para ${name} (−${fmt(c)} ouro)`);
  };

  const m = me.current;
  const now = performance.now();
  const e = eff();
  const inArena = inCircle(m, EXPLORE_BOSS_AREA);
  const curSpot = XS().find((sp) => inCircle(m, sp));
  const team = teams.find((t) => t.id === myTeam);
  const teamMembers = members.filter((x) => x.team_id === myTeam);
  const respawnIn = boss && !boss.alive ? Math.max(0, Math.round((new Date(boss.spawn_at).getTime() - Date.now()) / 1000)) : 0;
  const tia = teamInArena();
  const rage = !!boss?.alive && boss.hp / boss.max_hp < 0.3;
  const bossState = !boss?.alive ? "dead" : bossAi.current.anim !== "idle" ? bossAi.current.anim : rage ? "rage" : "idle";

  return (
    <div ref={wrapRef} className={`xp-wrap ${panel ? "has-panel" : ""} ${full ? "is-full" : ""}`} style={{ ["--vph" as string]: `${vpSize.h}px` }}>
      <div className="xp-main">
        <div ref={vp} className={`xp-vp ${tilt3d ? "xp-3d" : ""} xp-sky-${MAP.theme}`} onPointerDown={onMapClick}
          style={tilt3d ? { perspective: `${CAM_D}px`, perspectiveOrigin: `50% ${CAM_Y * 100}%` } : undefined}>
          <div className={`xp-world xp-map-${MAP.theme}`}
            style={tilt3d
              ? { width: WORLD.w, height: WORLD.h, ["--tilt" as string]: `${TILT}deg`, transformOrigin: `${m.x}px ${m.y}px`, transform: `translate(${vpSize.w / 2 - m.x}px, ${vpSize.h * CAM_Y - m.y}px) rotateX(${TILT}deg)` }
              : { width: WORLD.w, height: WORLD.h, transform: `translate(${-cam.x}px, ${-cam.y}px)` }}>
            {/* mundo aberto: as regiões vizinhas aparecem do outro lado da fronteira */}
            {mapId > 1 && mapId <= CHAIN_MAPS && (
              <div className={`xp-neigh xp-map-${mapById(mapId - 1).theme}`} style={{ left: -WORLD.w, width: WORLD.w, height: WORLD.h }}>
                <ExploreGround />
                <ExploreDeco theme={mapById(mapId - 1).theme} near={tilt3d ? { x: m.x + WORLD.w, y: m.y } : undefined} />
              </div>
            )}
            {mapId < CHAIN_MAPS && (
              <div className={`xp-neigh xp-map-${mapById(mapId + 1).theme}`} style={{ left: WORLD.w, width: WORLD.w, height: WORLD.h }}>
                <ExploreGround />
                <ExploreDeco theme={mapById(mapId + 1).theme} near={tilt3d ? { x: m.x - WORLD.w, y: m.y } : undefined} />
              </div>
            )}
            {mapId === 4 ? <SelvaGround near={m} /> : <ExploreGround />}
            {mapId > 1 && mapId <= CHAIN_MAPS && <Frontier side="l" to={mapById(mapId - 1)} lvl={s.lvl} />}
            {mapId < CHAIN_MAPS && <Frontier side="r" to={mapById(mapId + 1)} lvl={s.lvl} />}
            <span className="xp-zone-lbl" style={{ left: EXPLORE_CAMP.x, top: EXPLORE_CAMP.y - EXPLORE_CAMP.r + 8 }}>🏕️ Acampamento · zona segura</span>
            {XS().map((sp) => (
              <span key={sp.id} className="xp-zone-lbl" style={{ left: sp.x, top: sp.y - sp.r + 8 }}>{sp.name} · Nv {Math.max(1, s.best + sp.dl)} · XP ×{sp.xpMul}</span>
            ))}
            <span className="xp-zone-lbl xp-zone-boss" style={{ left: EXPLORE_BOSS_AREA.x, top: EXPLORE_BOSS_AREA.y + EXPLORE_BOSS_AREA.r - 34 }}>☠️ Covil do {BOSS_NAME}</span>

            {(() => { const inv = invasionNow(); if (!inv.active) return null; const sp2 = XS()[inv.spot]; return <div className="xp-inv-ring" style={{ left: sp2.x - sp2.r - 10, top: sp2.y - sp2.r - 10, width: (sp2.r + 10) * 2, height: (sp2.r + 10) * 2 }} />; })()}
            {tele.current.map((t) =>
              t.kind === "circle" ? (
                <div key={t.id} className="xp-tele" style={{ left: t.x - t.r, top: t.y - t.r, width: t.r * 2, height: t.r * 2, ["--p" as string]: Math.min(1, (now - t.start) / (t.at - t.start)) }} />
              ) : (
                <div key={t.id} className="xp-tele-line" style={{ left: t.x, top: t.y - t.r, width: Math.hypot(t.x2! - t.x, t.y2! - t.y), height: t.r * 2, transform: `rotate(${Math.atan2(t.y2! - t.y, t.x2! - t.x)}rad)`, ["--p" as string]: Math.min(1, (now - t.start) / (t.at - t.start)) }} />
              ),
            )}

            {mapId === 4
              ? <><SelvaDeco near={m} /><Camp /></>
              : <ExploreDeco theme={MAP.theme} near={tilt3d ? { x: m.x, y: m.y } : undefined} />}
            {nodes.current.map((n, i) => {
              const ready = n.readyAt <= now;
              const g = gatherRef.current?.node === i ? gatherRef.current : null;
              return (
                <span key={i} className="xp-node" style={{ left: n.x - 25, top: n.y - 40 }} title={`${MATS[n.kind].name} — clique para coletar`}>
                  <GatherNode kind={n.kind} ready={ready} />
                  {g && <i className="xp-node-bar"><b style={{ width: `${Math.min(100, ((now - g.start) / (g.end - g.start)) * 100)}%` }} /></i>}
                  {!ready && <small className="xp-node-t">{Math.ceil((n.readyAt - now) / 1000)}s</small>}
                </span>
              );
            })}
            {XS().map((sp, i) => {
              const p2 = altarPos(i);
              const on = altarUntil.current[i] > now;
              return (
                <span key={sp.id} className="xp-altar" style={{ left: p2.x - 25, top: p2.y - 76 }} title={`Altar: ${ALTAR_COST} ${MATS[SPOT_MAT[i]].name} = +25% XP e ouro por 10 min`}>
                  <AltarArt color={MATS[SPOT_MAT[i]].color} active={on} />
                  {on && <small className="xp-node-t">{Math.ceil((altarUntil.current[i] - now) / 60000)}min</small>}
                </span>
              );
            })}
            <span className="xp-merchant" style={{ left: ALCHEMIST.x - 30, top: ALCHEMIST.y - 90 }}>
              <span className="xp-name" style={{ top: -16 }}>⚗️ Alquimista</span>
              <AlchemistArt />
            </span>
            <ExploreParticles />
            <button className="xp-merchant" style={{ left: MERCHANT.x - 30, top: MERCHANT.y - 90 }} onPointerDown={(ev) => { ev.stopPropagation(); setShop(true); }}>
              <span className="xp-name" style={{ top: -16 }}>🛒 Mercador</span>
              <MerchantArt />
            </button>

            {boss && (
              <div className={`xp-boss ${boss.alive ? "" : "is-dead"} ${rage ? "is-rage" : ""}`} style={{ left: EXPLORE_BOSS_AREA.x - 120, top: EXPLORE_BOSS_AREA.y - 210 }}>
                <span className="xp-name xp-name-boss">👑 {BOSS_NAME} · Nv {boss.lvl}{rage ? " · FÚRIA" : ""}</span>
                <span className={`xp-boss-skin xp-boss-${MAP.theme}`}><AbyssEmperor state={bossState as "idle"} /></span>
              </div>
            )}

            {gmBoss?.alive && (
              <>
                {isSecret && <div className="xp-secret-room" style={{ left: GM_AREA.x - 330, top: GM_AREA.y - 300, width: 660, height: 520 }} />}
                <div className={`xp-gm-arena ${isSecret ? "is-secret" : ""}`} style={{ left: GM_AREA.x - GM_AREA.r, top: GM_AREA.y - GM_AREA.r, width: GM_AREA.r * 2, height: GM_AREA.r * 2 }} />
                <div className="xp-boss xp-boss-gmsummon" style={{ left: GM_AREA.x - 110, top: GM_AREA.y - 200, width: 220, height: 220 }}>
                  <span className="xp-name xp-name-boss" style={{ color: isSecret ? "#e879f9" : "#fde047" }}>{isSecret ? `🔮 ${gmName} · Sala Secreta` : `✨ ${gmName} · invocado pelo GM`}</span>
                  <span className={`xp-boss-skin ${isSecret ? "xp-boss-secret" : "xp-boss-gm"}`}><AbyssEmperor state={gmAi.current.anim === "idle" ? "idle" : gmAi.current.anim} /></span>
                </div>
                {isSecret && (
                  <button className="xp-portal" style={{ left: EXPLORE_CAMP.x + 120, top: EXPLORE_CAMP.y - 150 }} title="Portal da Sala Secreta — clique para entrar"
                    onPointerDown={(ev) => ev.stopPropagation()}
                    onClick={() => { const mm = me.current; mm.x = GM_AREA.x; mm.y = GM_AREA.y + 150; mm.tx = null; mm.target = null; sfx("magic"); toast("🔮 Você entrou na Sala Secreta!"); }}>
                    <i /><span>🔮 Sala Secreta</span>
                  </button>
                )}
              </>
            )}
            {s.explore.loot.filter((x) => x.map === mapId).map((lc) => (
              <span key={lc.id} className="xp-loot" style={{ left: lc.x - 22, top: lc.y - 34, ["--c" as string]: LOOT_TIERS[lc.tier].color }} title={`${LOOT_TIERS[lc.tier].name} — clique para coletar`}>
                <i className="xp-loot-beam" />
                <LootChestArt color={LOOT_TIERS[lc.tier].color} gm={lc.src === "gm"} />
              </span>
            ))}
            {mons.current.map((mo) =>
              mo.dead ? null : (
                <div key={mo.id} className={`xp-mon ${mo.kind in REAL_MONS ? "is-real" : ""} ${mo.leader ? "is-leader" : ""} ${mo.elite ? "is-elite" : ""} ${now - mo.hitAt < 150 ? "is-hit" : ""} ${now - mo.atkAt < 250 ? "is-atk" : ""} ${mo.stun > now ? "is-stun" : ""} ${mo.curse > now ? "is-curse" : ""}`} style={monBox(mo)}>
                  {mo.leader && <span className="xp-leader-name">👑 Líder {MON_NAME[mo.kind]} · Nv {mo.lvl}</span>}
                  <span className="xp-hp"><i style={{ width: `${(mo.hp / mo.max) * 100}%` }} /></span>
                  {mo.elite && <span className="xp-elite">ELITE</span>}
                  <span className="xp-mon-fig" style={{ transform: `scaleX(${mo.face})` }}><MonsterSprite kind={mo.kind} c1={mo.c1} c2={mo.c2} elite={mo.elite} boss={mo.leader} moving={mo.aggro && now - mo.atkAt > 600} attacking={now - mo.atkAt < 600} /></span>
                  {me.current.target === mo.id && <span className="xp-tgt" />}
                  {mo.stun > now && <span className="xp-stun">💫</span>}
                </div>
              ),
            )}

            {[...others.current.values()].map((o) => (
              <div key={o.id} className={`xp-player ${o.dead ? "is-dead" : ""} ${o.gm ? "is-gm" : ""}`} style={{ left: o.rx - 28, top: o.ry - 86 - (o.mount && !o.dead ? (o.mount in MOUNT_3D ? 60 : 28) : 0) }}>
                {o.mount && !o.dead && <span className={`xp-mount xp-mount-o ${o.mount in MOUNT_3D ? "is-3d" : mapId === 4 && o.hero === "liss" ? "has-liss" : ""}`} style={{ transform: `scaleX(${o.face})` }}><MountSprite id={o.mount} moving size={o.mount in MOUNT_3D ? 155 : 96} rider={o.mount in MOUNT_3D && mapId === 4 && o.hero === "liss" ? "liss" : undefined} />{mapId === 4 && o.hero === "liss" && !(o.mount in MOUNT_3D) && <Liss3D st="ride" />}</span>}
                {o.pet && <span className="xp-pet" style={{ left: -34, top: 52 }}><PetSprite species={o.pet as never} size={30} /></span>}
                {m.target === `p:${o.id}` && <span className="xp-tgt" style={{ bottom: -4 }} />}
                <span className={`xp-name ${o.team && o.team === myTeam ? "is-team" : fr.friends.includes(o.id) ? "is-friend" : ""}`} style={!(o.team && o.team === myTeam) && o.mode && o.mode !== "paz" ? { color: MODE_INFO[o.mode].color } : undefined}>
                  {o.gm && <b className="xp-gm-tag">GM</b>}{o.team && o.team === myTeam ? "🛡️ " : o.mode && o.mode !== "paz" ? `${MODE_INFO[o.mode].icon} ` : ""}{o.name}
                </span>
                <span className="xp-hp xp-hp-p"><i style={{ width: `${(o.hp / Math.max(1, o.mhp)) * 100}%` }} /></span>
                <span className="xp-fig" style={{ transform: `scaleX(${o.face})` }}>
                  {mapId === 4 && o.hero === "liss" && !o.dead && o.mount ? null : mapId === 4 && o.hero === "liss" && !o.dead ? <Liss3D dir={Math.hypot(o.x - o.rx, o.y - o.ry) > 2 ? (o.dir = dir8(o.x - o.rx, o.y - o.ry).d) : o.dir ?? "se"} st={performance.now() - o.act < 250 ? "attack" : Math.hypot(o.x - o.rx, o.y - o.ry) > 2 ? "move" : "idle"} /> : <HeroSprite id={o.hero} pose={o.dead ? "dead" : performance.now() - o.act < 250 ? (RANGED.includes(o.hero) ? "shoot" : "attack") : "idle"} />}
                </span>
              </div>
            ))}

            {m.riding && mount && !m.dead && (
              <span className={`xp-mount ${mount.id in MOUNT_3D ? "is-3d" : mapId === 4 && hero === "liss" ? "has-liss" : ""}`} style={{ left: m.x - 48, top: m.y - 58, transform: `scaleX(${m.face})` }}>
                <MountSprite id={mount.id} moving={now - m.mvAt < 140} rider={mount.id in MOUNT_3D && mapId === 4 && hero === "liss" ? "liss" : undefined} size={mount.id in MOUNT_3D ? 155 : 96} />
                {mapId === 4 && hero === "liss" && !(mount.id in MOUNT_3D) && <Liss3D st="ride" />}
              </span>
            )}
            <div className={`xp-player is-me ${m.dead ? "is-dead" : ""} ${gmOn ? "is-gm" : ""}`} style={{ left: m.x - 28, top: m.y - 86 - (m.riding && mount && !m.dead ? (mount.id in MOUNT_3D ? 60 : 28) : 0) }}>
              <span className="xp-name is-me" style={mode !== "paz" ? { color: MODE_INFO[mode].color } : undefined}>{gmOn && <b className="xp-gm-tag">GM</b>}{mode !== "paz" ? `${MODE_INFO[mode].icon} ` : ""}{myName}</span>
              <span className="xp-hp xp-hp-p"><i style={{ width: `${(m.hp / st.hp) * 100}%` }} />{m.shield > 0 && <i className="xp-hp-shield" style={{ width: `${Math.min(100, (m.shield / st.hp) * 100)}%` }} />}</span>
              {m.shield > 0 && <span className="xp-shield-bubble" />}
              {m.buffs.length > 0 && <span className="xp-buff-aura" style={{ ["--c" as string]: HEROES[hero].color }} />}
              <span className="xp-fig" style={{ transform: `scaleX(${m.face})` }}>
                {mapId === 4 && hero === "liss" && !m.dead ? (m.riding && mount ? null : <Liss3D dir={m.dir} st={now - m.act < 220 || now - m.castAt < 350 ? "attack" : now - m.mvAt < 140 ? "move" : "idle"} />) : <HeroSprite id={hero} weapon={lk.weapon} wr={lk.wr} look={lk.look} pose={m.dead ? "dead" : now - m.castAt < 350 ? "cast" : now - m.act < 220 ? (ranged ? "shoot" : "attack") : m.tx != null || keys.current.size ? "walk" : "idle"} />}
              </span>
            </div>

            {pet && (
              <span className={`xp-pet is-mine ${now - petRef.current.act < 250 ? "is-act" : ""}`} style={{ left: petRef.current.x - 20, top: petRef.current.y - 40 }} title={`${pet.name} (${petStars}★)`}>
                <PetSprite species={pet.species} size={40} />
              </span>
            )}
            {fx.current.map((f) => <FxView key={f.id} f={f} now={now} />)}
            {floats.current.map((f) => (
              <span key={f.id} className={`xp-float ${f.big ? "is-big" : ""}`} style={{ left: f.x, top: f.y, color: f.c, opacity: 1 - (now - f.at) / 1300, transform: `translate(-50%, ${-(now - f.at) / 25}px) scale(${f.big ? 1 + Math.max(0, 0.4 - (now - f.at) / 600) : 1})` }}>{f.t}</span>
            ))}
          </div>
          {tilt3d && <div className="xp-fog3d" />}
          {banner && <div className="xp-region-banner" key={banner}><small>Você entrou em</small><b>{banner}</b><span>{MAP.desc}</span></div>}

          {boss && (inArena || dist(m, EXPLORE_BOSS_AREA) < 700) && (
            <div className={`xp-bossbar ${rage ? "is-rage" : ""}`}>
              <div className="flex items-center justify-between text-[11px] font-bold">
                <span>👑 {BOSS_NAME} · Nv {boss.lvl}{rage ? " · 🔥 FÚRIA" : ""}</span>
                <span>{boss.alive ? `${fmt(boss.hp)} / ${fmt(boss.max_hp)} (${((boss.hp / boss.max_hp) * 100).toFixed(1)}%)` : `Renasce em ${Math.floor(respawnIn / 60)}:${String(respawnIn % 60).padStart(2, "0")}`}</span>
              </div>
              <span className="xp-bossbar-hp"><i style={{ width: `${boss.alive ? (boss.hp / boss.max_hp) * 100 : 0}%` }} /></span>
              {boss.alive && <small className="text-[10px] text-white/70">Fuja das áreas vermelhas no chão! · Bônus de equipe: +{tia * 15}% {tia ? `(${tia} aqui)` : "— traga sua equipe"}</small>}
            </div>
          )}
          {MAP.theme !== "vale" && <div className={`xp-weather xp-weather-${MAP.theme}`} />}
          <div className="xp-mapname">{MAP.icon} {MAP.name}</div>
          {gmBoss?.alive && dist(m, GM_AREA) < 650 && (
            <div className="xp-bossbar xp-bossbar-gm">
              <div className="flex items-center justify-between text-[11px] font-bold">
                <span>{isSecret ? `🔮 ${gmName} · 5% Caixa da Samy` : `✨ ${gmName} (GM)`}</span>
                <span>{fmt(gmBoss.hp)} / {fmt(gmBoss.max_hp)}</span>
              </div>
              <span className="xp-bossbar-hp"><i style={{ width: `${(gmBoss.hp / gmBoss.max_hp) * 100}%`, background: "linear-gradient(90deg,#a16207,#fde047,#fff7cc)" }} /></span>
            </div>
          )}
          {s.explore.loot.some((x) => x.map === mapId) && (
            <div className="xp-lootbar" onPointerDown={(ev) => ev.stopPropagation()}>
              🎁 {s.explore.loot.filter((x) => x.map === mapId).length} baús no chão —
              <button className="xp-link" onClick={() => { const lc = s.explore.loot.find((x) => x.map === mapId); if (lc) { me.current.target = null; me.current.tx = lc.x; me.current.ty = lc.y + 10; pendingLoot.current = lc.id; } }}>ir coletar</button>
            </div>
          )}
          <div className="xp-feedwrap"><FeedTicker persistent /></div>
          {curSpot && !inArena && <div className="xp-where">{curSpot.name} · XP ×{curSpot.xpMul}{altarUntil.current[XS().indexOf(curSpot)] > now ? " · 🔮 altar +25%" : ""}</div>}
          {(() => {
            const inv = invasionNow();
            return inv.active ? (
              <button className="xp-inv" onPointerDown={(ev) => ev.stopPropagation()} onClick={() => goTo(XS()[inv.spot].x, XS()[inv.spot].y)}>
                ⚔️ INVASÃO em <b>{XS()[inv.spot].name}</b> · XP ×2 · {Math.ceil(inv.left / 1000)}s
              </button>
            ) : null;
          })()}
          {m.dead > 0 && <div className="xp-dead">Você caiu… voltando em {Math.ceil((m.dead - now) / 1000)}s</div>}

          <div className={`xp-mini ${mapId === 4 ? "is-selva" : ""}`} onPointerDown={(ev) => { ev.stopPropagation(); const r = (ev.currentTarget as HTMLDivElement).getBoundingClientRect(); goTo(((ev.clientX - r.left) / r.width) * WORLD.w, ((ev.clientY - r.top) / r.height) * WORLD.h); }}>
            <i className="xp-mini-camp" style={{ left: `${(EXPLORE_CAMP.x / WORLD.w) * 100}%`, top: `${(EXPLORE_CAMP.y / WORLD.h) * 100}%` }} />
            {XS().map((sp) => <i key={sp.id} className="xp-mini-spot" style={{ left: `${(sp.x / WORLD.w) * 100}%`, top: `${(sp.y / WORLD.h) * 100}%`, background: sp.ground }} />)}
            <i className="xp-mini-boss" style={{ left: `${(EXPLORE_BOSS_AREA.x / WORLD.w) * 100}%`, top: `${(EXPLORE_BOSS_AREA.y / WORLD.h) * 100}%` }} />
            {[...others.current.values()].map((o) => <i key={o.id} className={`xp-mini-p ${o.team && o.team === myTeam ? "is-team" : ""}`} style={{ left: `${(o.x / WORLD.w) * 100}%`, top: `${(o.y / WORLD.h) * 100}%` }} />)}
            <i className="xp-mini-me" style={{ left: `${(m.x / WORLD.w) * 100}%`, top: `${(m.y / WORLD.h) * 100}%` }} />
            <span className="xp-mini-view" style={{ left: `${(cam.x / WORLD.w) * 100}%`, top: `${(cam.y / WORLD.h) * 100}%`, width: `${(vpSize.w / WORLD.w) * 100}%`, height: `${(vpSize.h / WORLD.h) * 100}%` }} />
          </div>

          {/* menu do topo (estilo MIR4) */}
          <div className="xp-topmenu" onPointerDown={(ev) => ev.stopPropagation()}>
            <button onClick={() => setCharTab("gear")} title="Arrumar o personagem: equipamentos, mochila, pets, montarias"><UserRound className="h-4 w-4" /><span>Herói</span></button>
            <button onClick={() => setCharTab("bag")} title="Mochila"><span className="text-base leading-none">🎒</span><span>Mochila</span></button>
            <button onClick={() => setCharTab("pets")} title="Trocar pet e montaria"><span className="text-base leading-none">🐾</span><span>Pets</span></button>
            <button className={mount ? "is-on" : ""} onClick={() => setMountPick(true)} title="Montarias"><span className="text-base leading-none">🐎</span><span>Montar</span></button>
            {isDev && <button className={gmOn ? "is-on is-dev" : "is-dev"} onClick={() => setDev(true)} title="Ferramentas do desenvolvedor (dono/GM)"><Code2 className="h-4 w-4" /><span>Dev</span></button>}
            <button className={s.explore.boxes.some((b2) => b2 > 0) ? "is-on" : ""} onClick={() => setBoxes(true)} title="Caixas do Líder"><span className="text-base leading-none">📦</span><span>Caixas {s.explore.boxes.reduce((a, b2) => a + b2, 0) || ""}</span></button>
            <button onClick={() => setShop(true)} title="Loja do mercador"><Store className="h-4 w-4" /><span>Loja</span></button>
            <button onClick={() => setMarket({ sellTo: null })} title="Mercado: comprar e vender itens com o pessoal"><ShoppingCart className="h-4 w-4" /><span>Mercado</span></button>
            <button className={pin != null ? "is-on" : ""} onClick={() => {
              if (pin != null) { setPin(null); toast("Herói solto: caça em qualquer lugar"); return; }
              const i = XS().findIndex((sp) => inCircle(me.current, sp));
              if (i < 0) return toast.error("Entre num spot de caça para fixar");
              setPin(i); setAuto(true); toast.success(`Fixado em ${XS()[i].name}: só caça aqui e volta sozinho`);
            }} title="Fixar o herói neste spot"><Anchor className="h-4 w-4" /><span>{pin != null ? "Fixo" : "Fixar"}</span></button>
            <button onClick={() => {
              const i = pin ?? XS().findIndex((sp) => inCircle(me.current, sp));
              if (i < 0) return toast.error("Vá até um spot de caça primeiro");
              store.startAfk(i, hero, mapId);
              toast.success(`${HEROES[hero].name} vai ficar caçando em ${XS()[i].name}, mesmo com você fora (até 8h). Volte para recolher!`);
              onExit();
            }} title="Deixar caçando com o jogo fechado"><Moon className="h-4 w-4 text-[#a78bfa]" /><span>Offline</span></button>
            <button onClick={() => goTo(EXPLORE_CAMP.x, EXPLORE_CAMP.y)} title="Voltar ao acampamento"><Home className="h-4 w-4" /><span>Base</span></button>
            <button onClick={() => goTo(EXPLORE_BOSS_AREA.x - 170, EXPLORE_BOSS_AREA.y + 130)} title="Ir até o chefe mundial"><Skull className="h-4 w-4 text-[#ff6b6b]" /><span>Chefe</span></button>
            <button onClick={onExit} title="Trocar de mapa ou de herói"><MapIcon className="h-4 w-4" /><span>Mapas</span></button>
            <button className={tilt3d ? "is-on" : ""} onClick={() => setTilt3d((v) => !v)} title="Câmera 3D inclinada (estilo MIR4). Desligue se o jogo ficar lento."><span className="text-base leading-none">🎥</span><span>{tilt3d ? "3D" : "2D"}</span></button>
          </div>

          {/* status + buffs */}
          <div className="xp-me" onPointerDown={(ev) => ev.stopPropagation()}>
            <span className="xp-me-face"><HeroFace id={hero} size={38} look={lk.look} /><b>{s.lvl}</b></span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[12px] font-bold"><span style={{ color: HEROES[hero].color }}>{myName}</span> <small className="text-white/60">· {HEROES[hero].name}</small></p>
              <span className="xp-bar xp-bar-hp"><i style={{ width: `${(m.hp / st.hp) * 100}%` }} /><b>{fmt(Math.max(0, Math.round(m.hp)))} / {fmt(st.hp)}{m.shield > 0 ? ` (+${fmt(Math.round(m.shield))})` : ""}</b></span>
              <span className="xp-bar xp-bar-xp"><i style={{ width: `${Math.min(100, (s.xp / Math.max(1, xpNeed(s.lvl))) * 100)}%` }} /></span>
              <div className="mt-1 flex flex-wrap gap-1">
                {m.buffs.map((b2, i) => <span key={i} className="xp-buff" title={b2.name}>{b2.icon}<i>{Math.ceil((b2.until - now) / 1000)}</i></span>)}
                <span className="xp-stat" title="Ataque com buffs">⚔ {fmt(Math.round(e.atk))}</span>
                <span className="xp-stat" title="Crítico">✦ {e.crit.toFixed(0)}%</span>
              </div>
              <div className="xp-modes">
                {(Object.keys(MODE_INFO) as PvpMode[]).map((k) => (
                  <button key={k} className={mode === k ? "is-on" : ""} style={{ ["--c" as string]: MODE_INFO[k].color }} onClick={() => { store.setPvpMode(k); toast(`${MODE_INFO[k].icon} Modo ${MODE_INFO[k].label}: ${MODE_INFO[k].desc}`); }} title={`${MODE_INFO[k].label}: ${MODE_INFO[k].desc}`}>
                    {MODE_INFO[k].icon} {MODE_INFO[k].label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* rastreador de spots (como a lista de missões do MIR4) */}
          <div className={`xp-tracker ${tracker ? "" : "is-min"}`} onPointerDown={(ev) => ev.stopPropagation()}>
            <button className="xp-tracker-head" onClick={() => setTracker((v) => { const n = !v; try { localStorage.setItem("xp-tracker", n ? "1" : "0"); } catch { /* */ } return n; })}>
              <span>🎯 Caça · {MAP.name}</span>{tracker ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            </button>
            {tracker && (
              <>
                {XS().map((sp, i) => {
                  const alive = mons.current.some((x) => x.leader && x.spot === i);
                  const t = Math.max(0, Math.round((leaderAt.current[i] - now) / 1000));
                  return (
                    <button key={sp.id} className={`xp-trow ${curSpot?.id === sp.id ? "is-on" : ""}`} onClick={() => goTo(sp.x, sp.y)} title={`Ir até ${sp.name}`}>
                      <b>{sp.name}</b>
                      <small>Nv {Math.max(1, s.best + sp.dl)} · XP ×{sp.xpMul} · {alive ? "👑 líder vivo" : isFinite(t) ? `👑 ${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}` : "👑"}</small>
                    </button>
                  );
                })}
                <div className="xp-tmats">
                  {(Object.keys(MATS) as MatKind[]).map((k) => (
                    <span key={k} style={{ ["--c" as string]: MATS[k].color }} title={MATS[k].name}>{MATS[k].icon}<b>{s.explore.mats[k] ?? 0}</b></span>
                  ))}
                </div>
              </>
            )}
          </div>

          {/* barra de habilidades + poções (estilo MIR4) */}
          <div className="xp-skillbar" onPointerDown={(ev) => ev.stopPropagation()}>
            <div className="xp-pots">
              <PotSlot k="5" icon="🧪" n={s.potions} label="Poção (45%)" onClick={() => potion("pot")} cd={m.potCd - now} />
              <PotSlot k="6" icon="❤️‍🔥" n={s.explore.bigPots} label="Poção Grande (100%)" onClick={() => potion("big")} cd={m.potCd - now} />
              <PotSlot k="7" icon="⚗️" n={s.explore.elixirs} label="Elixir de Fúria (+30% ataque, 60s)" onClick={() => potion("elixir")} cd={m.potCd - now} />
            </div>
            <div className="xp-skills">
              {kit.map((sk, i) => {
                const left = Math.max(0, (m.cds[i] - now) / 1000);
                return (
                  <button key={sk.name} className={`xp-skill ${left > 0 ? "is-cd" : "is-ready"} ${sk.kind === "heal" ? "is-heal" : ""}`} style={{ ["--c" as string]: sk.color }} onClick={() => cast(i)} title={`${sk.name} (${i + 1}) — ${sk.desc} Recarga ${sk.cd}s`}>
                    <span className="xp-skill-ic">{sk.icon}</span>
                    {left > 0 && <i className="xp-skill-cd" style={{ ["--p" as string]: `${(left / sk.cd) * 360}deg` }}><b>{Math.ceil(left)}</b></i>}
                    <kbd>{i + 1}</kbd>
                  </button>
                );
              })}
            </div>
            <div className="xp-autos">
              <button className={`xp-autobtn ${auto ? "is-on" : ""}`} onClick={() => setAuto((a) => !a)} title="Caçar sozinho"><Crosshair className="h-4 w-4" /> AUTO</button>
              <button className={`xp-autobtn ${autoSkill ? "is-on" : ""}`} onClick={() => setAutoSkill((a) => !a)} title="Usar habilidades sozinho"><Zap className="h-4 w-4" /> SKILL</button>
            </div>
          </div>
        </div>
        <p className="xp-hint mt-2 text-[11px] text-muted-foreground">
          Clique no chão para andar (ou W A S D) · clique num monstro para atacar · habilidades <b>1 2 3 4</b> · poções <b>5 6 7</b> · clique no <b>Mercador</b> do acampamento para comprar poções.
        </p>
      </div>

      {/* trilho de abas da gaveta (dentro do jogo, lado direito) */}
      <nav className="xp-rail" aria-label="Painéis">
        {([
          ["spots", "🎯", "Spots"], ["coleta", "🌿", "Coleta"], ["rank", "👑", "Ranking"],
          ["equipe", "🛡️", "Equipe"], ["social", "💬", "Social"], ["itens", "🎁", "Itens"],
        ] as [Panel, string, string][]).map(([k, ic, lb]) => (
          <button key={k} className={panel === k ? "is-on" : ""} onClick={() => setPanel((p) => (p === k ? null : k))} title={lb}>
            <span>{ic}</span><small>{lb}</small>
            {k === "social" && fr.incoming.length > 0 && <i className="xp-rail-dot" />}
            {k === "itens" && loot.length > 0 && <i className="xp-rail-dot" />}
          </button>
        ))}
        <button className={full ? "is-on" : ""} onClick={() => setFull((f) => !f)} title="Tela cheia"><span>{full ? "🗗" : "⛶"}</span><small>{full ? "Sair" : "Tela"}</small></button>
      </nav>

      {/* gaveta (estilo MIR4) */}
      <aside className={`xp-side xp-drawer ${panel ? "is-open" : ""}`} data-panel={panel ?? ""}>
        <div className="xp-drawer-head">
          <b>{({ spots: "Spots de caça", coleta: "Materiais de coleta", rank: "Ranking do chefe", equipe: "Equipe", social: "Amigos e jogadores", itens: "Últimos itens" } as Record<string, string>)[panel ?? "spots"]}</b>
          <button onClick={() => setPanel(null)} aria-label="Fechar"><X className="h-4 w-4" /></button>
        </div>
        <div className="xp-drawer-body">
        <div className="xp-panel p-3" data-p="spots">
          <p className="xp-eyebrow">Spots de caça</p>
          <div className="mt-2 space-y-1">
            {XS().map((sp) => (
              <button key={sp.id} className={`xp-spotrow ${curSpot?.id === sp.id ? "is-on" : ""}`} onClick={() => goTo(sp.x, sp.y)} style={{ ["--g" as string]: sp.ground }}>
                <i />
                <span className="min-w-0 flex-1 truncate text-left">{sp.name}</span>
                <small>Nv {Math.max(1, s.best + sp.dl)}</small>
                <small className="text-[#a78bfa]">XP ×{sp.xpMul}</small>
                <span className="xp-tp" role="button" title={`Teleportar (${fmt(unit(s.best) * 3)} ouro)`} onClick={(ev) => { ev.stopPropagation(); teleport(sp.x, sp.y + 40, sp.name); }}>⚡</span>
                <small className="xp-leader-st" title="Líder do spot (mini chefe)">{(() => {
                  const i = XS().indexOf(sp);
                  if (mons.current.some((x) => x.leader && x.spot === i)) return "👑 vivo";
                  const t = Math.max(0, Math.round((leaderAt.current[i] - now) / 1000));
                  return isFinite(t) ? `👑 ${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}` : "👑";
                })()}</small>
              </button>
            ))}
          </div>
        </div>

        <div className="xp-panel p-3" data-p="coleta">
          <p className="xp-eyebrow">Materiais de coleta</p>
          <div className="mt-1 grid grid-cols-2 gap-1">
            {(Object.keys(MATS) as MatKind[]).map((k) => (
              <span key={k} className="xp-mat" style={{ ["--c" as string]: MATS[k].color }}>{MATS[k].icon} {MATS[k].name.split(" ")[0]} <b>{s.explore.mats[k] ?? 0}</b></span>
            ))}
          </div>
          <p className="mt-1 text-[10.5px] text-muted-foreground">Colete nos spots (clique na planta, rocha, cristal ou brasa). Use no <b>Alquimista</b> do acampamento ou nos <b>altares</b> dos spots.</p>
          <div className="mt-1 flex gap-2">
            <button className="xp-link" onClick={() => { setShopTab("alchemy"); setShop(true); }}>⚗️ Alquimia</button>
            <button className="xp-link" onClick={() => teleport(EXPLORE_CAMP.x, EXPLORE_CAMP.y, "o Acampamento")}>⚡ Teleportar à base</button>
          </div>
        </div>

        <div className="xp-panel p-3" data-p="rank">
          <p className="xp-eyebrow flex items-center gap-1"><Crown className="h-3 w-3" /> Ranking de dano no chefe</p>
          {!rank.length ? (
            <p className="mt-1 text-[11px] text-muted-foreground">Ninguém bateu ainda. O top 1 ganha 3 itens exclusivos!</p>
          ) : (
            <ol className="mt-1 space-y-1">
              {rank.map((r, i) => (
                <li key={r.user_id} className={`xp-rank ${r.user_id === uid ? "is-me" : ""}`}>
                  <b>{i + 1}</b>
                  <span className="min-w-0 flex-1 truncate">{nameOf(r.user_id)}</span>
                  <small>{fmt(Number(r.dmg))}</small>
                </li>
              ))}
            </ol>
          )}
          <p className="mt-2 text-[10.5px] text-muted-foreground">Prêmio para todos que causarem dano: itens exclusivos (top 1 Divino+, top 3 Mítico+), ouro, pergaminhos e baús.</p>
        </div>

        <div className="xp-panel p-3" data-p="equipe">
          <p className="xp-eyebrow flex items-center gap-1"><Users className="h-3 w-3" /> Equipe</p>
          {team ? (
            <div className="mt-1 space-y-1">
              <p className="text-sm font-bold">🛡️ {team.name} <small className="text-muted-foreground">({teamMembers.length}/5)</small></p>
              {teamMembers.map((x) => {
                const on = x.user_id === uid || online.some((o) => o.id === x.user_id);
                const o = others.current.get(x.user_id);
                return (
                  <div key={x.user_id} className="xp-mem">
                    <Avatar url={names.get(x.user_id)?.avatar ?? undefined} nome={nameOf(x.user_id)} className="h-6 w-6" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[12px]">{nameOf(x.user_id)} {team.leader === x.user_id && <Crown className="inline h-3 w-3 text-[#f3d98c]" />}</span>
                      {o && <span className="xp-mem-hp"><i style={{ width: `${(o.hp / Math.max(1, o.mhp)) * 100}%` }} /></span>}
                    </span>
                    <i className={on ? "is-on" : ""} title={on ? "explorando agora" : "fora da exploração"} />
                  </div>
                );
              })}
              <p className="text-[10.5px] text-muted-foreground">Na equipe: +15% de dano no chefe por colega no covil, +10% de XP por colega perto e as curas (como a da Liss) curam a equipe.</p>
              <button className="xp-link text-rose-300" onClick={leaveTeam}><LogOut className="h-3 w-3" /> Sair da equipe</button>
            </div>
          ) : (
            <div className="mt-1 space-y-2">
              <button className="xp-btn xp-btn-gold w-full justify-center" onClick={createTeam}><Shield className="h-4 w-4" /> Criar equipe</button>
              {teams.length > 0 && <p className="text-[11px] text-muted-foreground">Ou entre numa equipe:</p>}
              {teams.map((t) => {
                const n = members.filter((x) => x.team_id === t.id).length;
                return (
                  <div key={t.id} className="xp-mem">
                    <span className="min-w-0 flex-1 truncate text-[12px]">🛡️ {t.name} <small className="text-muted-foreground">· {nameOf(t.leader)}</small></span>
                    <button className="xp-link" disabled={n >= 5} onClick={() => joinTeam(t.id)}>{n >= 5 ? "cheia" : `Entrar (${n}/5)`}</button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="xp-panel p-3" data-p="social">
          <p className="xp-eyebrow flex items-center gap-1"><UserPlus className="h-3 w-3" /> Amigos ({fr.friends.length})</p>
          {fr.incoming.length > 0 && (
            <div className="mt-1 space-y-1">
              {fr.incoming.map((id) => (
                <div key={id} className="xp-mem xp-req">
                  <span className="min-w-0 flex-1 truncate text-[12px]">📨 {profileName(id)} quer ser seu amigo</span>
                  <button className="xp-link" onClick={() => fr.request(id)}>Aceitar</button>
                  <button className="xp-link text-rose-300" onClick={() => fr.remove(id)}>Recusar</button>
                </div>
              ))}
            </div>
          )}
          <div className="mt-1 space-y-1">
            {fr.friends.map((id) => (
              <FriendRowView key={id} id={id} online={online.some((o) => o.id === id)} onInspect={() => setInspect(id)} onRemove={() => fr.remove(id)} />
            ))}
            {!fr.friends.length && !fr.incoming.length && <p className="text-[11px] text-muted-foreground">Clique num jogador no mapa (ou na lista abaixo) para ver o personagem e adicionar como amigo.</p>}
            {fr.outgoing.length > 0 && <p className="text-[10.5px] text-muted-foreground">Pedidos enviados: {fr.outgoing.map(profileName).join(", ")}</p>}
          </div>
        </div>

        <div className="xp-panel p-3" data-p="social">
          <p className="xp-eyebrow flex items-center gap-1"><Zap className="h-3 w-3" /> Explorando agora ({online.length + 1})</p>
          <div className="mt-1 space-y-1">
            <div className="xp-mem"><span className="min-w-0 flex-1 truncate text-[12px] font-bold">{myName} (você)</span></div>
            {online.map((o) => (
              <div key={o.id} className="xp-mem">
                <HeroFace id={o.hero} size={20} />
                <button className="min-w-0 flex-1 truncate text-left text-[12px] hover:underline" onClick={() => setInspect(o.id)}>{o.name}{o.team && o.team === myTeam ? " 🛡️" : ""}</button>
                {myTeam && o.team !== myTeam && <button className="xp-link" onClick={() => invite(o.id)} title="Convidar para a equipe"><UserPlus className="h-3 w-3" /> Convidar</button>}
                {!myTeam && o.team && <button className="xp-link" onClick={() => joinTeam(o.team!)}><Mail className="h-3 w-3" /> Entrar</button>}
              </div>
            ))}
            {!online.length && <p className="text-[11px] text-muted-foreground">Só você por aqui. Chame a guilda para caçar o chefe!</p>}
          </div>
        </div>

        {!loot.length && <div className="xp-panel p-3" data-p="itens"><p className="text-[12px] text-muted-foreground">Nenhum item novo ainda. Cace nos spots e no chefe!</p></div>}
        {loot.length > 0 && (
          <div className="xp-panel p-3" data-p="itens">
            <p className="xp-eyebrow">Últimos itens</p>
            <div className="mt-1 space-y-1">
              {loot.map((it) => (
                <div key={it.id} className="flex items-center gap-2 text-[11.5px]">
                  <ItemIcon it={it} size={24} />
                  <span className="min-w-0 flex-1 truncate" style={{ color: RARITIES[it.r].color }}>{it.name}</span>
                  {it.ex && <small className="text-[#f3d98c]">exclusivo</small>}
                </div>
              ))}
            </div>
            <Link to="/aventura" className="xp-link mt-2"><Swords className="h-3 w-3" /> Equipar na Aventura</Link>
          </div>
        )}
        </div>
      </aside>

      {shop && <ShopModal store={store} tab={shopTab} setTab={setShopTab} onClose={() => { setShop(false); setShopTab("shop"); }} />}
      {boxes && <BoxModal store={store} onClose={() => setBoxes(false)} />}
      {mountPick && <MountModal store={store} onClose={() => setMountPick(false)} />}
      {charTab && <CharModal store={store} tab={charTab} onTab={setCharTab} />}
      {dev && isDev && <DevModal store={store} hero={hero} gm={gm} setGm={setGm} mapId={mapId} onClose={() => setDev(false)} />}
      {market && <MarketModal store={store} me={uid} sellTo={market.sellTo} onClose={() => setMarket(null)} />}
      {inspect && (() => {
        const o = others.current.get(inspect);
        const can = !!o && canHit(mode, o.mode ?? "paz") && !(o.team && o.team === myTeam);
        return (
          <InspectModal
            userId={inspect}
            me={uid}
            onClose={() => setInspect(null)}
            actions={{
              friend: fr.friends.includes(inspect) ? undefined : () => void fr.request(inspect),
              invite: myTeam && o?.team !== myTeam ? () => invite(inspect) : undefined,
              sell: () => { setInspect(null); setMarket({ sellTo: inspect }); },
              attack: o && mode !== "paz" ? () => {
                if (!can) return toast.error(o.mode === "paz" ? "Ele está Pacífico: só o modo Massacre pode atacar" : "Não dá para atacar este jogador");
                me.current.target = `p:${inspect}`; me.current.tx = null; setInspect(null);
                toast(`⚔️ Atacando ${o.name}!`);
              } : undefined,
              attackLabel: o && !can ? `Atacar (bloqueado)` : "Atacar",
            }}
          />
        );
      })()}

      {reward && (
        <div className="xp-reward" onClick={() => setReward(null)}>
          <div className="xp-reward-card" onClick={(ev) => ev.stopPropagation()}>
            <p className="xp-eyebrow">Chefe Mundial derrotado!</p>
            <h3 className="font-display text-2xl font-bold">Você ficou em {reward.rank}º de {reward.players}</h3>
            <div className="my-4 flex flex-wrap justify-center gap-3">
              {reward.chests && reward.chests.length > 0 && (
                <div className="w-full">
                  <p className="mb-2 text-sm">🎁 Caíram <b>{reward.chests.length} baús</b> no chão {reward.gm ? "da arena do chefe do GM" : "do covil"} — clique neles para coletar!</p>
                  <div className="flex flex-wrap justify-center gap-2">
                    {reward.chests.map((c) => <span key={c.id} style={{ width: 44, height: 44 }}><LootChestArt color={LOOT_TIERS[c.tier].color} gm={c.src === "gm"} /></span>)}
                  </div>
                </div>
              )}
              {reward.items.map((it) => (
                <div key={it.id} className="xp-reward-item" style={{ ["--rc" as string]: RARITIES[it.r].color }}>
                  <ItemIcon it={it} size={56} />
                  <b style={{ color: RARITIES[it.r].color }}>{it.name}</b>
                  <small>{RARITIES[it.r].name}</small>
                </div>
              ))}
            </div>
            {reward.mount && (
              <div className="mb-3 flex flex-col items-center">
                <MountSprite id={reward.mount.m.id} size={140} moving />
                <b style={{ color: RARITIES[reward.mount.m.r].color }}>{reward.mount.isNew ? "MONTARIA NOVA: " : "Montaria repetida (virou ouro): "}{reward.mount.m.name}</b>
              </div>
            )}
            <p className="text-sm text-muted-foreground">+{fmt(reward.gold)} ouro · +{reward.tickets} pergaminhos</p>
            <button className="xp-btn xp-btn-gold mt-4" onClick={() => { setReward(null); const lc = store.s.explore.loot.find((x) => x.map === mapId); if (lc) { me.current.target = null; me.current.tx = lc.x; me.current.ty = lc.y + 10; pendingLoot.current = lc.id; } }}>Ir coletar os baús</button>
          </div>
        </div>
      )}
    </div>
  );
}

function PotSlot({ k, icon, n, label, onClick, cd }: { k: string; icon: string; n: number; label: string; onClick: () => void; cd: number }) {
  return (
    <button className={`xp-pot ${n <= 0 ? "is-empty" : ""}`} onClick={onClick} title={`${label} — tecla ${k}`}>
      <span>{icon}</span>
      <b>{n}</b>
      <kbd>{k}</kbd>
      {cd > 0 && <i className="xp-pot-cd" style={{ height: `${Math.min(100, (cd / 1000) * 100)}%` }} />}
    </button>
  );
}

function ShopModal({ store, onClose, tab, setTab }: { store: ReturnType<typeof useAdvStore>; onClose: () => void; tab: "shop" | "alchemy"; setTab: (t: "shop" | "alchemy") => void }) {
  const s = store.s;
  const items: { k: "pot" | "big" | "elixir"; icon: string; name: string; desc: string; have: number }[] = [
    { k: "pot", icon: "🧪", name: "Poção de Vida", desc: "Cura 45% da vida. Também serve no jogo da Aventura.", have: s.potions },
    { k: "big", icon: "❤️‍🔥", name: "Poção Grande", desc: "Enche a vida toda na hora.", have: s.explore.bigPots },
    { k: "elixir", icon: "⚗️", name: "Elixir de Fúria", desc: "+30% de ataque e +10% de crítico por 60s.", have: s.explore.elixirs },
  ];
  const buy = (k: "pot" | "big" | "elixir", n: number) => {
    if (store.buyExplore(k, n)) { sfx("coin"); toast.success("Comprado!"); } else toast.error("Ouro insuficiente");
  };
  return (
    <div className="xp-reward" onClick={onClose}>
      <div className="xp-shop" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start gap-3">
          <span className="xp-shop-npc"><MerchantArt /></span>
          <div className="min-w-0 flex-1">
            <p className="xp-eyebrow">Mercador do Acampamento</p>
            <h3 className="font-display text-lg font-bold">"Vai encarar o Imperador? Leve umas poções!"</h3>
            <p className="mt-1 text-sm text-[#ffd34d]">🪙 {fmt(s.gold)} de ouro</p>
          </div>
          <button className="xp-link" onClick={onClose}>Fechar</button>
        </div>
        <div className="adv-seg mt-3">
          <button className={tab === "shop" ? "on" : ""} onClick={() => setTab("shop")}>🛒 Mercador</button>
          <button className={tab === "alchemy" ? "on" : ""} onClick={() => setTab("alchemy")}>⚗️ Alquimia</button>
        </div>
        {tab === "alchemy" ? <AlchemyPane store={store} /> : (
        <div className="mt-4 space-y-2">
          {items.map((it) => {
            const p = store.exploreShopPrice(it.k);
            return (
              <div key={it.k} className="xp-shop-row">
                <span className="text-2xl">{it.icon}</span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold">{it.name} <small className="text-muted-foreground">· você tem {it.have}</small></p>
                  <p className="text-[11.5px] text-muted-foreground">{it.desc}</p>
                </div>
                <button className="xp-btn xp-btn-gold" disabled={s.gold < p} onClick={() => buy(it.k, 1)}>1 · 🪙{fmt(p)}</button>
                <button className="xp-btn xp-btn-dark" disabled={s.gold < p * 10} onClick={() => buy(it.k, 10)}>10 · 🪙{fmt(p * 10)}</button>
              </div>
            );
          })}
        </div>)}
      </div>
    </div>
  );
}

/** efeitos visuais das habilidades e dos ataques do chefe */
function FxView({ f, now }: { f: Fx; now: number }) {
  const p = Math.min(1, (now - f.at) / f.dur);
  const st = { ["--c" as string]: f.color, ["--p" as string]: p } as React.CSSProperties;
  if ((f.kind === "beam" || f.kind === "fire" || f.kind === "drain" || f.kind === "shot" || f.kind === "slash") && f.x2 != null) {
    const len = Math.hypot(f.x2 - f.x, (f.y2 ?? f.y) - f.y);
    const ang = Math.atan2((f.y2 ?? f.y) - f.y, f.x2 - f.x);
    if (f.kind === "slash") return <span className="xfx xfx-slash" style={{ ...st, left: f.x2 - 50, top: (f.y2 ?? f.y) - 50 }} />;
    return (
      <span className={`xfx xfx-${f.kind}`} style={{ ...st, left: f.x, top: f.y, width: len, transform: `rotate(${ang}rad)` }}>
        <i style={{ left: `${p * 100}%` }} />
      </span>
    );
  }
  if (f.kind === "breath" && f.x2 != null) {
    const len = Math.hypot(f.x2 - f.x, (f.y2 ?? f.y) - f.y);
    const ang = Math.atan2((f.y2 ?? f.y) - f.y, f.x2 - f.x);
    return <span className="xfx xfx-breath" style={{ ...st, left: f.x, top: f.y - (f.r ?? 60), width: len, height: (f.r ?? 60) * 2, transform: `rotate(${ang}rad)` }} />;
  }
  if (f.kind === "cow" && f.x2 != null) {
    return (
      <span className="xfx xfx-cow" style={{ ...st, left: f.x - (f.r ?? 200) + p * (f.r ?? 200) * 2, top: f.y - 40 }}>
        <CowArt />
      </span>
    );
  }
  const r = f.r ?? (f.kind === "heal" || f.kind === "buff" || f.kind === "shield" ? 70 : f.kind === "move" ? 18 : f.kind === "claw" ? 40 : 60);
  return <span className={`xfx xfx-${f.kind}`} style={{ ...st, left: f.x - r, top: f.y - r, width: r * 2, height: r * 2 }} />;
}

function xpNeed(lvl: number) {
  return Math.round(30 * Math.pow(1.16, lvl - 1));
}

/** caixa do monstro na tela: os monstros 3D ocupam a figura inteira (no modo 3D nada pode sair da caixa) */
function monBox(mo: Mon): React.CSSProperties {
  const R = REAL_MONS[mo.kind];
  if (R) {
    const s = R.s * (mo.leader ? 1.35 : mo.elite ? 1.15 : 1), w = 285 * s, h = 255 * s;
    return { left: mo.x - w / 2, top: mo.y - h + 42 * s, width: w, height: h };
  }
  return { left: mo.x - (mo.leader ? 45 : mo.elite ? 30 : 23), top: mo.y - (mo.leader ? 90 : mo.elite ? 60 : 46) };
}
function makeMon(id: number, spot: number, sp: ExploreSpot, best: number): Mon {
  const p = spawnPoint(sp);
  const b = exploreMonster(sp, best);
  const [c1, c2] = MON_COLORS[b.kind];
  return { id, spot, x: p.x, y: p.y, hp: b.hp, max: b.max, atk: b.atk, lvl: b.lvl, elite: b.elite, kind: b.kind, c1, c2, dead: 0, cd: 1, aggro: false, hitAt: 0, face: 1, stun: 0, curse: 0, atkAt: 0 };
}



function fmtDur(ms: number) {
  const m = Math.floor(ms / 60000);
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)}h${String(m % 60).padStart(2, "0")}`;
}

function BoxModal({ store, onClose }: { store: ReturnType<typeof useAdvStore>; onClose: () => void }) {
  const s = store.s;
  const [got, setGot] = useState<Item[]>([]);
  const open = (i: number) => {
    const r = store.openLeaderBox(i);
    if (r === "full") return toast.error("Mochila cheia");
    if (!r) return;
    sfx(r.some((x) => x.r >= 5) ? "legend" : "chest");
    setGot(r);
  };
  return (
    <div className="xp-reward" onClick={onClose}>
      <div className="xp-shop" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start gap-3">
          <span className="text-4xl">📦</span>
          <div className="min-w-0 flex-1">
            <p className="xp-eyebrow">Caixas do Líder</p>
            <h3 className="font-display text-lg font-bold">Cada caixa traz 2 itens — cada um com 50% de chance de vir com ⚖️ (negociável no Mercado)</h3>
          </div>
          <button className="xp-link" onClick={onClose}>Fechar</button>
        </div>
        <div className="mt-4 space-y-2">
          {EXPLORE_MAPS.flatMap((M) => spotsFor(M.id).map((sp, i) => ({ M, sp, idx: (M.id - 1) * 6 + i }))).filter((x) => x.M.id === 1 || (s.explore.boxes[x.idx] ?? 0) > 0).map(({ M, sp, idx }) => (
            <div key={idx} className="xp-shop-row" style={{ ["--g" as string]: sp.ground }}>
              <span className="xp-box-ic" style={{ background: sp.ground }}>📦</span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold">Caixa do Líder · {sp.name} <small className="text-muted-foreground">({M.icon} {M.name})</small></p>
                <p className="text-[11.5px] text-muted-foreground">Você tem {s.explore.boxes[idx] ?? 0} · mapas e spots mais difíceis dão itens melhores</p>
              </div>
              <button className="xp-btn xp-btn-gold" disabled={!s.explore.boxes[idx]} onClick={() => open(idx)}>Abrir</button>
            </div>
          ))}
        </div>
        {got.length > 0 && (
          <div className="mt-4 flex flex-wrap justify-center gap-3">
            {got.map((it) => (
              <div key={it.id} className="xp-reward-item" style={{ ["--rc" as string]: RARITIES[it.r].color }}>
                <ItemIcon it={it} size={52} />
                <b style={{ color: RARITIES[it.r].color }}>{it.name}</b>
                <small>{RARITIES[it.r].name}{it.trade ? " · ⚖️ negociável" : " · não negociável"}</small>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function MountModal({ store, onClose }: { store: ReturnType<typeof useAdvStore>; onClose: () => void }) {
  return (
    <div className="xp-reward" onClick={onClose}>
      <div className="xm-card" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start gap-3">
          <span className="text-3xl">🐎</span>
          <div className="min-w-0 flex-1">
            <p className="xp-eyebrow">Montarias</p>
            <h3 className="font-display text-lg font-bold">Montarias caem do Chefe Mundial (top 1: 25%) e às vezes dos Líderes dos spots</h3>
            <p className="text-[12px] text-muted-foreground">Na Exploração você anda mais rápido montado (desce sozinho para lutar). O bônus de ataque e vida vale também na Aventura e na Arena.</p>
          </div>
          <button className="xp-link" onClick={onClose}>Fechar</button>
        </div>
        <div className="mt-4"><MountList store={store} /></div>
      </div>
    </div>
  );
}

/** Ferramentas do desenvolvedor: só aparece para o dono e GMs */
function DevModal({ store, hero, gm, setGm, onClose, mapId }: {
  store: ReturnType<typeof useAdvStore>; hero: HeroId; gm: { on: boolean; god: boolean; mult: number }; mapId: number;
  setGm: (g: { on: boolean; god: boolean; mult: number }) => void; onClose: () => void;
}) {
  const s = store.s;
  const [slot, setSlot] = useState<Slot>("weapon");
  const [r, setR] = useState(7);
  const [lvl, setLvl] = useState(Math.max(10, s.best + 20));
  const [plus, setPlus] = useState(15);
  const [trade, setTrade] = useState(false);
  const [ex, setEx] = useState(true);
  const [cls, setCls] = useState<HeroId>(hero);
  const [last, setLast] = useState<Item | null>(null);
  const make = (sl: Slot = slot) => store.gmItem({ slot: sl, r, lvl, cls: sl === "weapon" ? cls : undefined, plus, trade, ex: ex || r > NORMAL_MAX_R });
  return (
    <div className="xp-reward" onClick={onClose}>
      <div className="xm-card xdev" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start gap-3">
          <Code2 className="h-7 w-7 text-[#22d3ee]" />
          <div className="min-w-0 flex-1">
            <p className="xp-eyebrow" style={{ color: "#22d3ee" }}>Modo desenvolvedor · só dono e GM</p>
            <h3 className="font-display text-lg font-bold">Criar itens, equipar e ligar o personagem GM</h3>
          </div>
          <button className="xp-link" onClick={onClose}>Fechar</button>
        </div>

        <div className="xdev-box mt-4">
          <p className="xp-eyebrow">Personagem GM</p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <button className={`xp-btn ${gm.on ? "xp-btn-gold" : "xp-btn-dark"}`} onClick={() => setGm({ ...gm, on: !gm.on })}>{gm.on ? "GM LIGADO" : "Ligar GM"}</button>
            <label className="xdev-lbl">Força ×
              <select className="xm-sel" value={gm.mult} onChange={(e) => setGm({ ...gm, mult: Number(e.target.value) })}>
                {[5, 10, 20, 50, 100].map((x) => <option key={x} value={x}>{x}</option>)}
              </select>
            </label>
            <span className="xdev-lbl text-[#22d3ee]">♾️ Imortal sempre que o GM estiver ligado</span>
          </div>
          <p className="mt-1 text-[11px] text-muted-foreground">Imortal (não toma dano nem morre), ataque, vida e defesa multiplicados, anda 50% mais rápido e aparece com a tag <b className="xp-gm-tag">GM</b> para todos. O dano no Chefe Mundial continua limitado pelo servidor (0,25% da vida por golpe), então dá para tankar sem matar ele sozinho.</p>
        </div>

        <div className="xdev-box mt-3">
          <p className="xp-eyebrow">Chefe do GM (só você e GMs podem invocar)</p>
          <p className="mt-1 text-[12px]">Invoca o <b>{GM_BOSS_NAME[mapId]}</b> no meio do mapa <b>{mapById(mapId).name}</b>. Todos os jogadores do mapa são avisados. Derruba mais baús, com itens de grau alto e a maioria ⚖️ negociável.</p>
          <button className="xp-btn xp-btn-gold mt-2" onClick={async () => {
            const { data, error } = await supabase.rpc("gm_boss_summon" as never, { p_map: mapId } as never);
            if (error) return toast.error("Sem permissão para invocar");
            const b = data as unknown as Boss | null;
            if (b?.alive) { toast.success(`${GM_BOSS_NAME[mapId]} invocado! (${fmt(b.max_hp)} de vida)`); onClose(); }
          }}>✨ Invocar {GM_BOSS_NAME[mapId]}</button>
        </div>

        <div className="xdev-box mt-3">
          <p className="xp-eyebrow">Sala Secreta (só você e GMs podem abrir)</p>
          <p className="mt-1 text-[12px]">Abre um <b>portal no acampamento</b> do mapa <b>{mapById(mapId).name}</b> que leva para a Sala Secreta. Lá dentro fica o <b>{SECRET_BOSS_NAME[mapId]}</b>: cada jogador que ajudar a derrotar tem <b>5% de chance</b> de ganhar a <b>Caixa da Samy</b> (heroína especial), além dos baús.</p>
          <button className="xp-btn xp-btn-gold mt-2" onClick={async () => {
            const { data, error } = await supabase.rpc("gm_secret_open" as never, { p_map: mapId } as never);
            if (error) return toast.error("Sem permissão para abrir a Sala Secreta");
            const b = data as unknown as Boss | null;
            if (b?.alive) { toast.success(`Sala Secreta aberta! ${SECRET_BOSS_NAME[mapId]} com ${fmt(b.max_hp)} de vida.`); onClose(); }
          }}>🔮 Abrir Sala Secreta</button>
        </div>

        <div className="xdev-box mt-3">
          <p className="xp-eyebrow">Criar item (qualquer item do jogo)</p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <select className="xm-sel" value={slot} onChange={(e) => setSlot(e.target.value as Slot)}>{SLOTS.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}</select>
            {slot === "weapon" && <select className="xm-sel" value={cls} onChange={(e) => setCls(e.target.value as HeroId)}>{HERO_IDS.map((h) => <option key={h} value={h}>Arma de {HEROES[h].name}</option>)}</select>}
            <select className="xm-sel" value={r} onChange={(e) => setR(Number(e.target.value))} style={{ color: RARITIES[r].color }}>{RARITIES.map((x, i) => <option key={i} value={i}>{x.name}</option>)}</select>
            <label className="xdev-lbl">Nível <input className="xdev-num" type="number" min={1} max={999} value={lvl} onChange={(e) => setLvl(Math.max(1, Number(e.target.value) || 1))} /></label>
            <label className="xdev-lbl">+ <input className="xdev-num" type="number" min={0} max={MAX_PLUS} value={plus} onChange={(e) => setPlus(Number(e.target.value) || 0)} /></label>
            <label className="xdev-lbl"><input type="checkbox" checked={ex} onChange={(e) => setEx(e.target.checked)} /> Exclusivo</label>
            <label className="xdev-lbl"><input type="checkbox" checked={trade} onChange={(e) => setTrade(e.target.checked)} /> ⚖️ Negociável</label>
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            <button className="xp-btn xp-btn-gold" onClick={() => { const it = make(); if (store.gmEquip(hero, it)) { setLast(it); toast.success(`Equipado em ${HEROES[hero].name}: ${it.name}`); } }}>Criar e equipar em {HEROES[hero].name}</button>
            <button className="xp-btn xp-btn-dark" onClick={() => { const it = make(); if (store.gmAdd(it)) { setLast(it); toast.success(`Na mochila: ${it.name}`); } else toast.error("Mochila cheia"); }}>Criar na mochila</button>
            <button className="xp-btn xp-btn-dark" onClick={() => { for (const x of SLOTS) store.gmEquip(hero, make(x.id)); toast.success(`Conjunto completo ${RARITIES[r].name} +${plus} equipado em ${HEROES[hero].name}`); }}>Conjunto completo (7) e equipar</button>
          </div>
          {last && <div className="mt-2 flex items-center gap-2 text-[12px]"><ItemIcon it={last} size={30} /><span style={{ color: RARITIES[last.r].color }}>{last.name} +{last.plus}</span></div>}
        </div>

        <DevCatalog store={store} defHero={hero} />

        <div className="xdev-box mt-3">
          <p className="xp-eyebrow">Pets — clique para equipar (já com 5 estrelas)</p>
          <div className="xdev-pets mt-2">
            {PETS.map((p) => (
              <button key={p.id} className={`xdev-pet ${s.pets.active === p.id ? "is-on" : ""}`} style={{ ["--rc" as string]: PET_RARITIES[p.r].color }} onClick={() => { store.gmPet(p.id); sfx("buff"); toast.success(`Pet equipado: ${p.name}`); }} title={p.desc}>
                <PetSprite species={p.species} size={46} />
                <b style={{ color: PET_RARITIES[p.r].color }}>{p.name}</b>
                <small>{PET_RARITIES[p.r].name}{p.special ? " · especial" : ""}</small>
              </button>
            ))}
            <button className={`xdev-pet ${!s.pets.active ? "is-on" : ""}`} onClick={() => { store.setPet(null); toast("Sem pet"); }}>
              <span className="text-2xl">✖</span><b>Sem pet</b>
            </button>
          </div>
        </div>

        <div className="xdev-box mt-3">
          <p className="xp-eyebrow">Montarias — clique para equipar</p>
          <div className="xdev-pets mt-2">
            {MOUNTS.map((mt) => (
              <button key={mt.id} className={`xdev-pet ${s.mounts.active === mt.id ? "is-on" : ""}`} style={{ ["--rc" as string]: RARITIES[mt.r].color }} onClick={() => { store.gmMount(mt.id); sfx("buff"); toast.success(`Montaria equipada: ${mt.name}`); }}>
                <MountSprite id={mt.id} size={70} />
                <b style={{ color: RARITIES[mt.r].color }}>{mt.name}</b>
                <small>+{mt.speed}% vel.</small>
              </button>
            ))}
            <button className={`xdev-pet ${!s.mounts.active ? "is-on" : ""}`} onClick={() => { store.setMount(null); toast("Sem montaria"); }}>
              <span className="text-2xl">✖</span><b>A pé</b>
            </button>
          </div>
        </div>

        <div className="xdev-box mt-3">
          <p className="xp-eyebrow">Recursos</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button className="xp-btn xp-btn-dark" onClick={() => { store.gmGold(1_000_000); toast.success("+1M de ouro"); }}>+1M ouro</button>
            <button className="xp-btn xp-btn-dark" onClick={() => { store.gmPotions(100); toast.success("+100 poções"); }}>+100 poções</button>
            <button className="xp-btn xp-btn-dark" onClick={() => { store.gmAllMounts(); toast.success("Todas as montarias liberadas"); }}>Todas as montarias</button>
            <button className="xp-btn xp-btn-dark" onClick={() => { store.gmAllPets(); toast.success("Todos os pets com estrelas máximas"); }}>Todos os pets</button>
            <button className="xp-btn xp-btn-dark" onClick={() => { store.gmUnlockHeroes(); toast.success("Todos os heróis liberados"); }}>Liberar todos os heróis</button>
            <button className="xp-btn xp-btn-dark" onClick={() => { s.explore.boxes = s.explore.boxes.map((b) => b + 5); store.emit(); toast.success("+5 Caixas do Líder de cada spot"); }}>+5 Caixas do Líder</button>
          </div>
        </div>
      </div>
    </div>
  );
}

/** janela para arrumar o personagem (o mesmo menu da Aventura: heróis, mochila, pets, cubo…) */
function CharModal({ store, tab, onTab }: { store: ReturnType<typeof useAdvStore>; tab: AdvTab; onTab: (t: AdvTab | null) => void }) {
  return (
    <div className="xp-reward" onClick={() => onTab(null)}>
      <div className="xc-card" onClick={(e) => e.stopPropagation()}>
        <div className="mb-2 flex items-center justify-between">
          <p className="xp-eyebrow">Arrumar personagem · equipamentos, mochila, pets e montarias</p>
          <button className="xp-link" onClick={() => onTab(null)}>Fechar</button>
        </div>
        <LissAdventurePanel store={store} tab={tab} onTab={(t) => onTab(t ?? null)} inline />
      </div>
    </div>
  );
}

/** catálogo do desenvolvedor: todos os tipos de item em todas as raridades, clique para equipar */
function DevCatalog({ store, defHero }: { store: ReturnType<typeof useAdvStore>; defHero: HeroId }) {
  const s = store.s;
  const [h, setH] = useState<HeroId>(defHero);
  const [lvl, setLvl] = useState(Math.max(10, s.best + 20));
  const [plus, setPlus] = useState(15);
  const [toBag, setToBag] = useState(false);
  const [trade, setTrade] = useState(false);
  const [seed, setSeed] = useState(0);
  const grid = useMemo(() => SLOTS.map((sl) => RARITIES.map((_, r) => store.gmItem({ slot: sl.id, r, lvl, cls: sl.id === "weapon" ? h : undefined, plus, trade, ex: r > NORMAL_MAX_R }))), [h, lvl, plus, trade, seed]); // eslint-disable-line react-hooks/exhaustive-deps
  const owned = HERO_IDS.filter((x) => s.heroes[x].owned);
  const pick = (it: Item) => {
    const copy: Item = { ...it, id: Math.random().toString(36).slice(2, 10) };
    if (toBag) { if (store.gmAdd(copy)) toast.success(`Na mochila: ${copy.name}`); else toast.error("Mochila cheia"); }
    else if (store.gmEquip(h, copy)) { sfx("item"); toast.success(`${HEROES[h].name} equipou ${copy.name}`); }
  };
  return (
    <div className="xdev-box mt-3">
      <p className="xp-eyebrow">Catálogo: todos os itens em todas as raridades</p>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <select className="xm-sel" value={h} onChange={(e) => setH(e.target.value as HeroId)}>{owned.map((x) => <option key={x} value={x}>{HEROES[x].name}</option>)}</select>
        <label className="xdev-lbl">Nível <input className="xdev-num" type="number" min={1} max={999} value={lvl} onChange={(e) => setLvl(Math.max(1, Number(e.target.value) || 1))} /></label>
        <label className="xdev-lbl">+ <input className="xdev-num" type="number" min={0} max={MAX_PLUS} value={plus} onChange={(e) => setPlus(Math.max(0, Math.min(MAX_PLUS, Number(e.target.value) || 0)))} /></label>
        <label className="xdev-lbl"><input type="checkbox" checked={trade} onChange={(e) => setTrade(e.target.checked)} /> ⚖️</label>
        <div className="adv-seg">
          <button className={!toBag ? "on" : ""} onClick={() => setToBag(false)}>Clique = equipar</button>
          <button className={toBag ? "on" : ""} onClick={() => setToBag(true)}>Clique = mochila</button>
        </div>
        <button className="xp-link" onClick={() => setSeed((x) => x + 1)}>🎲 outros modelos</button>
      </div>
      <div className="xdev-wrap mt-2">
      <div className="xdev-cat">
        <div className="xdev-cat-row xdev-cat-head">
          <span />
          {RARITIES.map((r, i) => <b key={i} style={{ color: r.color }} title={r.name}>{r.name.slice(0, 4)}</b>)}
        </div>
        {grid.map((row, i) => (
          <div key={SLOTS[i].id} className="xdev-cat-row">
            <span className="text-[11px] font-bold">{SLOTS[i].label}</span>
            {row.map((it) => (
              <span key={it.r} title={`${it.name} — ${RARITIES[it.r].name}`}>
                <ItemTile it={it} onClick={() => pick(it)} active={s.heroes[h].eq[it.slot]?.r === it.r && s.heroes[h].eq[it.slot]?.name === it.name} />
              </span>
            ))}
          </div>
        ))}
      </div>
      <DevPreview store={store} h={h} />
      </div>
      <p className="mt-1 text-[10.5px] text-muted-foreground">Para arrumar a mochila use os botões Herói / Mochila / Pets do mapa.</p>
    </div>
  );
}

/** boneco do herói com o que está equipado agora (atualiza na hora) */
function DevPreview({ store, h }: { store: ReturnType<typeof useAdvStore>; h: HeroId }) {
  const s = store.s;
  const st = heroStats(s, h);
  const lk = lookOf(s, h);
  const pet = petById(s.pets.active);
  const mt = mountById(s.mounts.active);
  const slot = (x: (typeof SLOTS)[number]) => (
    <div key={x.id} className="mir-slot">
      <ItemTile it={s.heroes[h].eq[x.id]} empty={x.id} onClick={() => { if (s.heroes[h].eq[x.id] && store.unequip(h, x.id)) toast("Tirado para a mochila"); }} />
      <span className="mir-slot-lbl">{x.label}</span>
    </div>
  );
  return (
    <div className="mir-char xdev-prev" style={{ ["--hc" as string]: HEROES[h].color }}>
      <div className="mir-char-head">
        <div className="min-w-0">
          <p className="mir-name" style={{ color: HEROES[h].color }}>{HEROES[h].name}</p>
          <p className="mir-cls">{HEROES[h].cls} · Nv {s.lvl}</p>
        </div>
        <div className="mir-cp"><small>Poder de Combate</small><b>{fmt(st.power)}</b></div>
      </div>
      <div className="mir-doll">
        <div className="mir-col">{SLOTS.slice(0, 4).map(slot)}</div>
        <div className="mir-fig">
          <span className="mir-aura" />
          {mt && <span className="xdev-prev-mount"><MountSprite id={mt.id} size={120} /></span>}
          <div className="mir-fig-in" style={mt ? { marginBottom: 46 } : undefined}><HeroSprite id={h} pose="idle" weapon={lk.weapon} wr={lk.wr} look={lk.look} /></div>
          {pet && <span className="xi-pet" title={pet.name}><PetSprite species={pet.species} size={36} /></span>}
        </div>
        <div className="mir-col">{SLOTS.slice(4).map(slot)}</div>
      </div>
      <div className="mir-stats">
        <span>⚔ Ataque <b>{fmt(st.atk)}</b></span>
        <span>❤ Vida <b>{fmt(st.hp)}</b></span>
        <span>🛡 Defesa <b>{fmt(st.def)}</b></span>
        <span>✦ Crítico <b>{st.crit.toFixed(0)}%</b></span>
      </div>
      <p className="text-center text-[10.5px] text-muted-foreground">{pet ? `Pet: ${pet.name}` : "Sem pet"} · {mt ? `Montaria: ${mt.name}` : "A pé"} · clique num item para tirar</p>
    </div>
  );
}

function AlchemyPane({ store }: { store: ReturnType<typeof useAdvStore> }) {
  const s = store.s;
  return (
    <div className="mt-4 space-y-2">
      <div className="flex flex-wrap gap-1">
        {(Object.keys(MATS) as MatKind[]).map((k) => (
          <span key={k} className="xp-mat" style={{ ["--c" as string]: MATS[k].color }}>{MATS[k].icon} {MATS[k].name} <b>{s.explore.mats[k] ?? 0}</b></span>
        ))}
      </div>
      {RECIPES.map((r) => {
        const ok = store.canCraft(r);
        return (
          <div key={r.id} className="xp-shop-row">
            <span className="text-2xl">{r.icon}</span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold">{r.name}</p>
              <p className="text-[11.5px] text-muted-foreground">{r.desc} · precisa: {(Object.entries(r.need) as [MatKind, number][]).map(([k, v]) => `${v} ${MATS[k].icon}`).join(" + ")}</p>
            </div>
            <button className="xp-btn xp-btn-gold" disabled={!ok} onClick={() => { if (store.craft(r.id)) { sfx("cube"); toast.success(`Criou: ${r.name}`); } }}>Criar</button>
          </div>
        );
      })}
    </div>
  );
}

/** baú colorido que cai no chão quando um chefe morre */
function LootChestArt({ color, gm }: { color: string; gm?: boolean }) {
  return (
    <svg viewBox="0 0 44 40" width="44" height="40" className={`xlc ${gm ? "is-gm" : ""}`} aria-hidden>
      <ellipse cx="22" cy="37" rx="16" ry="3" fill="#000" opacity=".4" />
      <rect x="5" y="16" width="34" height="20" rx="3" fill={color} />
      <rect x="5" y="16" width="34" height="20" rx="3" fill="#000" opacity=".25" />
      <path d="M5 18 Q22 2 39 18 Z" fill={color} />
      <path d="M5 18 Q22 6 39 18" stroke="#fff" strokeOpacity=".5" strokeWidth="1.5" fill="none" />
      <rect x="19" y="12" width="6" height="24" fill="#3a2a1a" opacity=".55" />
      <rect x="18" y="20" width="8" height="8" rx="1.5" fill="#fde047" stroke="#7a5410" strokeWidth="1" />
      <path d="M8 22 h28" stroke="#fff" strokeOpacity=".25" />
      {gm && <path d="M22 0 l2 5 l5 1 l-4 3 l1 5 l-4 -3 l-4 3 l1 -5 l-4 -3 l5 -1z" fill="#fde047" />}
    </svg>
  );
}
