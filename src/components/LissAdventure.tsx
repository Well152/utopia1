import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { toast } from "sonner";
import { Backpack, Coins, FlaskConical, Map as MapIcon, Pause, Play, Store, Swords, X, Sparkles, Trophy, Users, Volume2, VolumeX, Repeat, Repeat1, Hammer, Music, Box, PawPrint, Anvil, Scale, Shield, ScrollText, Megaphone } from "lucide-react";
import { sfx, isMuted, setMuted, onMuteChange, unlockAudio, isMusicOn, setMusic, setMusicMood } from "@/game/sfx";
import type { LissPose } from "@/components/LissCharacter";
import { useLissCtx, useUtaBrain } from "@/components/MascotAssistant";
import { LissAdventurePanel, type AdvTab } from "@/components/LissAdventurePanel";
import { SOURCE_LABEL, shiftFeedQueue, useFeed, type FeedRow } from "@/game/feed";
import { isVoiceOn, onVoiceChange, openVoicePicker, speak, voiceStyleInfo } from "@/game/voice";
import {
  CRAFT_MATS, giftLabel, type CraftMat, type GiftRow, HEROES, HERO_IDS, KILLS_PER_STAGE, RARITIES, fmt, pointsLeft, recPower, heroStats, monsterFor, scenarioFor, scenarioIndex, useAdvStore, xpReq,
  type HeroId, type Monster, type Stats,
} from "@/game/adventure";
import { MonsterSprite, decoTile, groundTile } from "@/game/sprites";
import { HeroSprite, lookOf } from "@/game/heroes";
import { ChestArt, ItemIcon } from "@/game/ItemArt";
import { PetSprite } from "@/game/pets";
import { BAG_SIZE, CHESTS, CHEST_ORDER, PET_RARITIES, petById, petPower, type ChestKind, type Item } from "@/game/adventure";

type Float = { id: number; x: number; y: number; text: string; cls: string };
type Fx = { id: number; kind: string; x: number; y: number; w?: number; dur: number };
type Phase = "walk" | "fight" | "dying" | "dead";
type Drop = { id: number; kind: "gold" | "item" | "chest"; x: number; gold?: number; it?: Item; chest?: ChestKind; big?: boolean; dx: number };
type Pickup = { id: number; it?: Item; gold?: number; chest?: ChestKind; full?: boolean };
type HeroRt = { acc: number; cds: number[]; pose: LissPose; lock: number; buff: number };

const GAP = 44;

/**
 * Aventura (estilo Taskbar Hero): um grupo de heróis anda sozinho, enfrenta monstros,
 * usa habilidades com efeitos, ganha ouro, XP e equipamentos.
 */
export function LissAdventure({ className = "", big = false }: { className?: string; big?: boolean }) {
  const ctx = useLissCtx();
  if (!ctx || !ctx.enabled) return null;
  return <AdventureInner className={className} big={big} />;
}

function AdventureInner({ className, big }: { className: string; big: boolean }) {
  const ctx = useLissCtx()!;
  const name = ctx.name ?? "Liss";
  const brain = useUtaBrain(ctx);
  const store = useAdvStore(ctx.userId ?? "anon");
  const s = store.s;
  const lineup = store.lineup;

  const stats = useMemo(() => {
    const o = {} as Record<HeroId, Stats>;
    for (const h of Object.keys(s.heroes) as HeroId[]) o[h] = heroStats(s, h);
    return o;
  }, [store.ver]); // eslint-disable-line react-hooks/exhaustive-deps
  const statsRef = useRef(stats);
  statsRef.current = stats;
  const lineupRef = useRef(lineup);
  lineupRef.current = lineup;

  const stage = useRef<HTMLDivElement>(null);
  const far = useRef<HTMLDivElement>(null);
  const near = useRef<HTMLDivElement>(null);
  const monEl = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(800);

  const c = useRef({
    phase: "walk" as Phase,
    m: null as Monster | null,
    mx: 9999,
    mAcc: 0,
    stun: 0,
    timer: 0,
    scroll: 0,
    hitFlash: 0,
    shield: 0,
    bless: 0,
    curse: 0,
    curseMult: 1.25,
    cheer: 0,
    nineUsed: false,
    rage: false,
    bossIn: 0,
    petT: 0,
    petRevived: false,
    mHits: 0,
    lunge: 0,
    warn: false, // o golpe em área do Chefe do Mapa vem no próximo ataque
    guard: false, // o jogador apertou Defender a tempo
    combo: 0,
    comboT: 0,
    lastTap: 0,
    hero: {} as Partial<Record<HeroId, HeroRt>>,
  });
  const rt = (h: HeroId): HeroRt => {
    const cc = c.current;
    if (!cc.hero[h]) cc.hero[h] = { acc: Math.random() * 0.5, cds: HEROES[h].skills.map((_, i) => -2 - i * 3), pose: "walk", lock: 0, buff: 0 };
    return cc.hero[h]!;
  };

  const [, setFrame] = useState(0);
  const [floats, setFloats] = useState<Float[]>([]);
  const drops = useRef<Drop[]>([]);
  const [dropList, setDropList] = useState<Drop[]>([]);
  const [pickups, setPickups] = useState<Pickup[]>([]);
  const [opening, setOpening] = useState<{ id: number; k: ChestKind; it: Item } | null>(null);
  const openAllRef = useRef<number | null>(null);

  /** abre um baú ali no jogo (estilo Taskbar Hero) */
  const openChestHere = useCallback(
    (k: ChestKind) => {
      unlockAudio();
      if (store.s.inv.length >= store.bagMax) {
        toast.error("Mochila cheia! Venda alguns itens antes de abrir baús.");
        return false;
      }
      const it = store.openChest(k);
      if (!it) return false;
      const id = ++fid.current;
      sfx("chestShake");
      setOpening({ id, k, it });
      setTimeout(() => {
        sfx(it.r >= 4 ? "legend" : "chest");
        setPickups((p) => [...p.slice(-2), { id, it }]);
        setTimeout(() => setPickups((p) => p.filter((x) => x.id !== id)), 3200);
      }, 450);
      setTimeout(() => setOpening((o) => (o?.id === id ? null : o)), 1500);
      return true;
    },
    [store],
  );
  const openAll = () => {
    if (openAllRef.current) return;
    openAllRef.current = window.setInterval(() => {
      const k = ([...CHEST_ORDER, "g"] as ChestKind[]).find((x) => (store.s.chests[x] ?? 0) > 0);
      if (!k || !openChestHere(k)) {
        if (openAllRef.current) clearInterval(openAllRef.current);
        openAllRef.current = null;
      }
    }, 650);
  };
  useEffect(() => () => { if (openAllRef.current) clearInterval(openAllRef.current); }, []);
  const [fx, setFx] = useState<Fx[]>([]);
  const [shake, setShake] = useState(false);
  const [muted, setMutedS] = useState(isMuted());
  const [music, setMusicS] = useState(isMusicOn());
  useEffect(() => onMuteChange(() => { setMutedS(isMuted()); setMusicS(isMusicOn()); }), []);
  const [banner, setBanner] = useState<{ text: string; sub?: string; boss?: boolean } | null>(null);
  const [paused, setPaused] = useState(false);
  const pausedRef = useRef(false);
  pausedRef.current = paused || store.taken;
  const [panel, setPanel] = useState<AdvTab | null>(big ? "gear" : null);
  // versão grande: a faixa do jogo é ampliada (mesmo jogo, tudo maior)
  const wrap = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  useEffect(() => {
    if (!big || !wrap.current) return;
    const el = wrap.current;
    const ro = new ResizeObserver(() => setScale(Math.max(1, Math.min(2.4, el.clientWidth / 560))));
    ro.observe(el);
    setScale(Math.max(1, Math.min(2.4, el.clientWidth / 560)));
    return () => ro.disconnect();
  }, [big]);
  const [line, setLine] = useState<string | null>(null);
  const [voiceOn, setVoiceOn] = useState(isVoiceOn());
  const [, setVoiceTick] = useState(0);
  useEffect(() => onVoiceChange((v) => { setVoiceOn(v); setVoiceTick((n) => n + 1); }) as () => void, []);
  const voiceIcon = !voiceOn ? "🔇" : voiceStyleInfo().emoji;
  const voiceTitle = `Voz da Liss: ${voiceOn ? voiceStyleInfo().name : "desligada"} — clique para escolher`;
  useEffect(() => { if (line) speak(line); }, [line]);
  const [menu, setMenu] = useState(false);
  const fid = useRef(0);

  const sc = scenarioFor(s.stage);
  const scIdx = scenarioIndex(s.stage);

  const front = Math.max(150, Math.min(W * 0.34, 320));
  const heroX = (i: number) => front - i * GAP;

  const pose = useCallback((h: HeroId, p: LissPose, lockMs = 0) => {
    const r = rt(h);
    const now = performance.now();
    if (!lockMs && now < r.lock) return;
    r.pose = p;
    if (lockMs) r.lock = now + lockMs;
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const float = useCallback((x: number, y: number, text: string, cls: string) => {
    const id = ++fid.current;
    setFloats((f) => [...f.slice(-14), { id, x, y, text, cls }]);
    setTimeout(() => setFloats((f) => f.filter((v) => v.id !== id)), 1000);
  }, []);

  const effect = useCallback((kind: string, x: number, y: number, dur = 700, w?: number) => {
    const id = ++fid.current;
    setFx((f) => [...f.slice(-20), { id, kind, x, y, w, dur }]);
    setTimeout(() => setFx((f) => f.filter((v) => v.id !== id)), dur);
  }, []);

  const showBanner = useCallback((text: string, sub?: string, boss?: boolean) => {
    setBanner({ text, sub, boss });
    setTimeout(() => setBanner(null), 2200);
  }, []);

  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setW(el.clientWidth));
    ro.observe(el);
    setW(el.clientWidth);
    return () => ro.disconnect();
  }, []);

  // presentes do dono
  useEffect(() => {
    const on = (e: Event) => {
      const list = (e as CustomEvent<GiftRow[]>).detail ?? [];
      if (!list.length) return;
      sfx("legend");
      toast.success(list.length === 1 ? "Você recebeu um presente do dono! 🎁" : `Você recebeu ${list.length} presentes do dono! 🎁`, {
        description: list.slice(0, 4).map((g) => giftLabel(g.gift) + (g.note ? ` — “${g.note}”` : "")).join(" · ") + (list.length > 4 ? "…" : ""),
        duration: 9000,
      });
    };
    window.addEventListener("adv-gifts", on);
    return () => window.removeEventListener("adv-gifts", on);
  }, []);

  // ganhos offline + salvar
  useEffect(() => {
    let alive = true;
    store.ready.then(() => {
      if (!alive) return;
      const off = store.offline();
      if (off)
        setTimeout(
          () =>
            toast.success(`Enquanto você esteve fora (${off.mins} min), o grupo derrotou ${fmt(off.kills)} monstros`, {
              description: `+${fmt(off.gold)} de ouro · +${fmt(off.xp)} XP${off.up ? ` · subiu ${off.up} nível(is)` : ""}${off.items ? ` · ${off.items} item(ns) na mochila` : ""}`,
            }),
          1200,
        );
    });
    const save = () => store.persist();
    const leave = () => store.flush();
    const vis = () => {
      if (document.visibilityState === "hidden") store.flush();
    };
    window.addEventListener("beforeunload", leave);
    window.addEventListener("pagehide", leave);
    document.addEventListener("visibilitychange", vis);
    const iv = setInterval(save, 10000);
    return () => {
      alive = false;
      save();
      window.removeEventListener("beforeunload", leave);
      window.removeEventListener("pagehide", leave);
      document.removeEventListener("visibilitychange", vis);
      clearInterval(iv);
    };
  }, [store]);

  // falas da IA e bosses marcados no site
  useEffect(() => {
    let t: number | undefined;
    const sayIt = (text: string) => {
      setLine(text);
      speak(text);
      clearTimeout(t);
      t = window.setTimeout(() => setLine(null), 7000);
    };
    const onSay = (e: Event) => sayIt((e as CustomEvent<string>).detail);
    const onCheer = () => {
      store.guildChest();
      for (const h of lineupRef.current) pose(h, "happy", 1400);
      sayIt("Boss marcado! Ganhamos um Baú da Guilda 🎁 Abre lá na mochila!");
    };
    const hello = setTimeout(() => sayIt(brain.hello().text), 1800);
    window.addEventListener("uta-say", onSay);
    window.addEventListener("liss-cheer", onCheer);
    return () => {
      clearTimeout(hello);
      clearTimeout(t);
      window.removeEventListener("uta-say", onSay);
      window.removeEventListener("liss-cheer", onCheer);
    };
  }, [store, pose]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => setMusicMood(scIdx), [scIdx]);
  const lastSc = useRef(scIdx);
  useEffect(() => {
    if (lastSc.current !== scIdx) {
      lastSc.current = scIdx;
      showBanner(`${sc.emoji} ${sc.title}`, `Fase ${s.stage}`);
    }
  }, [scIdx, sc.emoji, sc.title, s.stage, showBanner]);

  /** toque no monstro: golpe extra do jogador. Combo de até 2x; no máximo 8 golpes por segundo. */
  const tap = useCallback(() => {
    const cc = c.current, now = performance.now(), m = cc.m;
    if (pausedRef.current || cc.phase !== "fight" || !m || m.hp <= 0 || now - cc.lastTap < 125) return;
    cc.lastTap = now;
    cc.combo = Math.min(50, cc.combo + 1);
    cc.comboT = 1.5;
    const atk = lineupRef.current.filter((h) => store.s.heroes[h].hp > 0).reduce((a, h) => a + statsRef.current[h].atk, 0);
    const dmg = Math.max(1, Math.round(atk * 0.06 * (1 + cc.combo / 50)));
    m.hp -= dmg;
    cc.hitFlash = now + 90;
    float(cc.mx + 4 + Math.random() * 24, 34 + Math.random() * 14, `👊${fmt(dmg)}`, "adv-f-tap");
    sfx("hit");
  }, [store, float]);
  const guard = useCallback(() => {
    const cc = c.current;
    if (!cc.warn || cc.guard || pausedRef.current) return;
    cc.guard = true;
    sfx("shield");
  }, []);
  // teclado: espaço ataca (ou defende, na hora do golpe em área)
  useEffect(() => {
    if (!big) return;
    const on = (e: KeyboardEvent) => {
      if (e.code !== "Space" || e.repeat) return;
      const t = e.target as HTMLElement | null;
      if (t?.closest("input,textarea,select,button,a,[contenteditable],[role=dialog]")) return;
      e.preventDefault();
      if (c.current.warn && !c.current.guard) guard();
      else tap();
    };
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  }, [big, tap, guard]);

  // ---------- motor ----------
  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    let lastFrame = 0;

    const geo = () => {
      const w = stage.current?.clientWidth ?? 800;
      const f = Math.max(150, Math.min(w * 0.34, 320));
      return { w, front: f, meet: f + 50 };
    };

    const spawn = () => {
      const cc = c.current;
      const boss = store.s.kills >= KILLS_PER_STAGE;
      const g = geo();
      const elite = !boss && Math.random() < 0.08;
      cc.m = monsterFor(store.s.stage, boss, elite);
      cc.mHits = 0;
      cc.warn = false;
      cc.guard = false;
      cc.curse = 0;
      cc.nineUsed = false;
      cc.rage = false;
      cc.petRevived = false;
      cc.mx = Math.min(g.w + 30, g.meet + 340);
      cc.phase = "walk";
      cc.mAcc = 0;
      cc.stun = 0;
      if (boss) {
        cc.bossIn = performance.now() + (cc.m.mapBoss ? 1800 : 1200);
        sfx("boss");
        if (cc.m.mapBoss) setTimeout(() => sfx("roar"), 500);
      }
      if (cc.m.mapBoss) showBanner(`👹 Chefe do Mapa: ${cc.m.name}`, `Fim de ${scenarioFor(store.s.stage).name}`, true);
      else if (boss) showBanner(`⚔️ Chefe: ${cc.m.name}`, `Fase ${store.s.stage}`, true);
      else if (elite) float(g.meet + 200, 30, "⭐ Elite!", "adv-f-crit");
    };

    const hit = (m: Monster, dmg0: number, x: number, y: number, cls: string, text?: string, who?: HeroId) => {
      const cursed = performance.now() < c.current.curse;
      const dmg = Math.round(dmg0 * (cursed ? c.current.curseMult : 1));
      if (cursed && text) text = `${text.replace(/[\d.,kMB]+$/, "")}${fmt(dmg)}`;
      m.hp -= dmg;
      if (who) store.record(who, dmg);
      c.current.hitFlash = performance.now() + 140;
      float(x, y, text ?? fmt(dmg), cls);
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const cc = c.current;
      const sv = store.s;
      const st = statsRef.current;
      const team = lineupRef.current;
      const g = geo();
      const xOf = (h: HeroId) => g.front - team.indexOf(h) * GAP;
      const alive = team.filter((h) => sv.heroes[h].hp > 0);
      for (const h of team) if (sv.heroes[h].hp > st[h].hp) sv.heroes[h].hp = st[h].hp;
      if (!cc.m) spawn();

      if (!pausedRef.current) {
        sv.rec.time += dt;
        store.tickDaily({ time: dt });
        if (cc.phase === "walk") {
          cc.scroll += 55 * dt;
          cc.mx -= 85 * dt;
          if (drops.current.length) {
            let changed = false;
            for (const d of drops.current) d.x -= 55 * dt;
            const got = drops.current.filter((d) => d.x <= g.front + 26);
            if (got.length) {
              drops.current = drops.current.filter((d) => d.x > g.front + 26);
              changed = true;
              for (const d of got) {
                const pid = ++fid.current;
                if (d.kind === "gold") {
                  float(g.front + 10, 30, `+${fmt(d.gold ?? 0)} 🪙`, "adv-f-gold");
                  sfx("coin");
                } else sfx(d.kind === "chest" ? "chest" : "item");
                if (d.kind === "gold") continue;
                else {
                  if (d.kind === "chest") effect("chestopen", g.front + 8, 40, 700);
                  const full = d.kind === "item" && store.s.inv.length >= store.bagMax;
                  setPickups((p) => [...p.slice(-2), { id: pid, it: d.it, chest: d.chest, full }]);
                  setTimeout(() => setPickups((p) => p.filter((x) => x.id !== pid)), 3200);
                }
              }
            }
            if (changed) setDropList([...drops.current]);
          }
          for (const h of alive) {
            sv.heroes[h].hp = Math.min(st[h].hp, sv.heroes[h].hp + st[h].hp * 0.07 * dt);
            pose(h, "walk");
          }
          if (cc.mx <= g.meet) {
            cc.mx = g.meet;
            cc.phase = "fight";
            for (const h of alive) pose(h, "idle");
          }
        } else if (cc.phase === "fight" && cc.m) {
          const m = cc.m;
          const mxC = cc.mx + 14;
          if (cc.combo && (cc.comboT -= dt) <= 0) cc.combo = 0;

          for (const h of alive) {
            if (m.hp <= 0) break;
            const r = rt(h);
            const mods = st[h].mods;
            const buffed = h === "kael" && now < r.buff;
            const blessed = now < cc.bless;
            const aspd = st[h].aspd * (buffed ? 1.7 : 1);
            const crit = st[h].crit + (buffed ? 25 : 0) + (now < cc.cheer ? 15 : 0);
            r.acc += dt * aspd;
            for (let i = 0; i < r.cds.length; i++) r.cds[i] += dt;
            const hx = xOf(h);

            if (r.acc >= 1) {
              r.acc -= 1;
              const isCrit = Math.random() * 100 < crit;
              let dmg = st[h].atk * (isCrit ? 2 : 1) * (0.9 + Math.random() * 0.2);
              if (buffed) dmg *= 1.2;
              if (blessed) dmg *= 1.25;
              const multi = h === "kael" && mods.flags.includes("multi") && Math.random() < 0.15;
              if (multi) dmg *= 3;
              dmg = Math.max(1, Math.round(dmg));
              if (h === "kael") {
                pose(h, r.pose === "shoot" ? "shoot2" : "shoot", 260);
                effect(buffed ? "arrow arrow-green" : "arrow", hx + 30, 58, 220, cc.mx - hx - 20);
                if (multi) {
                  effect("arrow", hx + 30, 50, 240, cc.mx - hx - 20);
                  effect("arrow", hx + 30, 66, 260, cc.mx - hx - 20);
                }
              } else if (h === "rubi") {
                pose(h, r.pose === "shoot" ? "shoot2" : "shoot", 200);
                effect("arrow arrow-bullet", hx + 30, 58, 160, cc.mx - hx - 20);
                setTimeout(() => effect("arrow arrow-bullet", hx + 26, 62, 160, c.current.mx - hx - 16), 90);
              } else if (h === "nyra" || h === "grigri") {
                pose(h, "cast", 320);
                effect(h === "grigri" ? "orb orb-void" : "orb", hx + 30, 52, 260, cc.mx - hx - 20);
              } else if (h === "sweet") {
                pose(h, r.pose === "attack" ? "attack2" : "attack", 200);
                effect("scratch", mxC - 4, 46, 260);
              } else {
                pose(h, r.pose === "attack" ? "attack2" : "attack", 260);
                if (isCrit) effect("slash", mxC - 6, 40, 300);
              }
              hit(m, dmg, mxC, 18, isCrit ? "adv-f-crit" : buffed ? "adv-f-poison" : "adv-f-dmg", multi ? `🌧️ ${fmt(dmg)}` : isCrit ? `${fmt(dmg)}!` : undefined, h);
              const melee = h !== "kael" && h !== "nyra" && h !== "grigri" && h !== "rubi";
              if (melee) sfx("swing");
              sfx(isCrit ? "crit" : h === "kael" ? "arrow" : h === "rubi" ? "shot" : h === "nyra" || h === "grigri" ? "magic" : "hit");
            }

            const sk = HEROES[h].skills;
            for (let i = 0; i < sk.length && m.hp > 0; i++) {
              if (r.cds[i] < Math.max(4, sk[i].cd - mods.cdr)) continue;
              r.cds[i] = 0;
              const atk = st[h].atk;
              if (h === "liss") {
                sfx("heal");
                pose(h, "cast", 700);
                effect("petals", mxC - 30, 0, 1100);
                hit(m, Math.round(atk * 2.5), mxC - 4, 4, "adv-f-skill", `🌸 ${fmt(atk * 2.5)}`, h);
                if (mods.flags.includes("bless")) {
                  cc.bless = now + 5000;
                  float(hx - 10, -4, "🌸 Bênção!", "adv-f-skill");
                }
                for (const o of alive) {
                  const heal = st[o].hp * (0.25 + mods.heal / 100);
                  sv.heroes[o].hp = Math.min(st[o].hp, sv.heroes[o].hp + heal);
                  effect("heal", xOf(o) - 8, 20, 900);
                  float(xOf(o) + 10, 6, `+${fmt(heal)}`, "adv-f-heal");
                }
              } else if (h === "kael" && i === 0) {
                sfx("buff");
                r.buff = now + 8000 + mods.buffTime * 1000;
                pose(h, "eat", 700);
                effect("herb", hx - 14, 6, 1200);
                float(hx - 6, 0, "🌿 Erva Verde!", "adv-f-herb");
              } else if (h === "kael") {
                sfx("arrow");
                pose(h, "shoot", 400);
                effect("pierce", hx + 30, 56, 450, cc.mx - hx + 10);
                const pd = Math.round(atk * 4 * (1 + mods.skillPct / 100));
                hit(m, pd, mxC, 2, "adv-f-skill", `🏹 ${fmt(pd)}`, h);
              } else if (h === "nyra") {
                sfx("meteor");
                pose(h, "cast", 900);
                effect("meteor", mxC - 30, -40, 900);
                cc.stun = now + 1500 + mods.stun * 1000;
                const md = Math.round(atk * 5 * (1 + mods.skillPct / 100));
                const boom = () => {
                  setShake(true);
                  setTimeout(() => setShake(false), 400);
                };
                setTimeout(boom, 380);
                hit(m, md, mxC, 2, "adv-f-meteor", `☄️ ${fmt(md)}`, h);
                if (mods.flags.includes("double")) {
                  setTimeout(() => {
                    const mm = c.current.m;
                    if (!mm || mm !== m || mm.hp <= 0) return;
                    effect("meteor", c.current.mx - 16, -40, 900);
                    setTimeout(boom, 380);
                    hit(mm, md, c.current.mx + 14, 0, "adv-f-meteor", `🌠 ${fmt(md)}`, h);
                  }, 650);
                }
              } else if (h === "tome") {
                // Mão de Vaca: a vaca atropela o inimigo
                const herd = mods.flags.includes("herd");
                sfx("moo");
                pose(h, "cast", 700);
                effect("cow", hx - 30, 52, 650, cc.mx - hx + 30);
                if (herd) {
                  setTimeout(() => effect("cow", hx - 40, 46, 650, c.current.mx - hx + 40), 120);
                  setTimeout(() => effect("cow", hx - 50, 58, 650, c.current.mx - hx + 50), 240);
                }
                float(hx + 10, 0, herd ? "MUUUU! 🐄🐄🐄" : "MUUU! 🐄", "adv-f-cow");
                const cd = Math.round(atk * 4.5 * (1 + mods.skillPct / 100) * (herd ? 2 : 1));
                setTimeout(() => {
                  const mm = c.current.m;
                  if (!mm || mm !== m || mm.hp <= 0) return;
                  setShake(true);
                  setTimeout(() => setShake(false), 300);
                  hit(mm, cd, c.current.mx + 14, 4, "adv-f-skill", `🐄 ${fmt(cd)}`, h);
                  c.current.stun = Math.max(c.current.stun, performance.now() + 1000);
                }, 520);
              } else if (h === "rubi") {
                // Chuva de Balas: dispara as duas pistolas sem parar
                const shots = mods.flags.includes("storm") ? 10 : 6;
                pose(h, "cast", 160 * shots);
                float(hx + 6, 0, "Chuva de Balas! 🔫", "adv-f-skill");
                const per = atk * 1.1 * (1 + mods.skillPct / 100);
                for (let k = 0; k < shots; k++) {
                  setTimeout(() => {
                    const mm = c.current.m;
                    if (!mm || mm !== m || mm.hp <= 0) return;
                    sfx("shot");
                    effect("arrow arrow-bullet", hx + 28, 50 + (k % 3) * 7, 150, c.current.mx - hx - 18);
                    const last = k === shots - 1;
                    const bd = Math.round(per * (last ? 2 : 1));
                    hit(mm, bd, c.current.mx + 10 + (k % 2) * 8, 6 + (k % 3) * 6, last ? "adv-f-crit" : "adv-f-skill", last ? `💥 ${fmt(bd)}!` : `🔫 ${fmt(bd)}`, h);
                  }, 120 + k * 130);
                }
              } else if (h === "grigri") {
                sfx("magic");
                pose(h, "cast", 800);
                effect("void", mxC - 26, 14, 1000);
                cc.curse = now + 6000 + mods.buffTime * 1000;
                cc.curseMult = mods.flags.includes("pact") ? 1.5 : 1.25;
                const vd = Math.round(atk * 3.5 * (1 + mods.skillPct / 100));
                hit(m, vd, mxC, 2, "adv-f-void", `🔮 ${fmt(vd)}`, h);
                float(mxC - 14, 40, "Amaldiçoado!", "adv-f-void");
              } else if (h === "sweet") {
                sfx("meow");
                setTimeout(() => sfx("heal"), 250);
                pose(h, "happy", 900);
                effect("charm", mxC - 24, 10, 1200);
                cc.stun = Math.max(cc.stun, now + 2000);
                cc.cheer = now + 6000;
                float(hx - 4, 0, "Miau~ 😻", "adv-f-skill");
                for (const o of alive) {
                  const heal = st[o].hp * (0.12 + mods.heal / 100);
                  sv.heroes[o].hp = Math.min(st[o].hp, sv.heroes[o].hp + heal);
                  effect("heal", xOf(o) - 8, 20, 900);
                }
              } else if (h === "tora") {
                sfx("shield");
                pose(h, "cast", 800);
                cc.shield = st.tora.hp * (0.3 + mods.shieldPct / 100);
                effect("shield", g.front - (team.length - 1) * GAP - 12, 4, 1400, (team.length - 1) * GAP + 70);
                effect("shock", hx - 20, 30, 700);
                float(hx, 0, "🛡️ Muralha!", "adv-f-lvl");
              }
            }
          }

          // poder especial do pet
          const pet = petById(sv.pets?.active);
          if (pet?.special && m.hp > 0) {
            const k = petPower(sv.pets.owned[pet.id] ?? 1);
            cc.petT += dt;
            const px = g.front - (team.length - 1) * GAP - 34;
            if (pet.special === "fire" && cc.petT >= 8) {
              cc.petT = 0;
              const top = Math.max(...team.map((h) => st[h].atk));
              const fd = Math.round(top * 1.5 * k);
              effect("orb orb-fire", px + 20, 70, 380, cc.mx - px - 10);
              sfx("magic");
              setTimeout(() => {
                const mm = c.current.m;
                if (mm && mm === m && mm.hp > 0) hit(mm, fd, c.current.mx + 14, 10, "adv-f-meteor", `🔥 ${fmt(fd)}`);
              }, 360);
            } else if (pet.special === "heal" && cc.petT >= 10) {
              cc.petT = 0;
              sfx("heal");
              for (const o of alive) {
                sv.heroes[o].hp = Math.min(st[o].hp, sv.heroes[o].hp + st[o].hp * 0.08 * k);
                effect("heal", xOf(o) - 8, 30, 900);
              }
              float(px, 30, "🦄 cura!", "adv-f-heal");
            }
          }
          // Gato Celestial: ressuscita quem caiu (1 vez por luta)
          if (pet?.special === "revive" && !cc.petRevived) {
            const fallen = team.find((h) => sv.heroes[h].hp <= 0);
            if (fallen) {
              cc.petRevived = true;
              const k = petPower(sv.pets.owned[pet.id] ?? 1);
              sv.heroes[fallen].hp = st[fallen].hp * Math.min(1, 0.5 + 0.1 * (k - 1) * 4);
              rt(fallen).lock = 0;
              rt(fallen).pose = "idle";
              effect("revive", xOf(fallen) - 14, 10, 1300);
              effect("heal", xOf(fallen) - 8, 30, 900);
              float(xOf(fallen) - 6, 4, "🐱 Ressuscitou!", "adv-f-heal");
              sfx("meow");
              setTimeout(() => sfx("heal"), 200);
              if (cc.phase === "dead") cc.phase = "fight";
            }
          }

          if (m.hp <= 0) {
            m.hp = 0;
            cc.warn = false;
            cc.guard = false;
            cc.phase = "dying";
            cc.timer = now + 520;
            const r = store.kill(m);
            sfx(m.boss ? "bossDie" : "die");
            if (m.boss) {
              effect("bossburst", mxC - 50, -10, 1100);
              setShake(true);
              setTimeout(() => setShake(false), 450);
            }
            if (r.up) setTimeout(() => sfx("level"), 250);
            effect("burst", mxC - 20, 16, 500);
            // o que o monstro deixou cai no chão; o grupo pega ao passar por cima
            const nd: Drop[] = [{ id: ++fid.current, kind: "gold", x: cc.mx + 10, gold: r.gold, dx: 26 }];
            if (r.drop) nd.push({ id: ++fid.current, kind: "item", x: cc.mx + 22, it: r.drop, dx: 44 });
            if (r.chest) nd.push({ id: ++fid.current, kind: "chest", x: cc.mx + 36, chest: r.chest, big: m.mapBoss, dx: 60 });
            drops.current.push(...nd);
            const mt = (Object.keys(r.mats) as CraftMat[]).filter((k) => r.mats[k] > 0).map((k) => `+${r.mats[k]}${CRAFT_MATS[k].icon}`).join(" ");
            if (mt) float(cc.mx - 6, 44, mt, "adv-f-gold");
            setDropList([...drops.current]);
            if (r.up) float(g.front - 20, 4, `NÍVEL ${store.s.lvl}!`, "adv-f-lvl");
            for (const h of team) {
              if (sv.heroes[h].hp <= 0) {
                sv.heroes[h].hp = st[h].hp * 0.3;
                rt(h).lock = 0;
                effect("heal", xOf(h) - 8, 20, 900);
              }
              pose(h, "happy", r.up ? 1200 : 450);
            }
            cc.shield = 0;
            if (r.unlocked.length) {
              const hn = HEROES[r.unlocked[0]];
              setTimeout(() => showBanner(`🎉 Novo herói: ${hn.name}!`, `${hn.cls} entrou para o grupo`, true), 2300);
              toast.success(`${hn.name} (${hn.cls}) entrou para o grupo!`, { description: "Veja as habilidades dele em Heróis 👥" });
            }
            if (m.mapBoss) showBanner("🏆 Mapa concluído!", `+1 ponto de habilidade · Baú de Prata`, true);
            else if (m.boss) showBanner("🏆 Vitória!", r.advanced ? `Fase ${store.s.stage}` : "Fase dominada");
          } else if (now > cc.stun && now > cc.bossIn) {
            if (m.boss && !cc.rage && m.hp < m.max * 0.5) {
              cc.rage = true;
              m.spd *= 1.35;
              m.atk *= 1.15;
              sfx("roar");
              float(cc.mx - 20, 0, "😡 ENFURECIDO!", "adv-f-hurt");
              setShake(true);
              setTimeout(() => setShake(false), 400);
            }
            cc.mAcc += dt * m.spd;
            if (cc.mAcc >= 1) {
              cc.mAcc -= 1;
              cc.mHits++;
              cc.lunge = now + 260;
              if (m.mapBoss && cc.mHits % 4 === 3) {
                cc.warn = true;
                cc.guard = false;
              }
              if (m.mapBoss && cc.mHits % 4 === 3) effect("warn", g.front - (team.length - 1) * GAP - 24, 50, 1300, (team.length - 1) * GAP + 100);
              // Chefe do Mapa: a cada 4 ataques, golpe em área no grupo todo
              if (m.mapBoss && cc.mHits % 4 === 0) {
                effect("quake", g.front - (team.length - 1) * GAP - 20, 60, 700, (team.length - 1) * GAP + 90);
                setShake(true);
                setTimeout(() => setShake(false), 400);
                const guarded = cc.guard;
                cc.warn = false;
                cc.guard = false;
                float(cc.mx - 10, 4, "💥 Golpe em área!", "adv-f-hurt");
                if (guarded) float(g.front - 30, 0, "🛡️ Defendido!", "adv-f-lvl");
                for (const o of alive) {
                  const d = Math.max(1, Math.round(m.atk * 0.6 * (guarded ? 0.25 : 1) * (60 / (60 + st[o].def))));
                  sv.heroes[o].hp -= d;
                  float(xOf(o) + 12, 22, `-${fmt(d)}`, "adv-f-hurt");
                  if (sv.heroes[o].hp <= 0) {
                    sv.heroes[o].hp = 0;
                    pose(o, "dead", 999999);
                  } else pose(o, "hurt", 220);
                }
                if (team.every((h) => sv.heroes[h].hp <= 0) && !(petById(sv.pets?.active)?.special === "revive" && !cc.petRevived)) {
                  cc.phase = "dead";
                  cc.timer = now + 2600;
                  showBanner("💀 Grupo derrotado", "Melhore os heróis e tente de novo");
                }
              }
              const target = alive.filter((h) => sv.heroes[h].hp > 0).includes("tora") ? "tora" : alive.find((h) => sv.heroes[h].hp > 0);
              if (target && cc.phase === "fight") {
                let dmg = Math.max(1, Math.round(m.atk * (60 / (60 + st[target].def)) * (0.85 + Math.random() * 0.3)));
                if (cc.shield > 0) {
                  const ab = Math.min(cc.shield, dmg);
                  cc.shield -= ab;
                  dmg -= ab;
                  if (ab) float(xOf(target) + 4, 26, `🛡️${fmt(ab)}`, "adv-f-lvl");
                }
                sv.heroes[target].hp -= dmg;
                if (target === "tora" && st.tora.mods.flags.includes("thorns") && dmg > 0) {
                  const th = Math.round(dmg * 0.3);
                  m.hp -= th;
                  store.record("tora", th);
                  float(mxC, 30, `🌵${fmt(th)}`, "adv-f-poison");
                }
                if (dmg > 0) {
                  pose(target, "hurt", 220);
                  float(xOf(target) + 18, 14, `-${fmt(dmg)}`, "adv-f-hurt");
                }
                if (sv.autoPot && sv.potions > 0) {
                  const low = alive.find((h) => sv.heroes[h].hp > 0 && sv.heroes[h].hp < st[h].hp * 0.35);
                  if (low) {
                    const who = store.usePotion();
                    if (who) float(xOf(who) + 6, 2, "🧪 +45%", "adv-f-heal");
                  }
                }
                if (sv.heroes[target].hp <= 0 && !cc.nineUsed && team.includes("sweet") && sv.heroes.sweet.hp > 0 && st.sweet.mods.flags.includes("nine")) {
                  cc.nineUsed = true;
                  sv.heroes[target].hp = st[target].hp * 0.4;
                  effect("heal", xOf(target) - 8, 20, 900);
                  float(xOf(target), 4, "😺 Sete Vidas!", "adv-f-heal");
                }
                if (sv.heroes[target].hp <= 0) {
                  sv.heroes[target].hp = 0;
                  pose(target, "dead", 999999);
                  float(xOf(target), 10, "Caiu!", "adv-f-hurt");
                  if (team.every((h) => sv.heroes[h].hp <= 0) && !(petById(sv.pets?.active)?.special === "revive" && !cc.petRevived)) {
                    cc.phase = "dead";
                    cc.timer = now + 2600;
                    showBanner("💀 Grupo derrotado", m.boss ? "Melhore os heróis e tente de novo" : "Tentando de novo…");
                  sfx("defeat");
                  }
                }
              }
            }
          }
        } else if (cc.phase === "dying" && now > cc.timer) {
          cc.m = null;
        } else if (cc.phase === "dead" && now > cc.timer) {
          store.wipe();
          if (store.lastRetreat) showBanner("↩️ Recuando uma fase", "Farme e melhore o grupo para passar");
          for (const h of team) {
            rt(h).lock = 0;
            pose(h, "stretch", 900);
          }
          cc.shield = 0;
          cc.m = null;
        }
      } else for (const h of alive) pose(h, "idle");

      for (const h of team) {
        const r = rt(h);
        if (r.pose === "dead" && sv.heroes[h].hp > 0) {
          r.lock = 0;
          r.pose = "idle";
        }
      }

      if (monEl.current) {
        monEl.current.style.transform = `translateX(${cc.mx}px)`;
        monEl.current.classList.toggle("is-hit", now < cc.hitFlash);
        monEl.current.classList.toggle("is-dying", cc.phase === "dying");
        monEl.current.classList.toggle("is-stun", now < cc.stun);
        monEl.current.classList.toggle("is-attack", now < cc.lunge);
        monEl.current.classList.toggle("is-cursed", now < cc.curse);
        monEl.current.classList.toggle("is-moving", cc.phase === "walk");
        monEl.current.classList.toggle("is-rage", cc.rage);
      }
      if (drops.current.length && stage.current) {
        for (const d of drops.current) {
          const el = stage.current.querySelector<HTMLElement>(`[data-drop="${d.id}"]`);
          if (el) el.style.left = `${d.x}px`;
        }
      }
      if (stage.current) stage.current.classList.toggle("is-bossin", now < cc.bossIn);
      if (far.current) far.current.style.backgroundPositionX = `${-cc.scroll * 0.35}px`;
      if (near.current) near.current.style.backgroundPositionX = `${-cc.scroll}px`;
      if (now - lastFrame > 100) {
        lastFrame = now;
        setFrame((f) => (f + 1) % 1e6);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [store, float, effect, pose, showBanner]); // eslint-disable-line react-hooks/exhaustive-deps

  // viajar pelo mapa / trocar o grupo reinicia o encontro
  const lastKey = useRef(`${s.stage}|${lineup.join()}`);
  useEffect(() => {
    const k = `${s.stage}|${lineup.join()}`;
    if (lastKey.current !== k && c.current.phase !== "dying") {
      c.current.m = null;
      c.current.phase = "walk";
      for (const h of lineup) {
        if (s.heroes[h].hp <= 0) s.heroes[h].hp = stats[h].hp * 0.5;
        rt(h).lock = 0;
      }
    }
    lastKey.current = k;
  }, [s.stage, lineup, s.heroes, stats]); // eslint-disable-line react-hooks/exhaustive-deps

  const m = c.current.m;
  const xpPct = Math.min(100, (s.xp / xpReq(s.lvl)) * 100);
  const chests = Object.values(s.chests).reduce((a, b) => a + b, 0);
  const talker: HeroId = lineup.includes("liss") ? "liss" : lineup[0];
  const now = performance.now();

  const quick = [
    { icon: Swords, label: "Próximo boss", run: () => setLine(brain.answers.next().text) },
    { icon: Sparkles, label: "Meu progresso", run: () => setLine(brain.answers.progress().text) },
    { icon: Trophy, label: "Quem mais caçou?", run: () => setLine(brain.answers.top().text) },
    { icon: Users, label: "Heróis", run: () => { setMenu(false); setPanel("gear"); } },
  ];

  const game = (
    <div
      ref={stage}
      onPointerDown={unlockAudio}
      className={`adv-stage ${big ? "is-big" : ""} ${shake ? "is-shake" : ""} ${className}`}
      style={{ ["--sky1" as string]: sc.sky[0], ["--sky2" as string]: sc.sky[1], ["--deco" as string]: sc.decoColor }}
    >
      <div className="adv-world">
        <div className="adv-sky" />
        <div ref={far} className="adv-far" style={{ backgroundImage: decoTile(sc) }} />
        <div ref={near} className="adv-ground" style={{ backgroundImage: groundTile(sc) }} />
      </div>

      {/* HUD */}
      <div className="adv-hud">
        <button className="adv-chip" onClick={() => setPanel("map")} title="Mapa de cenários">
          <span>{sc.emoji}</span>
          <b className="hidden sm:inline">{sc.title}</b>
          <span className="text-white/70">Fase {s.stage}</span>
          <span className={store.power >= recPower(Math.ceil(s.stage / 5) * 5) ? "adv-rec ok" : "adv-rec low"} title={`Poder do grupo ${fmt(store.power)} · sugerido para o Chefe do Mapa: ${fmt(recPower(Math.ceil(s.stage / 5) * 5))}`}>
            ⚡{fmt(store.power)}
          </span>
          <span className="adv-pips">
            {Array.from({ length: KILLS_PER_STAGE }, (_, i) => (
              <i key={i} className={i < s.kills ? "on" : ""} />
            ))}
            <i className={`boss ${s.kills >= KILLS_PER_STAGE ? "on" : ""}`} />
          </span>
        </button>
      {/* baús guardados: ficam no jogo, clique para abrir */}
        <div className="adv-chests">
          {([...CHEST_ORDER, "g"] as ChestKind[]).filter((k) => (s.chests[k] ?? 0) > 0).map((k) => (
            <button key={k} className="adv-chest-btn" onClick={() => openChestHere(k)} title={`${CHESTS[k].name} — clique para abrir`} style={{ ["--rc" as string]: CHESTS[k].color }}>
              <ChestArt kind={k} size={18} />
              {s.chests[k] > 1 && <b>{s.chests[k]}</b>}
            </button>
          ))}
          {Object.values(s.chests).reduce((a, b) => a + b, 0) > 2 && (
            <button className="adv-chest-all" onClick={openAll} title="Abrir todos os baús">abrir todos</button>
          )}
        </div>
        <div className="flex items-center gap-1">
          <span className="adv-chip" title={`XP ${fmt(s.xp)} / ${fmt(xpReq(s.lvl))}`}>
            <b>Nv {s.lvl}</b>
            <span className="adv-xp"><span style={{ width: `${xpPct}%` }} /></span>
          </span>
          <span className="adv-chip text-[#ffd34d]" title="Ouro">
            <Coins className="h-3 w-3" /> {fmt(s.gold)}
          </span>
          <button className="adv-chip hidden sm:inline-flex" onClick={() => store.usePotion()} title="Usar poção no herói mais ferido">
            <FlaskConical className="h-3 w-3 text-[#ff7ac6]" /> {s.potions}
          </button>
          <button className="adv-btn" onClick={() => setPanel("gear")} title="Heróis, perfil e habilidades">
            <Users className="h-3.5 w-3.5" />
            {HERO_IDS.some((h) => store.canRecruit(h)) ? <span className="adv-dot">!</span> : pointsLeft(s) > 0 && <span className="adv-dot adv-dot-sp">{pointsLeft(s)}</span>}
          </button>
          <button className={`adv-btn ${s.inv.length >= store.bagMax - 5 ? "adv-bagfull" : ""}`} onClick={() => setPanel("bag")} title={s.inv.length >= store.bagMax - 5 ? "Mochila quase cheia! Venda ou equipe itens" : "Mochila"}>
            <Backpack className="h-3.5 w-3.5" />
            {chests > 0 && <span className="adv-dot">{chests}</span>}
          </button>
          <button className="adv-btn" onClick={() => setPanel(store.dailyReady ? "daily" : store.achReady ? "ach" : "daily")} title="Missões e conquistas">
            <Trophy className="h-3.5 w-3.5" />
            {store.dailyReady + store.achReady > 0 && <span className="adv-dot">{store.dailyReady + store.achReady}</span>}
          </button>
          <Link to="/arena" className="adv-btn" title="Arena: batalhe contra o grupo de outros membros">
            <Swords className="h-3.5 w-3.5" />
          </Link>
          <button className="adv-btn" onClick={() => setPanel("shop")} title="Loja">
            <Store className="h-3.5 w-3.5" />
          </button>
          <button className="adv-btn hidden sm:grid" onClick={() => setPanel("map")} title="Mapa">
            <MapIcon className="h-3.5 w-3.5" />
          </button>
          <button
            className={`adv-btn hidden sm:grid ${s.mode !== "advance" ? "is-on" : ""}`}
            onClick={() => store.setMode(s.mode === "advance" ? "stage" : s.mode === "stage" ? "map" : "advance")}
            title={s.mode === "advance" ? "Avançando fases (clique para repetir a fase)" : s.mode === "stage" ? "Repetindo esta fase (clique para repetir o mapa)" : "Repetindo o mapa (clique para avançar)"}
          >
            {s.mode === "stage" ? <Repeat1 className="h-3.5 w-3.5" /> : <Repeat className={`h-3.5 w-3.5 ${s.mode === "advance" ? "opacity-50" : ""}`} />}
          </button>
          <button className="adv-btn hidden sm:grid" onClick={() => setPanel("upgrades")} title="Mapa de melhorias">
            <Hammer className="h-3.5 w-3.5" />
          </button>
          <button className="adv-btn hidden sm:grid" onClick={() => setPanel("cube")} title="Cubo de Fusão: junte 3 itens em 1 melhor">
            <Box className="h-3.5 w-3.5" />
          </button>
          <button className={`adv-btn hidden sm:grid ${music && !muted ? "is-on" : ""}`} onClick={() => { unlockAudio(); setMusic(!music); }} title={music ? "Desligar música" : "Ligar música de fundo"}>
            <Music className="h-3.5 w-3.5" />
          </button>
          <button className={`adv-btn hidden sm:grid ${voiceOn ? "is-on" : ""}`} onClick={openVoicePicker} title={voiceTitle}>
            <span className="text-[13px] leading-none">{voiceIcon}</span>
          </button>
          <button className="adv-btn" onClick={() => { setMuted(!muted); if (muted) setTimeout(() => sfx("click"), 50); }} title={muted ? "Ligar som" : "Silenciar"}>
            {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
          </button>
          <button className="adv-btn" onClick={() => setPaused((p) => !p)} title={paused ? "Continuar" : "Pausar"}>
            {paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>

      {m && (
        <div ref={monEl} onPointerDown={tap} title="Toque para atacar" className={`adv-mon ${m.boss ? "is-boss" : ""} ${m.mapBoss ? "is-mapboss" : ""} ${m.elite ? "is-elite" : ""}`}>
          <div className="adv-bar adv-bar-mon">
            <span style={{ width: `${(m.hp / m.max) * 100}%` }} />
          </div>
          <div className="adv-mon-name">{m.mapBoss ? `👹 ${m.name}` : m.boss ? `👑 ${m.name}` : m.elite ? `⭐ ${m.name}` : m.name}</div>
          <MonsterSprite kind={m.kind} c1={m.c1} c2={m.c2} boss={m.boss} mapBoss={m.mapBoss} elite={m.elite} />
          <span className="adv-stun">💫</span>
        </div>
      )}

      {c.current.warn && !paused && (
        <button className={`adv-guard ${c.current.guard ? "is-ok" : ""}`} style={{ left: front + 6 }} onPointerDown={guard} onClick={guard}>
          <Shield className="h-3 w-3" /> {c.current.guard ? "Pronto!" : "Defender!"}
        </button>
      )}
      {c.current.combo >= 5 && c.current.phase === "fight" && <span className="adv-combo" key={c.current.combo}>{c.current.combo} golpes</span>}

      {[...lineup].reverse().map((h) => {
        const i = lineup.indexOf(h);
        const r = rt(h);
        const hs = s.heroes[h];
        const st = stats[h];
        const sk = HEROES[h].skills[0];
        const cdPct = Math.min(100, (Math.max(0, r.cds[0]) / sk.cd) * 100);
        const buffed = h === "kael" && now < r.buff;
        const lk = lookOf(s, h);
        return (
          <div key={h} className={`adv-hero ${buffed ? "is-buffed" : ""} ${now < c.current.bless ? "is-blessed" : ""} ${hs.hp <= 0 ? "is-down" : ""}`} style={{ transform: `translateX(${heroX(i)}px)` }}>
            {h === talker && (line || menu) && (
              <div className="adv-bubble">
                <div className="mb-1 flex items-center justify-between gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#ff7ac6]">{name} · IA da guilda</span>
                  <button onClick={() => { setMenu(false); setLine(null); }} aria-label="Fechar" className="text-muted-foreground hover:text-foreground">
                    <X className="h-3 w-3" />
                  </button>
                </div>
                <p className="text-[12px] leading-snug">{line ?? "Oi! Quer saber algo da guilda?"}</p>
                {menu && (
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {quick.map((q) => (
                      <button key={q.label} onClick={q.run} className="uta-chip">
                        <q.icon className="h-3 w-3" /> {q.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
            <span className="adv-hero-name" style={{ color: HEROES[h].color }}>{HEROES[h].name}</span>
            <div className="adv-bar adv-bar-hp" title={`${HEROES[h].name}: ${fmt(hs.hp)} / ${fmt(st.hp)} HP`}>
              <span style={{ width: `${Math.max(0, Math.min(100, (hs.hp / st.hp) * 100))}%` }} />
              <em style={{ width: `${cdPct}%`, background: HEROES[h].color }} />
            </div>
            <div
              className="adv-liss-fig"
              onClick={() => (h === talker ? setMenu((v) => !v) : setPanel("gear"))}
              role="button"
              title={`${HEROES[h].name} — ${HEROES[h].cls}`}
            >
              <HeroSprite id={h} pose={r.pose} weapon={lk.weapon} wr={lk.wr} look={lk.look} />
            </div>
          </div>
        );
      })}
      {(() => {
        const pet = petById(s.pets?.active);
        if (!pet) return null;
        return (
          <div className={`adv-pet ${c.current.phase === "walk" ? "is-walk" : ""}`} style={{ transform: `translateX(${heroX(lineup.length - 1) - 40}px)` }} title={`${pet.name} (${PET_RARITIES[pet.r].name}) — ${pet.desc}`}>
            <PetSprite species={pet.species} size={36} glow={pet.r >= 3 ? PET_RARITIES[pet.r].color : undefined} />
          </div>
        );
      })()}
      {c.current.shield > 0 && <div className="adv-shield-on" style={{ left: heroX(lineup.length - 1) - 10, width: (lineup.length - 1) * GAP + 66 }} />}

      {fx.map((f) => (
        <span
          key={f.id}
          className={`fx fx-${f.kind}`}
          style={{ left: f.x, top: f.y, ["--w" as string]: `${f.w ?? 0}px`, ["--dur" as string]: `${f.dur}ms` }}
        >
          {f.kind === "cow" && <CowArt />}
        </span>
      ))}

      {dropList.map((d) => (
        <span key={d.id} data-drop={d.id} className={`adv-drop adv-drop-${d.kind} ${d.big ? "is-big" : ""}`} style={{ left: d.x, ["--dx" as string]: `${d.dx}px`, ["--rc" as string]: d.it ? RARITIES[d.it.r].color : d.chest ? CHESTS[d.chest].color : "#ffd34d" }}>
          <span className="adv-drop-in">
            {d.kind === "gold" && <CoinPile />}
            {d.kind === "item" && d.it && <><i className="adv-beam" /><ItemIcon it={d.it} size={20} /></>}
            {d.kind === "chest" && d.chest && <><i className="adv-beam" /><ChestArt kind={d.chest} size={d.big ? 40 : 28} /></>}
          </span>
        </span>
      ))}
      {opening && (
        <div key={opening.id} className="adv-opening" style={{ ["--rc" as string]: RARITIES[opening.it.r].color }}>
          <i className="adv-opening-rays" />
          <span className="adv-opening-chest"><ChestArt kind={opening.k} size={36} open /></span>
          <span className="adv-opening-item"><ItemIcon it={opening.it} size={26} /></span>
        </div>
      )}

      <div className="adv-pickups">
        {pickups.map((p) =>
          p.chest ? (
            <div key={p.id} className="adv-pickup" style={{ ["--rc" as string]: CHESTS[p.chest].color }}>
              <ChestArt kind={p.chest} size={24} />
              <span className="min-w-0">
                <small>Baú! · clique nele para abrir</small>
                <b>{CHESTS[p.chest].name}</b>
              </span>
            </div>
          ) : p.it ? (
            <div key={p.id} className="adv-pickup" style={{ ["--rc" as string]: p.full ? "#f87171" : RARITIES[p.it.r].color }}>
              <ItemIcon it={p.it} size={22} />
              <span className="min-w-0">
                <small>{p.full ? "Mochila cheia · vendido" : `Pegou · ${RARITIES[p.it.r].name}`}</small>
                <b>{p.it.name}</b>
              </span>
            </div>
          ) : null,
        )}
      </div>

      {floats.map((f) => (
        <span key={f.id} className={`adv-float ${f.cls}`} style={{ left: f.x, top: f.y }}>
          {f.text}
        </span>
      ))}

      {banner && (
        <div className={`adv-banner ${banner.boss ? "is-boss" : ""}`}>
          <b>{banner.text}</b>
          {banner.sub && <span>{banner.sub}</span>}
        </div>
      )}
      {paused && !store.taken && <div className="adv-paused">Pausado</div>}
      {store.taken && (
        <div className="adv-taken">
          <span>O jogo foi aberto em outra aba ou aparelho. Para não perder progresso, ele só roda em um lugar por vez.</span>
          <button onClick={() => store.takeOver()}>Jogar aqui</button>
        </div>
      )}

      {!big && <LissAdventurePanel store={store} tab={panel} onTab={setPanel} />}
    </div>
  );

  if (!big) return game;

  const go = (t: AdvTab) => {
    setPanel(t);
    sfx("click");
    requestAnimationFrame(() => panelRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };
  const recBoss = recPower(Math.ceil(s.stage / 5) * 5);
  const bigMenu: { t: AdvTab; label: string; icon: typeof Users; dot?: number | string; warn?: boolean }[] = [
    { t: "gear", label: "Heróis", icon: Users, dot: HERO_IDS.some((h) => store.canRecruit(h)) ? "!" : pointsLeft(s) || undefined },
    { t: "bag", label: "Mochila", icon: Backpack, dot: chests || undefined, warn: s.inv.length >= store.bagMax - 5 },
    { t: "pets", label: "Pets", icon: PawPrint },
    { t: "summon", label: "Invocar", icon: Sparkles },
    { t: "daily", label: "Missões", icon: ScrollText, dot: store.dailyReady + store.achReady || undefined },
    { t: "shop", label: "Loja", icon: Store },
    { t: "market", label: "Mercado", icon: Scale },
    { t: "craft", label: "Oficina", icon: Anvil },
    { t: "cube", label: "Cubo", icon: Box },
    { t: "upgrades", label: "Forja", icon: Hammer },
    { t: "feed", label: "Mural", icon: Megaphone },
  ];
  return (
    <div className="adv-big-page">
      <div ref={wrap} className="adv-big" style={{ height: 124 * scale }}>
        <div className="adv-big-inner" style={{ width: `${100 / scale}%`, transform: `scale(${scale})` }}>{game}</div>

        {/* HUD estilo MIR4: fica por cima do jogo em tamanho normal (não é ampliado) */}
        <div className="mhud">
          <button className="mhud-plate" onClick={() => go("map")} title="Mapa de cenários">
            <span className="mhud-emblem">{sc.emoji}</span>
            <span className="min-w-0">
              <span className="mhud-title">{sc.title}</span>
              <span className="mhud-sub">
                Fase {s.stage}
                <span className={store.power >= recBoss ? "mhud-pw ok" : "mhud-pw low"} title={`Poder do grupo ${fmt(store.power)} · sugerido para o Chefe do Mapa: ${fmt(recBoss)}`}>
                  ⚡ {fmt(store.power)}
                </span>
              </span>
              <span className="mhud-pips">
                {Array.from({ length: KILLS_PER_STAGE }, (_, i) => <i key={i} className={i < s.kills ? "on" : ""} />)}
                <i className={`boss ${s.kills >= KILLS_PER_STAGE ? "on" : ""}`} />
              </span>
            </span>
          </button>

          <FeedTicker />

          <div className="mhud-res">
            <span className="mhud-lv" title={`XP ${fmt(s.xp)} / ${fmt(xpReq(s.lvl))}`}>
              <b>Nv {s.lvl}</b>
              <span className="mhud-xp"><span style={{ width: `${xpPct}%` }} /></span>
            </span>
            <span className="mhud-cur" title="Ouro"><Coins className="h-3.5 w-3.5 text-[#ffd34d]" />{fmt(s.gold)}</span>
            <button className="mhud-cur" onClick={() => store.usePotion()} title="Usar poção no herói mais ferido">
              <FlaskConical className="h-3.5 w-3.5 text-[#ff7ac6]" />{s.potions}
            </button>
          </div>

        </div>
      </div>
      <div className="mhud-bar">
          <div className="mhud-bar-sys">
            <button
              className={`mhud-round ${s.mode !== "advance" ? "is-on" : ""}`}
              onClick={() => store.setMode(s.mode === "advance" ? "stage" : s.mode === "stage" ? "map" : "advance")}
              title={s.mode === "advance" ? "Avançando fases (clique para repetir a fase)" : s.mode === "stage" ? "Repetindo esta fase (clique para repetir o mapa)" : "Repetindo o mapa (clique para avançar)"}
            >
              {s.mode === "stage" ? <Repeat1 className="h-4 w-4" /> : <Repeat className="h-4 w-4" />}
            </button>
            <button className={`mhud-round ${music && !muted ? "is-on" : ""}`} onClick={() => { unlockAudio(); setMusic(!music); }} title={music ? "Desligar música" : "Ligar música"}>
              <Music className="h-4 w-4" />
            </button>
            <button className="mhud-round" onClick={() => { setMuted(!muted); if (muted) setTimeout(() => sfx("click"), 50); }} title={muted ? "Ligar som" : "Silenciar"}>
              {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>
            <button className={`mhud-round ${voiceOn ? "is-on" : ""}`} onClick={openVoicePicker} title={voiceTitle}>
              <span className="text-[13px] leading-none">{voiceIcon}</span>
            </button>
            <button className={`mhud-round ${paused ? "is-on" : ""}`} onClick={() => setPaused((p) => !p)} title={paused ? "Continuar" : "Pausar"}>
              {paused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
            </button>
            <span className="mhud-mode">{s.mode === "advance" ? "Avançando" : s.mode === "stage" ? "Repetindo fase" : "Repetindo mapa"}</span>
          </div>

          {chests > 0 ? (
            <div className="mhud-chests">
              {([...CHEST_ORDER, "g"] as ChestKind[]).filter((k) => (s.chests[k] ?? 0) > 0).map((k) => (
                <button key={k} className="mhud-chest" onClick={() => openChestHere(k)} title={`${CHESTS[k].name} — clique para abrir`} style={{ ["--rc" as string]: CHESTS[k].color }}>
                  <ChestArt kind={k} size={26} />
                  {s.chests[k] > 1 && <b>{s.chests[k]}</b>}
                </button>
              ))}
              {chests > 1 && <button className="mhud-openall" onClick={openAll}>Abrir todos</button>}
            </div>
          ) : <div className="mhud-chests mhud-chests-empty">Sem baús — derrote monstros para ganhar</div>}
          <div className="mhud-menu">
            {bigMenu.map((it) => (
              <button key={it.t} className={`mhud-btn ${panel === it.t ? "is-on" : ""} ${it.warn ? "is-warn" : ""}`} onClick={() => go(it.t)} title={it.label}>
                <it.icon className="h-[18px] w-[18px]" />
                <span>{it.label}</span>
                {it.dot !== undefined && <i className="mhud-dot">{it.dot}</i>}
              </button>
            ))}
            <Link to="/arena" className="mhud-btn mhud-btn-arena" title="Arena PvP">
              <Swords className="h-[18px] w-[18px]" />
              <span>Arena</span>
            </Link>
          </div>

      </div>
      <div ref={panelRef} className="scroll-mt-4">
        <LissAdventurePanel store={store} tab={panel ?? "gear"} onTab={(t) => setPanel(t ?? "gear")} inline />
      </div>
    </div>
  );
}

function CoinPile() {
  return (
    <svg viewBox="0 0 24 16" width="18" height="12" aria-hidden>
      <ellipse cx="8" cy="12" rx="6" ry="2.6" fill="#b8860b" />
      <ellipse cx="8" cy="11" rx="6" ry="2.6" fill="#ffd34d" stroke="#8a6408" strokeWidth=".6" />
      <ellipse cx="16" cy="12.5" rx="5.5" ry="2.4" fill="#b8860b" />
      <ellipse cx="16" cy="11.5" rx="5.5" ry="2.4" fill="#ffe27a" stroke="#8a6408" strokeWidth=".6" />
      <ellipse cx="12" cy="8" rx="5.5" ry="2.4" fill="#b8860b" />
      <ellipse cx="12" cy="7" rx="5.5" ry="2.4" fill="#ffd34d" stroke="#8a6408" strokeWidth=".6" />
      <path d="M10 6.6 h4" stroke="#fff" strokeWidth=".8" opacity=".8" />
    </svg>
  );
}

/** a vaca da habilidade "Mão de Vaca" do Tome */
export function CowArt() {
  return (
    <svg viewBox="0 0 60 40" width="46" height="31" aria-hidden className="cow-art">
      <ellipse cx="30" cy="38" rx="20" ry="2.5" fill="#000" opacity=".3" />
      <g className="cow-legs">
        <rect x="14" y="26" width="5" height="11" rx="1.5" fill="#f4f1ec" stroke="#222" strokeWidth=".8" />
        <rect x="22" y="26" width="5" height="11" rx="1.5" fill="#f4f1ec" stroke="#222" strokeWidth=".8" />
        <rect x="34" y="26" width="5" height="11" rx="1.5" fill="#f4f1ec" stroke="#222" strokeWidth=".8" />
        <rect x="41" y="26" width="5" height="11" rx="1.5" fill="#f4f1ec" stroke="#222" strokeWidth=".8" />
      </g>
      <path d="M8 18 q-6 -2 -6 6" stroke="#222" strokeWidth="1.4" fill="none" />
      <rect x="8" y="10" width="38" height="20" rx="9" fill="#f4f1ec" stroke="#222" strokeWidth="1" />
      <path d="M14 12 q6 2 4 8 q-6 1 -7 -4z M30 18 q7 -3 9 3 q-4 6 -9 2z M22 24 q3 -2 5 1 q-2 3 -5 1z" fill="#2a2420" />
      <ellipse cx="38" cy="27" rx="4" ry="2.5" fill="#f5b8cc" stroke="#222" strokeWidth=".6" />
      <rect x="42" y="6" width="16" height="16" rx="6" fill="#f4f1ec" stroke="#222" strokeWidth="1" />
      <path d="M44 7 l-3 -5 l5 3z M56 7 l3 -5 l-5 3z" fill="#e8d8b0" stroke="#222" strokeWidth=".6" />
      <ellipse cx="51" cy="19" rx="7" ry="4.5" fill="#f5b8cc" stroke="#222" strokeWidth=".8" />
      <circle cx="48.5" cy="19" r=".9" fill="#222" /><circle cx="53.5" cy="19" r=".9" fill="#222" />
      <circle cx="47" cy="12" r="1.5" fill="#222" /><circle cx="55" cy="12" r="1.5" fill="#222" />
      <circle cx="50" cy="28" r="2.4" fill="#ffd34d" stroke="#8a6408" strokeWidth=".6" />
    </svg>
  );
}

/** Anúncio que passa na tela quando alguém da guilda pega algo raro (estilo MIR4) */
export function FeedTicker({ persistent = false }: { persistent?: boolean }) {
  const { queue, list } = useFeed();
  const row = queue[0];
  useEffect(() => {
    if (!row) return;
    sfx(row.rarity >= 5 ? "legend" : "item");
    const t = setTimeout(shiftFeedQueue, 11000);
    return () => clearTimeout(t);
  }, [row?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!row) return persistent && list[0] ? <TickerIdle row={list[0]} /> : null;
  return <TickerLine key={row.id} row={row} />;
}

function agoTxt(iso: string) {
  const m = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 60000));
  if (m < 1) return "agora";
  if (m < 60) return `há ${m} min`;
  const h = Math.floor(m / 60);
  return h < 24 ? `há ${h} h` : `há ${Math.floor(h / 24)} d`;
}

/** quando não tem anúncio passando, mostra o último drop parado (a faixa não some) */
function TickerIdle({ row }: { row: FeedRow }) {
  const rar = row.kind === "pet" ? PET_RARITIES[row.rarity] : RARITIES[row.rarity];
  const color = rar?.color ?? "#fb923c";
  return (
    <div className="mfeed is-idle" style={{ ["--rc" as string]: color }}>
      <span className="mfeed-tag">📢</span>
      <div className="mfeed-track">
        <span className="mfeed-still">
          <span className="text-white/55">Último drop · {agoTxt(row.created_at)} ·</span> <b className="text-white">{row.nome ?? "Membro"}</b> obteve{" "}
          <b style={{ color }}>[{row.name}]</b> <span style={{ color }}>({rar?.name})</span> {SOURCE_LABEL[row.source]}
        </span>
      </div>
    </div>
  );
}

function TickerLine({ row }: { row: FeedRow }) {
  const rar = row.kind === "pet" ? PET_RARITIES[row.rarity] : RARITIES[row.rarity];
  const color = rar?.color ?? "#fb923c";
  return (
    <div className={`mfeed ${row.rarity >= 5 ? "is-epic" : ""}`} style={{ ["--rc" as string]: color }}>
      <span className="mfeed-tag">📢</span>
      <div className="mfeed-track">
        <span className="mfeed-text">
          <b className="text-white">{row.nome ?? "Membro"}</b> obteve {row.kind === "pet" ? "o pet " : ""}
          <b style={{ color }}>[{row.name}]</b> <span style={{ color }}>({rar?.name})</span> {SOURCE_LABEL[row.source]}!
        </span>
      </div>
    </div>
  );
}
