import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { Backpack, Coins, FlaskConical, Map as MapIcon, Pause, Play, Store, Swords, X, Sparkles, Trophy } from "lucide-react";
import { LissCharacter, type LissPose } from "@/components/LissCharacter";
import { useLissCtx, useUtaBrain } from "@/components/MascotAssistant";
import { LissAdventurePanel, type AdvTab } from "@/components/LissAdventurePanel";
import {
  KILLS_PER_STAGE, RARITIES, SKILL_CD, SKILL_LEVEL, fmt, monsterFor, scenarioFor, scenarioIndex, useAdvStore, xpReq,
  type Monster,
} from "@/game/adventure";
import { MonsterSprite, decoTile, groundTile } from "@/game/sprites";

type Float = { id: number; x: number; y: number; text: string; cls: string };
type Phase = "walk" | "fight" | "dying" | "dead";

/**
 * Aventura da Liss (estilo Taskbar Hero): ela anda sozinha, enfrenta monstros,
 * ganha ouro, XP e equipamentos, troca de cenário a cada 5 fases.
 */
export function LissAdventure({ className = "" }: { className?: string }) {
  const ctx = useLissCtx();
  if (!ctx || !ctx.enabled) return null;
  return <AdventureInner className={className} />;
}

function AdventureInner({ className }: { className: string }) {
  const ctx = useLissCtx()!;
  const name = ctx.name ?? "Liss";
  const brain = useUtaBrain(ctx);
  const store = useAdvStore(ctx.userId ?? "anon");
  const s = store.s;
  const st = useMemo(() => store.st, [store.ver]); // eslint-disable-line react-hooks/exhaustive-deps
  const stRef = useRef(st);
  stRef.current = st;

  const stage = useRef<HTMLDivElement>(null);
  const far = useRef<HTMLDivElement>(null);
  const near = useRef<HTMLDivElement>(null);
  const monEl = useRef<HTMLDivElement>(null);
  const lissEl = useRef<HTMLDivElement>(null);

  const c = useRef({
    phase: "walk" as Phase,
    m: null as Monster | null,
    mx: 9999,
    pAcc: 0,
    mAcc: 0,
    skill: 0,
    timer: 0,
    scroll: 0,
    hitFlash: 0,
  });
  const [, setFrame] = useState(0);
  const [pose, setPose] = useState<LissPose>("walk");
  const poseRef = useRef<LissPose>("walk");
  const poseLock = useRef(0);
  const [floats, setFloats] = useState<Float[]>([]);
  const [banner, setBanner] = useState<{ text: string; sub?: string; boss?: boolean } | null>(null);
  const [paused, setPaused] = useState(false);
  const pausedRef = useRef(false);
  pausedRef.current = paused;
  const [panel, setPanel] = useState<AdvTab | null>(null);
  const [line, setLine] = useState<string | null>(null);
  const [menu, setMenu] = useState(false);
  const [petals, setPetals] = useState(0);
  const fid = useRef(0);

  const sc = scenarioFor(s.stage);
  const scIdx = scenarioIndex(s.stage);

  const setP = useCallback((p: LissPose, lockMs = 0) => {
    if (lockMs) poseLock.current = performance.now() + lockMs;
    if (poseRef.current !== p) {
      poseRef.current = p;
      setPose(p);
    }
  }, []);

  const float = useCallback((x: number, y: number, text: string, cls: string) => {
    const id = ++fid.current;
    setFloats((f) => [...f.slice(-10), { id, x, y, text, cls }]);
    setTimeout(() => setFloats((f) => f.filter((v) => v.id !== id)), 1000);
  }, []);

  const showBanner = useCallback((text: string, sub?: string, boss?: boolean) => {
    setBanner({ text, sub, boss });
    setTimeout(() => setBanner(null), 2200);
  }, []);

  // ganhos offline + aviso inicial
  useEffect(() => {
    const off = store.offline();
    if (off) {
      setTimeout(
        () =>
          toast.success(`Enquanto você esteve fora (${off.mins} min), a ${name} derrotou ${fmt(off.kills)} monstros`, {
            description: `+${fmt(off.gold)} de ouro · +${fmt(off.xp)} XP${off.up ? ` · subiu ${off.up} nível(is)` : ""}${off.items ? ` · ${off.items} item(ns) na mochila` : ""}`,
          }),
        1200,
      );
    }
    const save = () => store.persist();
    window.addEventListener("beforeunload", save);
    const iv = setInterval(save, 15000);
    return () => {
      save();
      window.removeEventListener("beforeunload", save);
      clearInterval(iv);
    };
  }, [store, name]);

  // falas da IA e comemorações dos bosses marcados no site
  useEffect(() => {
    let t: number | undefined;
    const sayIt = (text: string) => {
      setLine(text);
      clearTimeout(t);
      t = window.setTimeout(() => setLine(null), 7000);
    };
    const onSay = (e: Event) => sayIt((e as CustomEvent<string>).detail);
    const onCheer = () => {
      store.guildChest();
      setP("happy", 1400);
      sayIt("Boss marcado! Ganhei um Baú da Guilda 🎁 Abre lá na mochila!");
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
  }, [store, setP]); // eslint-disable-line react-hooks/exhaustive-deps

  // anúncio de cenário novo
  const lastSc = useRef(scIdx);
  useEffect(() => {
    if (lastSc.current !== scIdx) {
      lastSc.current = scIdx;
      showBanner(`${sc.emoji} ${sc.title}`, `Fase ${s.stage}`);
    }
  }, [scIdx, sc.emoji, sc.title, s.stage, showBanner]);

  // ---------- motor do jogo ----------
  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    let lastFrame = 0;

    const spawn = () => {
      const cc = c.current;
      const boss = store.s.kills >= KILLS_PER_STAGE;
      cc.m = monsterFor(store.s.stage, boss);
      const w = stage.current?.clientWidth ?? 600;
      cc.mx = Math.min(w + 30, Math.max(40, Math.min(w * 0.26, 240)) + 50 + 340);
      cc.phase = "walk";
      cc.mAcc = 0;
      cc.pAcc = 0.5;
      if (boss) showBanner(`⚔️ Chefe: ${cc.m.name}`, `Fase ${store.s.stage}`, true);
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const cc = c.current;
      const sx = store.s;
      const stt = stRef.current;
      const W = stage.current?.clientWidth ?? 600;
      const lissX = Math.max(40, Math.min(W * 0.26, 240));
      const meet = lissX + 50;
      if (sx.hp > stt.hp) sx.hp = stt.hp;
      if (!cc.m) spawn();

      if (!pausedRef.current) {
        if (cc.phase === "walk") {
          cc.scroll += 55 * dt;
          cc.mx -= 85 * dt;
          sx.hp = Math.min(stt.hp, sx.hp + stt.hp * 0.07 * dt);
          if (now > poseLock.current) setP("walk");
          if (cc.mx <= meet) {
            cc.mx = meet;
            cc.phase = "fight";
            if (now > poseLock.current) setP("idle");
          }
        } else if (cc.phase === "fight" && cc.m) {
          const m = cc.m;
          cc.pAcc += dt * stt.aspd;
          cc.mAcc += dt * m.spd;
          if (sx.lvl >= SKILL_LEVEL) cc.skill += dt;

          if (cc.pAcc >= 1) {
            cc.pAcc -= 1;
            const crit = Math.random() * 100 < stt.crit;
            const dmg = Math.max(1, Math.round(stt.atk * (crit ? 2 : 1) * (0.9 + Math.random() * 0.2)));
            m.hp -= dmg;
            cc.hitFlash = now + 140;
            setP(poseRef.current === "attack" ? "attack2" : "attack", 260);
            float(cc.mx + 14, 18, crit ? `${fmt(dmg)}!` : fmt(dmg), crit ? "adv-f-crit" : "adv-f-dmg");
          }
          if (cc.skill >= SKILL_CD && m.hp > 0) {
            cc.skill = 0;
            const dmg = Math.round(stt.atk * 3.5);
            m.hp -= dmg;
            cc.hitFlash = now + 300;
            setP("cast", 600);
            setPetals((p) => p + 1);
            float(cc.mx + 10, 6, `🌸 ${fmt(dmg)}`, "adv-f-skill");
          }
          if (m.hp <= 0) {
            m.hp = 0;
            cc.phase = "dying";
            cc.timer = now + 520;
            const r = store.kill(m);
            float(cc.mx + 8, 26, `+${fmt(r.gold)} ouro`, "adv-f-gold");
            if (r.drop) float(cc.mx, 40, `${RARITIES[r.drop.r].name}!`, `adv-f-drop r${r.drop.r}`);
            if (r.up) {
              float(lissX, 4, `NÍVEL ${store.s.lvl}!`, "adv-f-lvl");
              setP("happy", 1200);
            } else setP("happy", 500);
            if (m.boss) showBanner("🏆 Vitória!", r.advanced ? `Fase ${store.s.stage}` : "Fase dominada");
          } else if (cc.mAcc >= 1) {
            cc.mAcc -= 1;
            const dmg = Math.max(1, Math.round(m.atk * (60 / (60 + stt.def)) * (0.85 + Math.random() * 0.3)));
            sx.hp -= dmg;
            if (now > poseLock.current) setP("hurt", 220);
            float(lissX + 18, 14, `-${fmt(dmg)}`, "adv-f-hurt");
            if (sx.autoPot && sx.hp > 0 && sx.hp < stt.hp * 0.35 && sx.potions > 0) {
              store.usePotion();
              float(lissX + 10, 2, "🧪 +45%", "adv-f-heal");
            }
            if (sx.hp <= 0) {
              sx.hp = 0;
              cc.phase = "dead";
              cc.timer = now + 2600;
              setP("dead", 2600);
              float(lissX, 10, "Derrotada…", "adv-f-hurt");
            }
          }
        } else if (cc.phase === "dying" && now > cc.timer) {
          cc.m = null;
        } else if (cc.phase === "dead" && now > cc.timer) {
          store.died();
          cc.m = null;
          setP("stretch", 900);
        }
      } else if (now > poseLock.current && cc.phase !== "dead") setP("idle");

      // render barato via refs
      if (monEl.current) {
        monEl.current.style.transform = `translateX(${cc.mx}px)`;
        monEl.current.classList.toggle("is-hit", now < cc.hitFlash);
        monEl.current.classList.toggle("is-dying", cc.phase === "dying");
      }
      if (lissEl.current) lissEl.current.style.transform = `translateX(${lissX}px)`;
      if (far.current) far.current.style.backgroundPositionX = `${-cc.scroll * 0.35}px`;
      if (near.current) near.current.style.backgroundPositionX = `${-cc.scroll}px`;
      if (now - lastFrame > 110) {
        lastFrame = now;
        setFrame((f) => (f + 1) % 1e6);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [store, float, setP, showBanner]);

  // viajar pelo mapa reinicia o encontro
  const lastStage = useRef(s.stage);
  useEffect(() => {
    if (lastStage.current !== s.stage && c.current.phase !== "dying") {
      c.current.m = null;
    }
    lastStage.current = s.stage;
  }, [s.stage]);

  const m = c.current.m;
  const hpPct = Math.max(0, Math.min(100, (s.hp / st.hp) * 100));
  const xpPct = Math.min(100, (s.xp / xpReq(s.lvl)) * 100);
  const skillPct = s.lvl >= SKILL_LEVEL ? Math.min(100, (c.current.skill / SKILL_CD) * 100) : 0;
  const weaponColor = s.eq.weapon ? RARITIES[s.eq.weapon.r].color : null;
  const chests = s.chests.c + s.chests.r + s.chests.e + s.chests.g;

  const quick = [
    { icon: Swords, label: "Próximo boss", run: () => setLine(brain.answers.next().text) },
    { icon: Sparkles, label: "Meu progresso", run: () => setLine(brain.answers.progress().text) },
    { icon: Trophy, label: "Quem mais caçou?", run: () => setLine(brain.answers.top().text) },
    { icon: Backpack, label: "Mochila", run: () => { setMenu(false); setPanel("bag"); } },
  ];

  return (
    <div
      ref={stage}
      className={`adv-stage ${className}`}
      style={{ ["--sky1" as string]: sc.sky[0], ["--sky2" as string]: sc.sky[1], ["--deco" as string]: sc.decoColor }}
    >
      <div className="adv-world">
        <div className="adv-sky" />
        <div ref={far} className="adv-far" style={{ backgroundImage: decoTile(sc) }} />
        <div ref={near} className="adv-ground" style={{ backgroundImage: groundTile(sc) }} />
        {petals > 0 && <div key={petals} className="adv-petals" />}
      </div>

      {/* HUD */}
      <div className="adv-hud">
        <button className="adv-chip" onClick={() => setPanel("map")} title="Mapa de cenários">
          <span>{sc.emoji}</span>
          <b className="hidden sm:inline">{sc.title}</b>
          <span className="text-white/70">Fase {s.stage}</span>
          <span className="adv-pips">
            {Array.from({ length: KILLS_PER_STAGE }, (_, i) => (
              <i key={i} className={i < s.kills ? "on" : ""} />
            ))}
            <i className={`boss ${s.kills >= KILLS_PER_STAGE ? "on" : ""}`} />
          </span>
        </button>
        <div className="ml-auto flex items-center gap-1">
          <span className="adv-chip" title={`XP ${fmt(s.xp)} / ${fmt(xpReq(s.lvl))}`}>
            <b>Nv {s.lvl}</b>
            <span className="adv-xp"><span style={{ width: `${xpPct}%` }} /></span>
          </span>
          <span className="adv-chip text-[#ffd34d]" title="Ouro">
            <Coins className="h-3 w-3" /> {fmt(s.gold)}
          </span>
          <button className="adv-chip hidden sm:inline-flex" onClick={() => store.usePotion()} title="Usar poção (cura 45%)">
            <FlaskConical className="h-3 w-3 text-[#ff7ac6]" /> {s.potions}
          </button>
          <button className="adv-btn" onClick={() => setPanel("bag")} title="Mochila e equipamentos">
            <Backpack className="h-3.5 w-3.5" />
            {chests > 0 && <span className="adv-dot">{chests}</span>}
          </button>
          <button className="adv-btn" onClick={() => setPanel("shop")} title="Loja">
            <Store className="h-3.5 w-3.5" />
          </button>
          <button className="adv-btn hidden sm:grid" onClick={() => setPanel("map")} title="Mapa">
            <MapIcon className="h-3.5 w-3.5" />
          </button>
          <button className="adv-btn" onClick={() => setPaused((p) => !p)} title={paused ? "Continuar" : "Pausar"}>
            {paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>

      {/* Monstro */}
      {m && (
        <div ref={monEl} className={`adv-mon ${m.boss ? "is-boss" : ""}`}>
          <div className="adv-bar adv-bar-mon">
            <span style={{ width: `${(m.hp / m.max) * 100}%` }} />
          </div>
          <div className="adv-mon-name">{m.boss ? `👑 ${m.name}` : m.name}</div>
          <MonsterSprite kind={m.kind} c1={m.c1} c2={m.c2} boss={m.boss} />
        </div>
      )}

      {/* Liss */}
      <div ref={lissEl} className="adv-liss">
        {(line || menu) && (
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
        <div className="adv-bar adv-bar-hp" title={`${fmt(s.hp)} / ${fmt(st.hp)} HP`}>
          <span style={{ width: `${hpPct}%` }} />
          {skillPct > 0 && <em style={{ width: `${skillPct}%` }} />}
        </div>
        <div className="adv-liss-fig" onClick={() => setMenu((v) => !v)} role="button" aria-label={`Falar com a ${name}`} title={`${name} — clique para conversar`}>
          <LissCharacter pose={pose} talking={false} weapon={weaponColor} />
        </div>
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
      {paused && <div className="adv-paused">Pausado</div>}

      <LissAdventurePanel store={store} tab={panel} onTab={setPanel} name={name} />
    </div>
  );
}
