import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { Link } from "@tanstack/react-router";
import {
  Crown, Crosshair, FlaskConical, Home, LogOut, Mail, Map as MapIcon, Shield, Skull, Swords, UserPlus, Users, Zap,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import {
  EXPLORE_BOSS_AREA, EXPLORE_CAMP, EXPLORE_H, EXPLORE_SPOTS, EXPLORE_W, HEROES, RARITIES, exploreMonster, fmt, heroStats,
  useAdvStore, type ExploreSpot, type HeroId, type Item, type MonsterKind,
} from "@/game/adventure";
import { HeroFace, HeroSprite, lookOf } from "@/game/heroes";
import { MonsterSprite } from "@/game/sprites";
import { ItemIcon } from "@/game/ItemArt";
import { sfx, unlockAudio } from "@/game/sfx";
import { Avatar } from "@/components/Avatar";

/* ------------------------------------------------------------------ */
type Mon = {
  id: number; spot: number; x: number; y: number; hp: number; max: number; atk: number; lvl: number; elite: boolean;
  kind: MonsterKind; c1: string; c2: string; dead: number; cd: number; aggro: boolean; hitAt: number; face: 1 | -1;
};
type Float = { id: number; x: number; y: number; t: string; c: string; at: number; big?: boolean };
type Other = { id: string; name: string; hero: HeroId; x: number; y: number; rx: number; ry: number; hp: number; mhp: number; dead: boolean; team: string | null; act: number; face: 1 | -1; at: number };
type Boss = { kill_no: number; lvl: number; hp: number; max_hp: number; alive: boolean; spawn_at: string; killed_at: string | null };
type Team = { id: string; name: string; leader: string };
type Member = { user_id: string; team_id: string };

const MON_COLORS: Record<MonsterKind, [string, string]> = {
  slime: ["#5bd16f", "#c9ffd2"], bat: ["#4b3a7a", "#c9a0ff"], mushroom: ["#d9473f", "#fff2e0"], ghost: ["#cfd8ff", "#7d8bd6"],
  eye: ["#9b3ad9", "#ffd1ff"], golem: ["#6b6b7a", "#ffb34d"], skeleton: ["#e8e2d0", "#7a6f5a"], imp: ["#c43a2a", "#ffe0a0"],
  spider: ["#3a2a4a", "#ff5fae"], plant: ["#3f9e5a", "#ff8fc4"], snake: ["#7fbf4a", "#ffe27a"],
};
const RANGED: HeroId[] = ["kael", "nyra", "grigri"];
const SPEED = 230;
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
  const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * (sp.r - 30);
  return { x: sp.x + Math.cos(a) * r, y: sp.y + Math.sin(a) * r };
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
  const hero = s.explore.hero && s.heroes[s.explore.hero]?.owned ? s.explore.hero : null;

  if (store.taken) {
    return (
      <div className="xp-panel p-8 text-center">
        <p className="mb-3 text-sm">Seu jogo está aberto em outra aba ou aparelho.</p>
        <button className="xp-btn xp-btn-gold" onClick={() => store.takeOver()}>Jogar aqui</button>
      </div>
    );
  }
  if (!playing || !hero) return <HeroPick store={store} hero={hero} onEnter={(h) => { store.setExploreHero(h); unlockAudio(); setPlaying(true); }} />;
  return <World uid={uid} myName={myName} hero={hero} store={store} onExit={() => setPlaying(false)} />;
}

/* ------------------------------ escolher herói ------------------------------ */
function HeroPick({ store, hero, onEnter }: { store: ReturnType<typeof useAdvStore>; hero: HeroId | null; onEnter: (h: HeroId) => void }) {
  const s = store.s;
  const [sel, setSel] = useState<HeroId | null>(hero ?? store.lineup[0] ?? "liss");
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
      <div className="flex flex-wrap items-center gap-3">
        <button className="xp-btn xp-btn-gold" disabled={!sel} onClick={() => sel && onEnter(sel)}>
          <MapIcon className="h-4 w-4" /> Entrar na Exploração
        </button>
        <span className="text-xs text-muted-foreground">
          Exploração: {fmt(s.explore.kills)} monstros · {s.explore.exItems} itens exclusivos · {s.explore.bossKills} vitórias contra o chefe
        </span>
      </div>
    </div>
  );
}

/* ------------------------------ mundo ------------------------------ */
function World({ uid, myName, hero, store, onExit }: { uid: string; myName: string; hero: HeroId; store: ReturnType<typeof useAdvStore>; onExit: () => void }) {
  const s = store.s;
  const st = useMemo(() => heroStats(s, hero), [store.ver, hero]); // eslint-disable-line react-hooks/exhaustive-deps
  const stRef = useRef(st);
  stRef.current = st;
  const lk = lookOf(s, hero);
  const skill = HEROES[hero].skills[0];
  const ranged = RANGED.includes(hero);
  const range = ranged ? 230 : 75;

  const vp = useRef<HTMLDivElement>(null);
  const [vpSize, setVpSize] = useState({ w: 900, h: 560 });
  useEffect(() => {
    if (!vp.current) return;
    const ro = new ResizeObserver(() => setVpSize({ w: vp.current!.clientWidth, h: vp.current!.clientHeight }));
    ro.observe(vp.current);
    return () => ro.disconnect();
  }, []);

  // ---- estado da simulação (refs) ----
  const me = useRef({ x: EXPLORE_CAMP.x, y: EXPLORE_CAMP.y, tx: null as number | null, ty: null as number | null, hp: st.hp, dead: 0, cd: 0, skillAt: 0, face: 1 as 1 | -1, act: 0, hurtAt: 0, target: null as number | "boss" | null });
  const mons = useRef<Mon[]>([]);
  const floats = useRef<Float[]>([]);
  const keys = useRef(new Set<string>());
  const fid = useRef(0);
  const [auto, setAuto] = useState(true);
  const autoRef = useRef(auto);
  autoRef.current = auto;
  const [, setFrame] = useState(0);
  const [loot, setLoot] = useState<Item[]>([]);
  const others = useRef<Map<string, Other>>(new Map());
  const [online, setOnline] = useState<{ id: string; name: string; hero: HeroId; team: string | null }[]>([]);
  const bossRef = useRef<Boss | null>(null);
  const [boss, setBoss] = useState<Boss | null>(null);
  const pendingBoss = useRef(0);
  const myBossDmg = useRef<Record<number, number>>({});
  const tele = useRef<{ x: number; y: number; at: number } | null>(null);
  const bossCd = useRef({ hit: 0, slam: 0 });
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

  const float = (x: number, y: number, t: string, c: string, big = false) => {
    floats.current.push({ id: ++fid.current, x, y, t, c, at: performance.now(), big });
    if (floats.current.length > 40) floats.current.shift();
  };

  // ---- monstros iniciais ----
  useEffect(() => {
    const list: Mon[] = [];
    let id = 0;
    EXPLORE_SPOTS.forEach((sp, i) => {
      for (let k = 0; k < 7; k++) list.push(makeMon(++id, i, sp, s.best));
    });
    mons.current = list;
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- chefe mundial ----
  const loadBoss = useCallback(async () => {
    const { data } = await supabase.rpc("explore_boss_state" as never);
    if (data) { bossRef.current = data as Boss; setBoss(data as Boss); }
  }, []);
  const claimIfAny = useCallback(async (kill: number) => {
    if (store.s.explore.claimed.includes(kill)) return;
    const { data } = await supabase.rpc("explore_boss_rank" as never, { p_kill: kill } as never);
    const r = ((data ?? []) as { dmg: number; rank: number; players: number; total: number }[])[0];
    if (!r || r.rank <= 0) return;
    const out = store.exploreBossReward(kill, r.rank, r.players, r.total ? Number(r.dmg) / Number(r.total) : 0);
    if (out) { sfx("victory"); setReward(out); }
  }, [store]);
  useEffect(() => {
    void loadBoss().then(() => {
      const b = bossRef.current;
      if (b) void claimIfAny(b.alive ? b.kill_no - 1 : b.kill_no);
    });
    const t = setInterval(loadBoss, 15000);
    const ch = supabase
      .channel(`xb-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "explore_boss" }, (p) => {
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

  // ranking ao vivo
  useEffect(() => {
    const load = async () => {
      const b = bossRef.current;
      if (!b) return;
      const { data } = await supabase.from("explore_boss_dmg" as never).select("user_id,dmg").eq("kill_no", b.alive ? b.kill_no : b.kill_no).order("dmg", { ascending: false }).limit(8);
      const rows = ((data ?? []) as unknown) as { user_id: string; dmg: number }[];
      await loadNames(rows.map((r) => r.user_id));
      setRank(rows);
    };
    void load();
    const t = setInterval(load, 5000);
    return () => clearInterval(t);
  }, []);

  // envia o dano no chefe a cada 1s
  useEffect(() => {
    const t = setInterval(async () => {
      const d = Math.round(pendingBoss.current);
      if (d <= 0) return;
      pendingBoss.current = 0;
      const { data } = await supabase.rpc("explore_boss_hit" as never, { p_dmg: d } as never);
      if (data) {
        const b = data as Boss;
        myBossDmg.current[b.kill_no] = (myBossDmg.current[b.kill_no] ?? 0) + d;
        store.addBossDmg(d);
        const prev = bossRef.current;
        bossRef.current = b;
        setBoss(b);
        if (prev?.alive && !b.alive) setTimeout(() => void claimIfAny(b.kill_no), 1500);
      }
    }, 1000);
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

  // ---- multiplayer (posição de todos no mapa) ----
  useEffect(() => {
    const ch = supabase.channel("explore-world", { config: { presence: { key: uid }, broadcast: { self: false } } });
    chan.current = ch;
    ch.on("broadcast", { event: "pos" }, ({ payload }) => {
      const p = payload as Omit<Other, "rx" | "ry" | "at">;
      const o = others.current.get(p.id);
      others.current.set(p.id, { ...p, rx: o?.rx ?? p.x, ry: o?.ry ?? p.y, at: performance.now() });
    });
    ch.on("broadcast", { event: "invite" }, ({ payload }) => {
      const p = payload as { to: string; fromName: string; team: string; teamName: string };
      if (p.to !== uid) return;
      sfx("buff");
      toast(`📨 ${p.fromName} te convidou para a equipe "${p.teamName}"`, {
        duration: 20000,
        action: { label: "Entrar", onClick: () => void joinTeam(p.team) },
      });
    });
    ch.on("presence", { event: "sync" }, () => {
      const st0 = ch.presenceState() as Record<string, { name: string; hero: HeroId; team: string | null }[]>;
      const list = Object.entries(st0).map(([id, arr]) => ({ id, ...arr[0] })).filter((x) => x.id !== uid);
      setOnline(list);
      for (const id of [...others.current.keys()]) if (!st0[id]) others.current.delete(id);
    });
    ch.subscribe((status) => {
      if (status === "SUBSCRIBED") void ch.track({ name: myName, hero, team: myTeamRef.current });
    });
    return () => { chan.current = null; void supabase.removeChannel(ch); };
  }, [uid, hero]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    void chan.current?.track({ name: myName, hero, team: myTeam });
  }, [myName, hero, myTeam]);

  // ---- teclado ----
  const actRef = useRef<{ skill: () => void; drink: () => void }>({ skill: () => {}, drink: () => {} });
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if ((e.target as HTMLElement)?.tagName === "INPUT") return;
      if (["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(k)) {
        keys.current.add(k);
        me.current.tx = null; me.current.target = null;
        e.preventDefault();
      }
      if (k === "q" || k === "1") actRef.current.skill();
      if (k === "e" || k === "2") actRef.current.drink();
    };
    const up = (e: KeyboardEvent) => keys.current.delete(e.key.toLowerCase());
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => { window.removeEventListener("keydown", down); window.removeEventListener("keyup", up); };
  }, []);

  const drink = () => {
    const m = me.current;
    if (m.dead || store.s.potions <= 0 || m.hp >= stRef.current.hp) return;
    store.s.potions--;
    m.hp = Math.min(stRef.current.hp, m.hp + stRef.current.hp * 0.45);
    float(m.x, m.y - 90, "+45% ❤", "#5ef08a");
    sfx("heal");
    store.emit();
  };
  const useSkill = () => {
    const m = me.current;
    const now = performance.now();
    if (m.dead || now < m.skillAt) return;
    m.skillAt = now + skill.cd * 1000;
    m.act = now;
    sfx("magic");
    float(m.x, m.y - 110, skill.name, HEROES[hero].color, true);
    const dmg = stRef.current.atk * 4;
    for (const mo of mons.current) if (!mo.dead && dist(mo, m) < 200) hitMon(mo, dmg * rnd(0.9, 1.1), true);
    const b = bossRef.current;
    if (b?.alive && inCircle(m, EXPLORE_BOSS_AREA)) hitBoss(dmg);
  };

  actRef.current = { skill: useSkill, drink };
  const teamInArena = () => {
    if (!myTeamRef.current) return 0;
    let n = 0;
    for (const o of others.current.values()) if (o.team === myTeamRef.current && !o.dead && inCircle(o, EXPLORE_BOSS_AREA, 40)) n++;
    return Math.min(4, n);
  };
  const hitBoss = (dmg: number) => {
    const mult = 1 + teamInArena() * 0.15;
    const d = dmg * mult;
    pendingBoss.current += d;
    const b = bossRef.current;
    if (b) { b.hp = Math.max(0, b.hp - d); }
    float(EXPLORE_BOSS_AREA.x + rnd(-50, 50), EXPLORE_BOSS_AREA.y - 140 + rnd(-20, 10), fmt(Math.round(d)), mult > 1 ? "#7cf3ff" : "#ffd34d");
  };
  const hitMon = (mo: Mon, dmg: number, skillHit = false) => {
    const crit = Math.random() * 100 < stRef.current.crit;
    const d = Math.round(dmg * (crit ? 2 : 1));
    mo.hp -= d;
    mo.aggro = true;
    mo.hitAt = performance.now();
    float(mo.x + rnd(-10, 10), mo.y - 60, crit ? `${fmt(d)}!` : fmt(d), crit ? "#ff8a3d" : skillHit ? "#c4b5fd" : "#fff");
    if (mo.hp <= 0) killMon(mo);
  };
  const killMon = (mo: Mon) => {
    mo.dead = performance.now() + rnd(4000, 7000);
    const sp = EXPLORE_SPOTS[mo.spot];
    const teamNear = myTeamRef.current ? [...others.current.values()].filter((o) => o.team === myTeamRef.current && dist(o, me.current) < 500).length : 0;
    const r = store.exploreKill(sp, mo.lvl, mo.elite);
    if (teamNear) store.gainXp(Math.round(r.xp * 0.1 * teamNear));
    float(mo.x, mo.y - 80, `+${fmt(r.xp)} XP`, "#a78bfa");
    if (r.up) { float(me.current.x, me.current.y - 120, "SUBIU DE NÍVEL!", "#ffd34d", true); sfx("level"); }
    if (r.item) {
      const it = r.item;
      float(mo.x, mo.y - 100, `✦ ${it.name}`, RARITIES[it.r].color, true);
      setLoot((l) => [it, ...l].slice(0, 6));
      if (it.ex) {
        sfx(it.r >= 6 ? "legend" : "item");
        toast.success(`Item exclusivo: ${it.name} (${RARITIES[it.r].name})`);
      } else sfx("coin");
    } else sfx("coin");
    if (me.current.target === mo.id) me.current.target = null;
  };

  // ---- laço do jogo ----
  useEffect(() => {
    let raf = 0, last = performance.now(), lastSend = 0, lastPos = "";
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const m = me.current;
      const stt = stRef.current;
      m.hp = Math.min(m.hp, stt.hp);
      if (m.dead) {
        if (now >= m.dead) {
          m.dead = 0; m.hp = stt.hp; m.x = EXPLORE_CAMP.x; m.y = EXPLORE_CAMP.y; m.tx = null; m.target = null;
        }
      } else {
        // movimento
        let vx = 0, vy = 0;
        const k = keys.current;
        if (k.has("w") || k.has("arrowup")) vy -= 1;
        if (k.has("s") || k.has("arrowdown")) vy += 1;
        if (k.has("a") || k.has("arrowleft")) vx -= 1;
        if (k.has("d") || k.has("arrowright")) vx += 1;
        // alvo automático
        const b = bossRef.current;
        const inArena = inCircle(m, EXPLORE_BOSS_AREA);
        if (!vx && !vy && m.target == null && m.tx == null && autoRef.current) {
          if (inArena && b?.alive) m.target = "boss";
          else {
            let best: Mon | null = null, bd = 520;
            for (const mo of mons.current) {
              if (mo.dead) continue;
              const d = dist(mo, m);
              if (d < bd) { bd = d; best = mo; }
            }
            if (best) m.target = best.id;
          }
        }
        let tgt: { x: number; y: number } | null = null;
        if (m.target === "boss") {
          if (b?.alive && inCircle(m, EXPLORE_BOSS_AREA, 60)) tgt = { x: EXPLORE_BOSS_AREA.x, y: EXPLORE_BOSS_AREA.y };
          else m.target = null;
        } else if (m.target != null) {
          const mo = mons.current.find((x) => x.id === m.target);
          if (mo && !mo.dead) tgt = mo; else m.target = null;
        }
        const reach = m.target === "boss" ? range + 60 : range;
        if (!vx && !vy) {
          if (tgt && dist(tgt, m) > reach) { vx = tgt.x - m.x; vy = tgt.y - m.y; }
          else if (!tgt && m.tx != null && m.ty != null) {
            vx = m.tx - m.x; vy = m.ty - m.y;
            if (Math.hypot(vx, vy) < 6) { m.tx = null; vx = vy = 0; }
          }
        }
        const len = Math.hypot(vx, vy);
        if (len > 0.01) {
          m.x = Math.max(30, Math.min(EXPLORE_W - 30, m.x + (vx / len) * SPEED * dt));
          m.y = Math.max(60, Math.min(EXPLORE_H - 20, m.y + (vy / len) * SPEED * dt));
          if (Math.abs(vx) > 0.5) m.face = vx > 0 ? 1 : -1;
        }
        // ataque
        m.cd -= dt;
        if (tgt && dist(tgt, m) <= reach + 4 && m.cd <= 0) {
          m.cd = 1 / stt.aspd;
          m.act = now;
          m.face = tgt.x >= m.x ? 1 : -1;
          const dmg = stt.atk * rnd(0.9, 1.1);
          if (m.target === "boss") {
            const crit = Math.random() * 100 < stt.crit;
            hitBoss(dmg * (crit ? 2 : 1));
            sfx(ranged ? "arrow" : "hit");
          } else {
            const mo = mons.current.find((x) => x.id === m.target);
            if (mo) { hitMon(mo, dmg); sfx(ranged ? "arrow" : "swing"); }
          }
        }
        // chefe ataca
        if (b?.alive && inArena) {
          const bc = bossCd.current;
          bc.hit -= dt; bc.slam -= dt;
          if (bc.hit <= 0) {
            bc.hit = 2.4;
            const d = stt.hp * 0.09 + b.lvl * 40;
            m.hp -= d; m.hurtAt = now;
            float(m.x, m.y - 95, `-${fmt(Math.round(d))}`, "#ff4a5a");
          }
          if (bc.slam <= 0 && !tele.current) {
            bc.slam = 8;
            tele.current = { x: m.x, y: m.y, at: now + 1400 };
          }
        }
        if (tele.current && now >= tele.current.at) {
          if (dist(tele.current, m) < 110 && inArena) {
            const d = stt.hp * 0.42;
            m.hp -= d; m.hurtAt = now;
            float(m.x, m.y - 110, `ESMAGAR -${fmt(Math.round(d))}`, "#ff2a2a", true);
            sfx("roar");
          }
          tele.current = null;
        }
        // regeneração
        const safe = inCircle(m, EXPLORE_CAMP);
        if (safe) m.hp = Math.min(stt.hp, m.hp + stt.hp * 0.25 * dt);
        else if (now - m.hurtAt > 4000) m.hp = Math.min(stt.hp, m.hp + stt.hp * 0.03 * dt);
        if (store.s.autoPot && m.hp < stt.hp * 0.3 && store.s.potions > 0 && !safe) drink();
        if (m.hp <= 0) {
          m.hp = 0; m.dead = now + 6000; m.target = null; tele.current = null;
          sfx("defeat");
          toast.error("Você caiu! Voltando ao acampamento…");
        }
      }
      // monstros
      for (const mo of mons.current) {
        if (mo.dead) {
          if (now >= mo.dead) Object.assign(mo, makeMon(mo.id, mo.spot, EXPLORE_SPOTS[mo.spot], store.s.best));
          continue;
        }
        const sp = EXPLORE_SPOTS[mo.spot];
        const dme = dist(mo, m);
        if (!m.dead && dme < 210) mo.aggro = true;
        if (m.dead || !inCircle(m, sp, 120)) mo.aggro = false;
        if (mo.aggro && !m.dead) {
          if (dme > 46) {
            const sp2 = 95 * dt;
            mo.x += ((m.x - mo.x) / dme) * sp2;
            mo.y += ((m.y - mo.y) / dme) * sp2;
            mo.face = m.x >= mo.x ? 1 : -1;
          } else {
            mo.cd -= dt;
            if (mo.cd <= 0) {
              mo.cd = 1.5;
              const d = Math.max(1, mo.atk * (60 / (60 + stt.def)) * rnd(0.85, 1.15));
              m.hp -= d; m.hurtAt = now;
              float(m.x + rnd(-12, 12), m.y - 90, `-${fmt(Math.round(d))}`, "#ff6b6b");
            }
          }
        }
      }
      // outros jogadores: suaviza o movimento
      for (const o of others.current.values()) {
        o.rx += (o.x - o.rx) * Math.min(1, dt * 8);
        o.ry += (o.y - o.ry) * Math.min(1, dt * 8);
        if (now - o.at > 8000) others.current.delete(o.id);
      }
      floats.current = floats.current.filter((f) => now - f.at < 1300);
      // envia minha posição
      if (now - lastSend > 180) {
        const key = `${Math.round(m.x)},${Math.round(m.y)},${Math.round(m.hp)},${m.dead ? 1 : 0},${m.act}`;
        if (key !== lastPos || now - lastSend > 2500) {
          lastPos = key;
          lastSend = now;
          void chan.current?.send({
            type: "broadcast", event: "pos",
            payload: { id: uid, name: nameRef.current, hero, x: Math.round(m.x), y: Math.round(m.y), hp: Math.round(m.hp), mhp: Math.round(stt.hp), dead: !!m.dead, team: myTeamRef.current, act: m.act, face: m.face },
          });
        }
      }
      setFrame((f) => (f + 1) % 1e6);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- clique no mapa ----
  const cam = {
    x: Math.max(0, Math.min(EXPLORE_W - vpSize.w, me.current.x - vpSize.w / 2)),
    y: Math.max(0, Math.min(EXPLORE_H - vpSize.h, me.current.y - vpSize.h / 2)),
  };
  const onMapClick = (e: React.PointerEvent) => {
    unlockAudio();
    const r = vp.current!.getBoundingClientRect();
    const wx = e.clientX - r.left + cam.x, wy = e.clientY - r.top + cam.y;
    const m = me.current;
    const mo = mons.current.find((x) => !x.dead && dist(x, { x: wx, y: wy - 20 }) < 40);
    if (mo) { m.target = mo.id; m.tx = null; return; }
    if (bossRef.current?.alive && dist({ x: wx, y: wy }, { x: EXPLORE_BOSS_AREA.x, y: EXPLORE_BOSS_AREA.y - 40 }) < 110) { m.target = "boss"; m.tx = null; return; }
    m.target = null; m.tx = wx; m.ty = wy;
  };
  const goTo = (x: number, y: number) => { const m = me.current; m.target = null; m.tx = x; m.ty = y; };

  const m = me.current;
  const now = performance.now();
  const inArena = inCircle(m, EXPLORE_BOSS_AREA);
  const deco = useMemo(() => makeDeco(), []);
  const curSpot = EXPLORE_SPOTS.find((sp) => inCircle(m, sp));
  const skillLeft = Math.max(0, (m.skillAt - now) / 1000);
  const team = teams.find((t) => t.id === myTeam);
  const teamMembers = members.filter((x) => x.team_id === myTeam);
  const respawnIn = boss && !boss.alive ? Math.max(0, Math.round((new Date(boss.spawn_at).getTime() - Date.now()) / 1000)) : 0;
  const tia = teamInArena();

  return (
    <div className="xp-wrap">
      <div className="xp-main">
        <div ref={vp} className="xp-vp" onPointerDown={onMapClick}>
          <div className="xp-world" style={{ width: EXPLORE_W, height: EXPLORE_H, transform: `translate(${-cam.x}px, ${-cam.y}px)` }}>
            {/* chão */}
            <div className="xp-camp" style={{ left: EXPLORE_CAMP.x - EXPLORE_CAMP.r, top: EXPLORE_CAMP.y - EXPLORE_CAMP.r, width: EXPLORE_CAMP.r * 2, height: EXPLORE_CAMP.r * 2 }}>
              <span className="xp-zone-lbl">🏕️ Acampamento · zona segura</span>
            </div>
            {EXPLORE_SPOTS.map((sp) => (
              <div key={sp.id} className="xp-spot" style={{ left: sp.x - sp.r, top: sp.y - sp.r, width: sp.r * 2, height: sp.r * 2, ["--g" as string]: sp.ground }}>
                <span className="xp-zone-lbl">{sp.name} · Nv {Math.max(1, s.best + sp.dl)} · XP ×{sp.xpMul}</span>
              </div>
            ))}
            <div className={`xp-arena ${boss?.alive ? "is-alive" : ""}`} style={{ left: EXPLORE_BOSS_AREA.x - EXPLORE_BOSS_AREA.r, top: EXPLORE_BOSS_AREA.y - EXPLORE_BOSS_AREA.r, width: EXPLORE_BOSS_AREA.r * 2, height: EXPLORE_BOSS_AREA.r * 2 }}>
              <span className="xp-zone-lbl xp-zone-boss">☠️ Covil do {BOSS_NAME}</span>
            </div>
            <DecoLayer deco={deco} />
            {tele.current && (
              <div className="xp-tele" style={{ left: tele.current.x - 110, top: tele.current.y - 110, ["--t" as string]: `${Math.max(0, tele.current.at - now)}ms` }} />
            )}

            {/* chefe */}
            {boss && (
              <div className={`xp-boss ${boss.alive ? "" : "is-dead"}`} style={{ left: EXPLORE_BOSS_AREA.x - 110, top: EXPLORE_BOSS_AREA.y - 190 }}>
                <span className="xp-name xp-name-boss">👑 {BOSS_NAME} · Nv {boss.lvl}</span>
                <MonsterSprite kind="golem" c1="#2a1236" c2="#ff3b3b" boss mapBoss />
              </div>
            )}

            {/* monstros */}
            {mons.current.map((mo) =>
              mo.dead ? null : (
                <div key={mo.id} className={`xp-mon ${mo.elite ? "is-elite" : ""} ${now - mo.hitAt < 150 ? "is-hit" : ""}`} style={{ left: mo.x - (mo.elite ? 30 : 23), top: mo.y - (mo.elite ? 60 : 46), transform: `scaleX(${mo.face})` }}>
                  <span className="xp-hp" style={{ transform: `scaleX(${mo.face})` }}><i style={{ width: `${(mo.hp / mo.max) * 100}%` }} /></span>
                  <MonsterSprite kind={mo.kind} c1={mo.c1} c2={mo.c2} elite={mo.elite} />
                  {me.current.target === mo.id && <span className="xp-tgt" />}
                </div>
              ),
            )}

            {/* outros jogadores */}
            {[...others.current.values()].map((o) => (
              <div key={o.id} className={`xp-player ${o.dead ? "is-dead" : ""}`} style={{ left: o.rx - 28, top: o.ry - 86 }}>
                <span className={`xp-name ${o.team && o.team === myTeam ? "is-team" : ""}`}>{o.team && o.team === myTeam ? "🛡️ " : ""}{o.name}</span>
                <span className="xp-hp xp-hp-p"><i style={{ width: `${(o.hp / Math.max(1, o.mhp)) * 100}%` }} /></span>
                <span className="xp-fig" style={{ transform: `scaleX(${o.face})` }}>
                  <HeroSprite id={o.hero} pose={o.dead ? "dead" : performance.now() - o.act < 250 ? (RANGED.includes(o.hero) ? "shoot" : "attack") : "idle"} />
                </span>
              </div>
            ))}

            {/* eu */}
            <div className={`xp-player is-me ${m.dead ? "is-dead" : ""}`} style={{ left: m.x - 28, top: m.y - 86 }}>
              <span className="xp-name is-me">{myName}</span>
              <span className="xp-hp xp-hp-p"><i style={{ width: `${(m.hp / st.hp) * 100}%` }} /></span>
              <span className="xp-fig" style={{ transform: `scaleX(${m.face})` }}>
                <HeroSprite id={hero} weapon={lk.weapon} wr={lk.wr} look={lk.look} pose={m.dead ? "dead" : now - m.act < 220 ? (ranged ? "shoot" : "attack") : m.tx != null || keys.current.size ? "walk" : "idle"} />
              </span>
            </div>

            {floats.current.map((f) => (
              <span key={f.id} className={`xp-float ${f.big ? "is-big" : ""}`} style={{ left: f.x, top: f.y, color: f.c, opacity: 1 - (now - f.at) / 1300, transform: `translate(-50%, ${-(now - f.at) / 25}px)` }}>{f.t}</span>
            ))}
          </div>

          {/* HUD: barra do chefe */}
          {boss && (inArena || dist(m, EXPLORE_BOSS_AREA) < 700) && (
            <div className="xp-bossbar">
              <div className="flex items-center justify-between text-[11px] font-bold">
                <span>👑 {BOSS_NAME} · Nv {boss.lvl}</span>
                <span>{boss.alive ? `${fmt(boss.hp)} / ${fmt(boss.max_hp)}` : `Renasce em ${Math.floor(respawnIn / 60)}:${String(respawnIn % 60).padStart(2, "0")}`}</span>
              </div>
              <span className="xp-bossbar-hp"><i style={{ width: `${boss.alive ? (boss.hp / boss.max_hp) * 100 : 0}%` }} /></span>
              {boss.alive && <small className="text-[10px] text-white/70">Bônus de equipe no covil: +{tia * 15}% de dano {tia ? `(${tia} da sua equipe aqui)` : "— traga sua equipe!"}</small>}
            </div>
          )}
          {curSpot && !inArena && <div className="xp-where">{curSpot.name} · XP ×{curSpot.xpMul}</div>}
          {m.dead > 0 && <div className="xp-dead">Você caiu… voltando em {Math.ceil((m.dead - now) / 1000)}s</div>}

          {/* minimapa */}
          <div className="xp-mini" onPointerDown={(e) => { e.stopPropagation(); const r = (e.currentTarget as HTMLDivElement).getBoundingClientRect(); goTo(((e.clientX - r.left) / r.width) * EXPLORE_W, ((e.clientY - r.top) / r.height) * EXPLORE_H); }}>
            <i className="xp-mini-camp" style={{ left: `${(EXPLORE_CAMP.x / EXPLORE_W) * 100}%`, top: `${(EXPLORE_CAMP.y / EXPLORE_H) * 100}%` }} />
            {EXPLORE_SPOTS.map((sp) => <i key={sp.id} className="xp-mini-spot" style={{ left: `${(sp.x / EXPLORE_W) * 100}%`, top: `${(sp.y / EXPLORE_H) * 100}%`, background: sp.ground }} />)}
            <i className="xp-mini-boss" style={{ left: `${(EXPLORE_BOSS_AREA.x / EXPLORE_W) * 100}%`, top: `${(EXPLORE_BOSS_AREA.y / EXPLORE_H) * 100}%` }} />
            {[...others.current.values()].map((o) => <i key={o.id} className={`xp-mini-p ${o.team && o.team === myTeam ? "is-team" : ""}`} style={{ left: `${(o.x / EXPLORE_W) * 100}%`, top: `${(o.y / EXPLORE_H) * 100}%` }} />)}
            <i className="xp-mini-me" style={{ left: `${(m.x / EXPLORE_W) * 100}%`, top: `${(m.y / EXPLORE_H) * 100}%` }} />
            <span className="xp-mini-view" style={{ left: `${(cam.x / EXPLORE_W) * 100}%`, top: `${(cam.y / EXPLORE_H) * 100}%`, width: `${(vpSize.w / EXPLORE_W) * 100}%`, height: `${(vpSize.h / EXPLORE_H) * 100}%` }} />
          </div>

          {/* barra de ações */}
          <div className="xp-actions" onPointerDown={(e) => e.stopPropagation()}>
            <button className={`xp-act ${auto ? "is-on" : ""}`} onClick={() => setAuto((a) => !a)} title="Caçar sozinho: ataca o monstro mais perto">
              <Crosshair className="h-5 w-5" /><span>Auto</span>
            </button>
            <button className="xp-act xp-act-skill" onClick={useSkill} disabled={skillLeft > 0 || !!m.dead} title={`${skill.name} (Q): ${skill.desc}`}>
              <span className="text-lg leading-none">{skill.icon}</span><span>{skillLeft > 0 ? `${Math.ceil(skillLeft)}s` : "Q"}</span>
              {skillLeft > 0 && <i className="xp-cd" style={{ height: `${(skillLeft / skill.cd) * 100}%` }} />}
            </button>
            <button className="xp-act" onClick={drink} disabled={!s.potions} title="Poção (E): cura 45%">
              <FlaskConical className="h-5 w-5 text-[#ff7ac6]" /><span>{s.potions}</span>
            </button>
            <button className="xp-act" onClick={() => goTo(EXPLORE_CAMP.x, EXPLORE_CAMP.y)} title="Voltar ao acampamento">
              <Home className="h-5 w-5" /><span>Base</span>
            </button>
            <button className="xp-act" onClick={() => goTo(EXPLORE_BOSS_AREA.x - 160, EXPLORE_BOSS_AREA.y + 120)} title="Ir até o chefe mundial">
              <Skull className="h-5 w-5 text-[#ff6b6b]" /><span>Chefe</span>
            </button>
          </div>

          {/* status do herói */}
          <div className="xp-me" onPointerDown={(e) => e.stopPropagation()}>
            <HeroFace id={hero} size={34} look={lk.look} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[12px] font-bold"><span style={{ color: HEROES[hero].color }}>{myName}</span> <small className="text-white/60">· {HEROES[hero].name} · Nv {s.lvl}</small></p>
              <span className="xp-bar xp-bar-hp"><i style={{ width: `${(m.hp / st.hp) * 100}%` }} /><b>{fmt(Math.max(0, Math.round(m.hp)))} / {fmt(st.hp)}</b></span>
              <span className="xp-bar xp-bar-xp"><i style={{ width: `${Math.min(100, (s.xp / Math.max(1, xpNeed(s.lvl))) * 100)}%` }} /></span>
            </div>
          </div>
        </div>
        <p className="mt-2 text-[11px] text-muted-foreground">
          Clique no chão para andar (ou use W A S D / setas) · clique num monstro para atacar · <b>Q</b> habilidade · <b>E</b> poção · clique no minimapa para viajar.
        </p>
      </div>

      {/* painel lateral */}
      <aside className="xp-side">
        <div className="xp-panel p-3">
          <div className="flex items-center justify-between">
            <p className="xp-eyebrow">Spots de caça</p>
            <button className="xp-link" onClick={onExit}><LogOut className="h-3 w-3" /> Trocar herói</button>
          </div>
          <div className="mt-2 space-y-1">
            {EXPLORE_SPOTS.map((sp) => (
              <button key={sp.id} className={`xp-spotrow ${curSpot?.id === sp.id ? "is-on" : ""}`} onClick={() => goTo(sp.x, sp.y)} style={{ ["--g" as string]: sp.ground }}>
                <i />
                <span className="min-w-0 flex-1 truncate text-left">{sp.name}</span>
                <small>Nv {Math.max(1, s.best + sp.dl)}</small>
                <small className="text-[#a78bfa]">XP ×{sp.xpMul}</small>
              </button>
            ))}
          </div>
        </div>

        <div className="xp-panel p-3">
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

        <div className="xp-panel p-3">
          <p className="xp-eyebrow flex items-center gap-1"><Users className="h-3 w-3" /> Equipe</p>
          {team ? (
            <div className="mt-1 space-y-1">
              <p className="text-sm font-bold">🛡️ {team.name} <small className="text-muted-foreground">({teamMembers.length}/5)</small></p>
              {teamMembers.map((x) => {
                const on = x.user_id === uid || online.some((o) => o.id === x.user_id);
                return (
                  <div key={x.user_id} className="xp-mem">
                    <Avatar url={names.get(x.user_id)?.avatar ?? undefined} nome={nameOf(x.user_id)} className="h-6 w-6" />
                    <span className="min-w-0 flex-1 truncate text-[12px]">{nameOf(x.user_id)} {team.leader === x.user_id && <Crown className="inline h-3 w-3 text-[#f3d98c]" />}</span>
                    <i className={on ? "is-on" : ""} title={on ? "explorando agora" : "fora da exploração"} />
                  </div>
                );
              })}
              <p className="text-[10.5px] text-muted-foreground">Na equipe: +15% de dano no chefe por colega no covil e +10% de XP por colega perto.</p>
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

        <div className="xp-panel p-3">
          <p className="xp-eyebrow flex items-center gap-1"><Zap className="h-3 w-3" /> Explorando agora ({online.length + 1})</p>
          <div className="mt-1 space-y-1">
            <div className="xp-mem"><span className="min-w-0 flex-1 truncate text-[12px] font-bold">{myName} (você)</span></div>
            {online.map((o) => (
              <div key={o.id} className="xp-mem">
                <HeroFace id={o.hero} size={20} />
                <span className="min-w-0 flex-1 truncate text-[12px]">{o.name}{o.team && o.team === myTeam ? " 🛡️" : ""}</span>
                {myTeam && o.team !== myTeam && <button className="xp-link" onClick={() => invite(o.id)} title="Convidar para a equipe"><UserPlus className="h-3 w-3" /> Convidar</button>}
                {!myTeam && o.team && <button className="xp-link" onClick={() => joinTeam(o.team!)}><Mail className="h-3 w-3" /> Entrar</button>}
              </div>
            ))}
            {!online.length && <p className="text-[11px] text-muted-foreground">Só você por aqui. Chame a guilda para caçar o chefe!</p>}
          </div>
        </div>

        {loot.length > 0 && (
          <div className="xp-panel p-3">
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
      </aside>

      {reward && (
        <div className="xp-reward" onClick={() => setReward(null)}>
          <div className="xp-reward-card" onClick={(e) => e.stopPropagation()}>
            <p className="xp-eyebrow">Chefe Mundial derrotado!</p>
            <h3 className="font-display text-2xl font-bold">Você ficou em {reward.rank}º de {reward.players}</h3>
            <div className="my-4 flex flex-wrap justify-center gap-3">
              {reward.items.map((it) => (
                <div key={it.id} className="xp-reward-item" style={{ ["--rc" as string]: RARITIES[it.r].color }}>
                  <ItemIcon it={it} size={56} />
                  <b style={{ color: RARITIES[it.r].color }}>{it.name}</b>
                  <small>{RARITIES[it.r].name}</small>
                </div>
              ))}
            </div>
            <p className="text-sm text-muted-foreground">+{fmt(reward.gold)} ouro · +{reward.tickets} pergaminhos · +{reward.chests} Baús de Diamante</p>
            <button className="xp-btn xp-btn-gold mt-4" onClick={() => setReward(null)}>Pegar prêmios</button>
          </div>
        </div>
      )}
    </div>
  );
}

function xpNeed(lvl: number) {
  return Math.round(30 * Math.pow(1.16, lvl - 1));
}

function makeMon(id: number, spot: number, sp: ExploreSpot, best: number): Mon {
  const p = spawnPoint(sp);
  const b = exploreMonster(sp, best);
  const [c1, c2] = MON_COLORS[b.kind];
  return { id, spot, x: p.x, y: p.y, hp: b.hp, max: b.max, atk: b.atk, lvl: b.lvl, elite: b.elite, kind: b.kind, c1, c2, dead: 0, cd: 1, aggro: false, hitAt: 0, face: 1 };
}

function makeDeco() {
  const out: { x: number; y: number; e: string; s: number }[] = [];
  let seed = 7;
  const r = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
  const zones = [...EXPLORE_SPOTS.map((sp) => ({ x: sp.x, y: sp.y, r: sp.r + 10 })), { ...EXPLORE_CAMP }, { ...EXPLORE_BOSS_AREA }];
  for (let i = 0; i < 160; i++) {
    const x = r() * EXPLORE_W, y = r() * EXPLORE_H;
    if (zones.some((z) => Math.hypot(z.x - x, z.y - y) < z.r + 20)) continue;
    const e = y < 600 && x > 1500 ? (r() < 0.5 ? "🪨" : "🔥") : r() < 0.55 ? "🌲" : r() < 0.5 ? "🌳" : r() < 0.5 ? "🪨" : "🌿";
    out.push({ x, y, e, s: 22 + r() * 18 });
  }
  return out.sort((a, b) => a.y - b.y);
}

const DecoLayer = memo(function DecoLayer({ deco }: { deco: { x: number; y: number; e: string; s: number }[] }) {
  return (
    <>
      {deco.map((d, i) => (
        <span key={i} className="xp-deco" style={{ left: d.x, top: d.y, fontSize: d.s }}>{d.e}</span>
      ))}
    </>
  );
});
