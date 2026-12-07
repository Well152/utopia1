import { useEffect, useRef, useState } from "react";
import type { LissPose } from "@/components/LissCharacter";
import { HEROES, fmt, heroStats, type HeroId, type Save } from "@/game/adventure";
import { HeroSprite, lookOf } from "@/game/heroes";
import { CowArt } from "@/components/LissAdventure";
import { sfx, unlockAudio } from "@/game/sfx";

type Unit = {
  side: 0 | 1;
  h: HeroId;
  i: number;
  hp: number;
  max: number;
  atk: number;
  def: number;
  crit: number;
  aspd: number;
  acc: number;
  cds: number[];
  buff: number;
  stun: number;
  pose: LissPose;
  lock: number;
  flags: string[];
  curse: number;
  curseMult: number;
  mods: ReturnType<typeof heroStats>["mods"];
};
type Float = { id: number; x: number; y: number; text: string; cls: string };
type Fx = { id: number; kind: string; x: number; y: number; w?: number; dur: number; rev?: boolean };

const HP_MULT = 3;
const LIMIT = 45;
const GAP = 46;

export function lineupOf(s: Save) {
  return [...s.party].filter((h) => s.heroes[h]?.owned);
}

/** Batalha automática entre dois grupos. Termina quando um lado cai ou o tempo acaba (vence quem tiver mais vida). */
export const ARENAS = [
  { id: "coliseu", name: "Coliseu Utopia" },
  { id: "templo", name: "Templo Sakura" },
  { id: "abismo", name: "Abismo do Vazio" },
];

export function ArenaBattle({ me, foe, meName, foeName, onEnd }: { me: Save; foe: Save; meName: string; foeName: string; onEnd: (won: boolean) => void }) {
  const [arena] = useState(() => ARENAS[Math.floor(Math.random() * ARENAS.length)]);
  const [intro, setIntro] = useState<string | null>("VS");
  const started = useRef(false);
  const cheer = useRef<[number, number]>([0, 0]);
  const nine = useRef<[boolean, boolean]>([false, false]);
  const stage = useRef<HTMLDivElement>(null);
  const [, setFrame] = useState(0);
  const [floats, setFloats] = useState<Float[]>([]);
  const [fx, setFx] = useState<Fx[]>([]);
  const [shake, setShake] = useState(false);
  const [result, setResult] = useState<null | boolean>(null);
  const fid = useRef(0);
  const t0 = useRef(performance.now());
  const shields = useRef<[number, number]>([0, 0]);
  const units = useRef<Unit[]>([]);
  const ended = useRef(false);

  if (!units.current.length) {
    const mk = (s: Save, side: 0 | 1) =>
      lineupOf(s).map((h, i): Unit => {
        const st = heroStats(s, h);
        return {
          side, h, i, hp: st.hp * HP_MULT, max: st.hp * HP_MULT, atk: st.atk, def: st.def, crit: st.crit, aspd: st.aspd,
          acc: Math.random() * 0.5, cds: HEROES[h].skills.map((_, k) => -1 - k * 2 - Math.random()), buff: 0, stun: 0,
          pose: "idle", lock: 0, flags: st.mods.flags, mods: st.mods, curse: 0, curseMult: 1.25,
        };
      });
    units.current = [...mk(me, 0), ...mk(foe, 1)];
  }

  const W = () => stage.current?.clientWidth ?? 700;
  const xOf = (u: Unit) => {
    const mid = W() / 2;
    return u.side === 0 ? mid - 70 - u.i * GAP : mid + 24 + u.i * GAP;
  };

  useEffect(() => {
    const float = (x: number, y: number, text: string, cls: string) => {
      const id = ++fid.current;
      setFloats((f) => [...f.slice(-16), { id, x, y, text, cls }]);
      setTimeout(() => setFloats((f) => f.filter((v) => v.id !== id)), 1000);
    };
    const effect = (kind: string, x: number, y: number, dur = 700, w?: number, rev?: boolean) => {
      const id = ++fid.current;
      setFx((f) => [...f.slice(-24), { id, kind, x, y, w, dur, rev }]);
      setTimeout(() => setFx((f) => f.filter((v) => v.id !== id)), dur);
    };
    const pose = (u: Unit, p: LissPose, lock = 0) => {
      const now = performance.now();
      if (!lock && now < u.lock) return;
      u.pose = p;
      if (lock) u.lock = now + lock;
    };
    const boom = () => {
      setShake(true);
      setTimeout(() => setShake(false), 380);
    };

    // abertura: VS → 3 → 2 → 1 → LUTEM!
    const seq: [string, number][] = [["VS", 0], ["3", 1300], ["2", 1900], ["1", 2500], ["LUTEM!", 3100]];
    unlockAudio();
    const timers = seq.map(([t, d]) => setTimeout(() => { setIntro(t); sfx(t === "LUTEM!" ? "boss" : "click"); }, d));
    timers.push(setTimeout(() => { setIntro(null); started.current = true; t0.current = performance.now(); }, 3700));

    let raf = 0;
    let last = performance.now();
    let lastFrame = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const all = units.current;
      const alive = (side: 0 | 1) => all.filter((u) => u.side === side && u.hp > 0);

      if (!ended.current && started.current) {
        for (const u of all) {
          if (u.hp <= 0) continue;
          const foes = alive(u.side === 0 ? 1 : 0);
          if (!foes.length) break;
          const target = foes.find((f) => f.h === "tora") ?? foes.sort((a, b) => a.i - b.i)[0];
          const ux = xOf(u), tx = xOf(target);
          const dir = u.side === 0 ? 1 : -1;
          if (now < u.stun) continue;
          const buffed = u.h === "kael" && now < u.buff;
          u.acc += dt * u.aspd * (buffed ? 1.7 : 1);
          for (let k = 0; k < u.cds.length; k++) u.cds[k] += dt;

          const dealt = (raw: number, t: Unit, cls: string, text?: string) => {
            let d = Math.max(1, Math.round(raw * (60 / (60 + t.def)) * (now < t.curse ? t.curseMult : 1)));
            const sh = shields.current[t.side];
            if (sh > 0) {
              const ab = Math.min(sh, d);
              shields.current[t.side] -= ab;
              d -= ab;
            }
            t.hp -= d;
            float(xOf(t) + 14, 30, text ?? fmt(d), cls);
            if (t.h === "tora" && t.flags.includes("thorns")) u.hp -= Math.round(d * 0.3);
            const sw = all.find((x) => x.side === t.side && x.h === "sweet" && x.hp > 0 && x.flags.includes("nine"));
            if (t.hp <= 0 && sw && !nine.current[t.side]) {
              nine.current[t.side] = true;
              t.hp = t.max * 0.4;
              effect("heal", xOf(t) - 8, 54, 900);
            }
            if (t.hp <= 0) {
              t.hp = 0;
              pose(t, "dead", 999999);
            } else pose(t, "hurt", 200);
          };

          if (u.acc >= 1) {
            u.acc -= 1;
            const crit = Math.random() * 100 < u.crit + (buffed ? 25 : 0) + (now < cheer.current[u.side] ? 15 : 0);
            const multi = u.h === "kael" && u.flags.includes("multi") && Math.random() < 0.15;
            const raw = u.atk * (crit ? 2 : 1) * (buffed ? 1.2 : 1) * (multi ? 3 : 1) * (0.9 + Math.random() * 0.2);
            if (u.h === "kael") {
              pose(u, u.pose === "shoot" ? "shoot2" : "shoot", 260);
              effect(buffed ? "arrow arrow-green" : "arrow", ux + (dir > 0 ? 30 : 4), 92, 220, Math.abs(tx - ux) - 20, dir < 0);
            } else if (u.h === "rubi") {
              pose(u, u.pose === "shoot" ? "shoot2" : "shoot", 200);
              effect("arrow arrow-slashwave", ux + (dir > 0 ? 30 : 4), 92, 160, Math.abs(tx - ux) - 20, dir < 0);
            } else if (u.h === "nyra" || u.h === "grigri") {
              pose(u, "cast", 320);
              effect(u.h === "grigri" ? "orb orb-void" : "orb", ux + (dir > 0 ? 30 : 4), 86, 260, Math.abs(tx - ux) - 20, dir < 0);
            } else if (u.h === "sweet") {
              pose(u, u.pose === "attack" ? "attack2" : "attack", 200);
              effect("scratch", tx + 10, 84, 260);
            } else {
              pose(u, u.pose === "attack" ? "attack2" : "attack", 260);
              if (crit) effect("slash", tx + 4, 74, 300);
            }
            dealt(raw, target, crit ? "adv-f-crit" : buffed ? "adv-f-poison" : "adv-f-dmg");
            sfx(crit ? "crit" : u.h === "kael" ? "arrow" : u.h === "rubi" ? "swing" : u.h === "nyra" || u.h === "grigri" ? "magic" : "hit");
          }

          const sk = HEROES[u.h].skills;
          for (let k = 0; k < sk.length && target.hp > 0; k++) {
            if (u.cds[k] < Math.max(4, sk[k].cd - u.mods.cdr)) continue;
            u.cds[k] = 0;
            sfx(({ liss: "heal", kael: k === 0 ? "buff" : "arrow", nyra: "meteor", tora: "shield", tome: "moo", grigri: "magic", sweet: "meow", rubi: "magic" } as const)[u.h]);
            if (u.h === "liss") {
              pose(u, "cast", 700);
              effect("petals", tx - 30, 30, 1100);
              dealt(u.atk * 2.5, target, "adv-f-skill", "🌸");
              for (const a of alive(u.side)) {
                a.hp = Math.min(a.max, a.hp + a.max * (0.18 + u.mods.heal / 100));
                effect("heal", xOf(a) - 8, 54, 900);
              }
            } else if (u.h === "kael" && k === 0) {
              u.buff = now + 8000 + u.mods.buffTime * 1000;
              pose(u, "eat", 700);
              effect("herb", ux - 14, 40, 1200);
            } else if (u.h === "kael") {
              pose(u, "shoot", 400);
              const w = Math.abs(tx - ux) + 10;
              effect("pierce", dir > 0 ? ux + 30 : tx, 90, 450, w);
              dealt(u.atk * 4 * (1 + u.mods.skillPct / 100), target, "adv-f-skill", "🏹");
            } else if (u.h === "nyra") {
              pose(u, "cast", 900);
              effect("meteor", tx - 16, -4, 900);
              setTimeout(boom, 380);
              target.stun = now + 1500 + u.mods.stun * 1000;
              dealt(u.atk * 5 * (1 + u.mods.skillPct / 100), target, "adv-f-meteor", "☄️");
            } else if (u.h === "tome") {
              const herd = u.flags.includes("herd");
              pose(u, "cast", 700);
              effect("cow", dir > 0 ? ux - 30 : ux + 30, 92, 650, Math.abs(tx - ux) + 20, dir < 0);
              float(ux, 36, "MUUU! 🐄", "adv-f-cow");
              const tgt = target;
              setTimeout(() => {
                if (tgt.hp <= 0 || ended.current) return;
                boom();
                dealt(u.atk * 4.5 * (1 + u.mods.skillPct / 100) * (herd ? 2 : 1), tgt, "adv-f-skill", "🐄");
                tgt.stun = performance.now() + 1000;
              }, 520);
            } else if (u.h === "rubi") {
              const shots = u.flags.includes("storm") ? 10 : 6;
              pose(u, "cast", 140 * shots);
              float(ux, 36, "Tempestade de Cortes! 🌸", "adv-f-skill");
              const tgt = target;
              for (let q = 0; q < shots; q++) {
                setTimeout(() => {
                  if (tgt.hp <= 0 || ended.current) return;
                  sfx("swing");
                  effect("arrow arrow-slashwave", ux + (dir > 0 ? 30 : 4), 84 + (q % 3) * 6, 150, Math.abs(tx - ux) - 20, dir < 0);
                  dealt(u.atk * 1.1 * (1 + u.mods.skillPct / 100) * (q === shots - 1 ? 2 : 1), tgt, q === shots - 1 ? "adv-f-crit" : "adv-f-skill", "🌸");
                }, 100 + q * 120);
              }
            } else if (u.h === "grigri") {
              pose(u, "cast", 800);
              effect("void", tx - 20, 50, 1000);
              target.curse = now + 6000 + u.mods.buffTime * 1000;
              target.curseMult = u.flags.includes("pact") ? 1.5 : 1.25;
              dealt(u.atk * 3.5 * (1 + u.mods.skillPct / 100), target, "adv-f-void", "🔮");
            } else if (u.h === "sweet") {
              pose(u, "happy", 900);
              effect("charm", tx - 20, 46, 1200);
              target.stun = now + 2000;
              cheer.current[u.side] = now + 6000;
              for (const a of alive(u.side)) {
                a.hp = Math.min(a.max, a.hp + a.max * (0.1 + u.mods.heal / 100));
                effect("heal", xOf(a) - 8, 54, 900);
              }
            } else if (u.h === "tora") {
              pose(u, "cast", 800);
              shields.current[u.side] = u.max * (0.12 + u.mods.shieldPct / 100);
              effect("shock", ux - 20, 64, 700);
            }
          }
        }
        for (const u of all) if (u.hp > 0 && now > u.lock) u.pose = "idle";

        const a = alive(0), b = alive(1);
        const elapsed = (now - t0.current) / 1000;
        if (!a.length || !b.length || elapsed > LIMIT) {
          ended.current = true;
          const pct = (side: 0 | 1) => {
            const us = all.filter((u) => u.side === side);
            return us.reduce((x, u) => x + u.hp, 0) / us.reduce((x, u) => x + u.max, 0);
          };
          const won = b.length === 0 ? true : a.length === 0 ? false : pct(0) >= pct(1);
          for (const u of all) if (u.hp > 0) pose(u, (u.side === 0) === won ? "happy" : "idle", 99999);
          setResult(won);
          sfx(won ? "victory" : "defeat");
          setTimeout(() => onEnd(won), 1400);
        }
      }
      if (now - lastFrame > 90) {
        lastFrame = now;
        setFrame((f) => (f + 1) % 1e6);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      timers.forEach(clearTimeout);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const elapsed = started.current ? Math.min(LIMIT, (performance.now() - t0.current) / 1000) : 0;
  const teamHp = (side: 0 | 1) => {
    const us = units.current.filter((u) => u.side === side);
    return (us.reduce((x, u) => x + u.hp, 0) / Math.max(1, us.reduce((x, u) => x + u.max, 0))) * 100;
  };

  return (
    <div className="arena-wrap">
      <div className="arena-top">
        <div className="arena-side">
          <b>{meName}</b>
          <span className="arena-team-bar"><span style={{ width: `${teamHp(0)}%` }} /></span>
        </div>
        <span className="arena-clock">{result !== null ? "FIM" : !started.current ? "⚔️" : `${Math.ceil(LIMIT - elapsed)}s`}</span>
        <div className="arena-side is-right">
          <b>{foeName}</b>
          <span className="arena-team-bar is-foe"><span style={{ width: `${teamHp(1)}%` }} /></span>
        </div>
      </div>
      <div ref={stage} className={`arena-stage arena-${arena.id} ${shake ? "is-shake" : ""}`}>
        <div className="arena-bg">
          <div className="arena-stands" />
          <div className="arena-crowd" />
          <span className="arena-torch l" /><span className="arena-torch r" />
          <span className="arena-banner l" /><span className="arena-banner r" />
        </div>
        <div className="arena-floor" />
        <span className="arena-name">{arena.name}</span>
        {units.current.map((u) => {
          const s = u.side === 0 ? me : foe;
          const lk = lookOf(s, u.h);
          return (
            <div key={`${u.side}-${u.h}`} className={`arena-unit ${u.side ? "is-foe" : ""} ${u.hp <= 0 ? "is-down" : ""} ${performance.now() < u.buff ? "is-buffed" : ""}`} style={{ transform: `translateX(${xOf(u)}px)` }}>
              <div className="adv-bar adv-bar-hp"><span style={{ width: `${(u.hp / u.max) * 100}%` }} /></div>
              {performance.now() < u.stun && <span className="arena-stun">💫</span>}
              <div className="arena-fig">
                <HeroSprite id={u.h} pose={u.pose} weapon={lk.weapon} wr={lk.wr} look={lk.look} />
              </div>
            </div>
          );
        })}
        {shields.current[0] > 0 && <div className="arena-shield" style={{ left: W() / 2 - 80 - (units.current.filter((u) => u.side === 0).length - 1) * GAP, width: (units.current.filter((u) => u.side === 0).length - 1) * GAP + 64 }} />}
        {shields.current[1] > 0 && <div className="arena-shield" style={{ left: W() / 2 + 16, width: (units.current.filter((u) => u.side === 1).length - 1) * GAP + 64 }} />}
        {fx.map((f) => (
          <span key={f.id} className={`fx fx-${f.kind} ${f.rev ? "fx-rev" : ""}`} style={{ left: f.x, top: f.y, ["--w" as string]: `${f.w ?? 0}px`, ["--dur" as string]: `${f.dur}ms` }}>
            {f.kind === "cow" && <CowArt />}
          </span>
        ))}
        {intro && (
          <div key={intro} className={`arena-intro ${intro === "VS" ? "is-vs" : ""}`}>
            {intro === "VS" ? (
              <>
                <b className="l">{meName}</b>
                <span>VS</span>
                <b className="r">{foeName}</b>
              </>
            ) : (
              <span>{intro}</span>
            )}
          </div>
        )}
        {floats.map((f) => (
          <span key={f.id} className={`adv-float ${f.cls}`} style={{ left: f.x, top: f.y }}>{f.text}</span>
        ))}
        {result !== null && <div className={`arena-result ${result ? "win" : "lose"}`}>{result ? "VITÓRIA!" : "DERROTA"}</div>}
      </div>
    </div>
  );
}
