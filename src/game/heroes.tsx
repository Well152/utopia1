import { LissCharacter, HeadAcc, BackAcc, weaponAngle, type LissPose, type Look } from "@/components/LissCharacter";
import { RARITIES, cosById, skinById, type HeroId, type Save } from "./adventure";
import { GearArmor, GearAmulet, GearBoot, GearGlove, GearHelm } from "./ItemArt";

/**
 * Heróis do grupo. Todos usam as mesmas camadas da Liss (l-all, l-leg-*, l-arm-*, l-head)
 * para reaproveitar as animações de andar, atacar, comemorar etc.
 */
/** aparência do herói a partir do save (roupa, acessórios e arma) */
export function lookOf(s: Save, h: HeroId): { look: Look; weapon: string | null; wr: number } {
  const e = s.cos?.eq?.[h] ?? {};
  const o = cosById(e.outfit), hd = cosById(e.head), bk = cosById(e.back);
  const sk = skinById(e.skin);
  const w = s.heroes[h].eq.weapon;
  // skin do herói substitui roupa, cabeça e costas
  const base = sk
    ? { o1: sk.o1, o2: sk.o2, head: sk.head, hc1: sk.hc1, hc2: sk.hc2, back: sk.back, bc1: sk.bc1, bc2: sk.bc2, aura: sk.aura, skinId: sk.id }
    : { o1: o?.c1, o2: o?.c2, head: hd?.id, hc1: hd?.c1, hc2: hd?.c2, back: bk?.id, bc1: bk?.c1, bc2: bk?.c2 };
  return {
    look: {
      ...base,
      gear: {
        helm: s.heroes[h].eq.helm?.r, armor: s.heroes[h].eq.armor?.r, gloves: s.heroes[h].eq.gloves?.r,
        boots: s.heroes[h].eq.boots?.r, amulet: s.heroes[h].eq.amulet?.r, ring: s.heroes[h].eq.ring?.r,
      },
    },
    weapon: w ? RARITIES[w.r].color : null,
    wr: w?.r ?? 0,
  };
}

export function HeroSprite(props: { id: HeroId; pose: LissPose; weapon?: string | null; wr?: number; look?: Look; talking?: boolean }) {
  const aura = props.look?.aura;
  if (!aura) return <HeroSpriteInner {...props} />;
  return (
    <span className="hero-aura" style={{ ["--aura" as string]: aura }}>
      <HeroSpriteInner {...props} />
    </span>
  );
}

/* ---------------- Samy (id interno "rubi") — sprites da ficha original do dono ----------------
 * Cada quadro foi recortado da arte enviada (fundo transparente), sem redesenhar.
 * Fica no mesmo padrão dos outros heróis: viewBox 100×150, pés em y≈142, grupo .l-all
 * (recebe as animações de pulo, dano, morte e recuo do CSS) e classes pose-*.
 * As poses trocam o quadro: parada, andando (2 quadros), correndo (2), atirando (2) e habilidade (2). */
const SAMY_FRAMES = {
  idle: { x: 19.52, y: 14.0, w: 62.44, h: 128.0 },
  walk1: { x: 19.53, y: 20.66, w: 71.01, h: 121.34 },
  walk2: { x: 19.52, y: 14.0, w: 62.44, h: 128.0 },
  run1: { x: 24.12, y: 27.19, w: 73.57, h: 114.81 },
  run2: { x: 14.27, y: 29.48, w: 72.14, h: 112.52 },
  shoot1: { x: 5.21, y: 35.37, w: 80.89, h: 106.63 },
  shoot2: { x: -3.24, y: 35.66, w: 76.22, h: 106.34 },
  cast1: { x: 0.7, y: 30.49, w: 112.59, h: 111.51 },
  cast2: { x: -5.24, y: 33.7, w: 107.93, h: 108.3 },
} as const;
type SamyFrame = keyof typeof SAMY_FRAMES;
const SAMY_SKIN_FILTER: Record<string, string> = {
  "sk-rubi-noite": "brightness(.82) saturate(1.25)",
  "sk-rubi-gelo": "hue-rotate(185deg) saturate(.9) brightness(1.08)",
  "sk-rubi-estrela": "hue-rotate(320deg) brightness(1.12) saturate(1.15)",
  "sk-rubi-apoiadora": "saturate(1.25) contrast(1.05)",
};
function SamySprite({ pose, skin }: { pose: LissPose; skin?: string }) {
  const f = (name: SamyFrame, cls: string) => {
    const r = SAMY_FRAMES[name];
    return <image key={cls} className={`sf ${cls}`} href={`/heroes/samy/${name}.webp`} x={r.x} y={r.y} width={r.w} height={r.h} preserveAspectRatio="none" />;
  };
  return (
    <svg viewBox="0 0 100 150" className={`liss hero-samy pose-${pose}`} aria-hidden overflow="visible">
      <ellipse className="l-shadow" cx="50" cy="146" rx="20" ry="3.5" fill="#000" opacity=".35" />
      <g className="l-all" style={{ filter: skin ? SAMY_SKIN_FILTER[skin] : undefined }}>
        {f("idle", "sf-idle")}
        {f("walk1", "sf-walk1")}
        {f("walk2", "sf-walk2")}
        {f("run1", "sf-run1")}
        {f("run2", "sf-run2")}
        {f("shoot1", "sf-shoot1")}
        {f("shoot2", "sf-shoot2")}
        {f("cast1", "sf-cast1")}
        {f("cast2", "sf-cast2")}
      </g>
    </svg>
  );
}

function HeroSpriteInner({ id, pose, weapon, wr = 0, look, talking = false }: { id: HeroId; pose: LissPose; weapon?: string | null; wr?: number; look?: Look; talking?: boolean }) {
  if (id === "liss") return <LissCharacter pose={pose} talking={talking} weapon={weapon} wr={wr} look={look} />;
  if (id === "rubi") return <SamySprite pose={pose} skin={look?.skinId} />;
  const Body = { kael: Kael, nyra: Nyra, tora: Tora, grigri: Grigri, tome: Tome, sweet: Sweet, rubi: Rubi }[id as Exclude<HeroId, "liss">];
  return (
    <svg viewBox="0 0 100 150" className={`liss hero-${id} pose-${pose}`} aria-hidden>
      <ellipse className="l-shadow" cx="50" cy="146" rx="20" ry="3.5" fill="#000" opacity=".35" />
      <Body w={weapon ?? "#a3acb9"} r={wr} look={look ?? {}} pose={pose} />
      <g className="l-fx l-hearts">
        <path d="M14 30 c-2.5 -3.5 -8 -1 -5 3.5 l5 5 l5 -5 c3 -4.5 -2.5 -7 -5 -3.5z" fill="#ffd34d" />
        <path d="M88 22 c-2 -3 -6 -1 -4 2.8 l4 4 l4 -4 c2 -3.8 -2 -5.8 -4 -2.8z" fill="#fff3a0" />
      </g>
    </svg>
  );
}

const shoe = (x: number) => (
  <>
    <path d={`M${x - 4} 134 q0 -4 6 -4 h8 q5 0 5 4 v4 h-19z`} fill="#141418" stroke="#000" strokeWidth=".8" />
    <path d={`M${x - 4} 138 h19 v2 q0 2 -2 2 h-15 q-2 0 -2 -2z`} fill="#2a2a30" />
  </>
);

/* ---------------- Kael — arqueiro (óculos escuros, camisa branca, bolsa transversal) ---------------- */
function Kael({ w, r, look }: { w: string; r: number; look: Look }) {
  const shirt = look.o1 ?? "#f6f6fa", pants = look.o2 ?? "#1a1a20";
  return (
    <g className="l-all">
      <BackAcc look={look} />
      {/* aljava nas costas */}
      <g transform="rotate(-18 34 86)">
        <rect x="28" y="70" width="10" height="30" rx="3" fill="#5a3a24" stroke="#2a1a10" strokeWidth=".8" />
        <path d="M30 70 l-1 -8 M33 70 l0 -9 M36 70 l1 -8" stroke="#c9a06a" strokeWidth="1.2" />
        <path d="M28 62 l2 -3 l2 3z M32 61 l1.5 -3 l1.5 3z M36 62 l2 -3 l1 3z" fill="#4ade80" />
      </g>
      <g className="l-leg l-leg-l">
        <path d="M38 102 L49 102 L48 132 L37 132 Z" fill={pants} stroke="#0a0a0e" strokeWidth="1" />
        {shoe(36)}
        <GearBoot r={look.gear?.boots} x={32} />
      </g>
      <g className="l-leg l-leg-r">
        <path d="M51 102 L62 102 L63 132 L52 132 Z" fill={pants} stroke="#0a0a0e" strokeWidth="1" />
        {shoe(51)}
        <GearBoot r={look.gear?.boots} x={47} />
      </g>
      <g className="l-torso">
        <path d="M31 74 Q50 67 69 74 L68 101 Q50 104 32 101 Z" fill={shirt} stroke="#b9b9c8" strokeWidth="1.1" />
        <path d="M42 70 L50 79 L58 70 L55 67 L50 73 L45 67 Z" fill="#ffffff" stroke="#b9b9c8" strokeWidth=".9" />
        <path d="M50 79 V100" stroke="#d6d6e0" strokeWidth=".8" />
        <circle cx="50" cy="84" r=".9" fill="#c9c9d6" /><circle cx="50" cy="91" r=".9" fill="#c9c9d6" />
        {/* cinto */}
        <rect x="32" y="98" width="36" height="5" rx="1" fill="#141418" />
        <rect x="47" y="98.4" width="7" height="4.2" rx=".6" fill="none" stroke="#b8bcc6" strokeWidth="1" />
        {/* alça transversal */}
        <path d="M35 72 L66 100" stroke="#3a2a22" strokeWidth="4.2" strokeLinecap="round" />
        <rect x="45" y="80" width="5" height="4" rx=".6" fill="none" stroke="#1a1210" strokeWidth="1" transform="rotate(42 47 82)" />
        <GearArmor r={look.gear?.armor} />
        <GearAmulet r={look.gear?.amulet} />
      </g>
      <g className="l-arm l-arm-l">
        <path d="M34 76 Q26 86 29 95" stroke={shirt} strokeWidth="9" strokeLinecap="round" fill="none" />
        <path d="M27.5 92 h6" stroke="#d6d6e2" strokeWidth="3" strokeLinecap="round" />
        <circle cx="29" cy="98" r="4" fill="#efc2a6" stroke="#c99a80" strokeWidth=".6" />
        <GearGlove r={look.gear?.gloves} cx={29} cy={98} />
      </g>
      <g className="l-arm l-arm-r">
        <path d="M66 76 Q74 86 71 95" stroke={shirt} strokeWidth="9" strokeLinecap="round" fill="none" />
        <path d="M68 92 h6" stroke="#d6d6e2" strokeWidth="3" strokeLinecap="round" />
        {/* arco: a empunhadura passa por dentro da mão */}
        <g className={`l-weapon wr${r}`} style={{ ["--wc" as string]: w }}>
          <path d="M72 74 Q90 98 72 122" stroke="#5a3a24" strokeWidth="3.2" fill="none" strokeLinecap="round" />
          <path d="M72 74 Q90 98 72 122" stroke={w} strokeWidth="1.3" fill="none" opacity=".95" />
          <path d="M72 74 L72 122" stroke="#e8e8f0" strokeWidth=".7" />
          <path className="l-arrow" d="M56 98 H90 M88 96 l3 2 l-3 2" stroke="#c9a06a" strokeWidth="1.3" fill="none" />
          {r >= 3 && <circle className="l-spark" cx="81" cy="98" r="2" fill={w} />}
        </g>
        <circle cx="72" cy="98" r="4.2" fill="#efc2a6" stroke="#c99a80" strokeWidth=".6" />
        <path d="M69.5 96.5 h5 M69.5 99 h5" stroke="#c99a80" strokeWidth=".5" />
        <GearGlove r={look.gear?.gloves} cx={72} cy={98} />
      </g>
      <g className="l-head">
        <ellipse cx="27" cy="46" rx="4" ry="6" fill="#efc2a6" stroke="#c99a80" strokeWidth=".6" />
        <ellipse cx="73" cy="46" rx="4" ry="6" fill="#efc2a6" stroke="#c99a80" strokeWidth=".6" />
        <path d="M29 36 Q29 64 50 68 Q71 64 71 36 Q71 18 50 18 Q29 18 29 36 Z" fill="#f3c9ad" />
        {/* barba por fazer */}
        <path d="M31 46 Q32 64 50 67 Q68 64 69 46 Q66 58 58 60 Q50 57 42 60 Q34 58 31 46 Z" fill="#6a5040" opacity=".45" />
        <path d="M43 57 Q50 54 57 57 Q50 56.5 43 57 Z" fill="#4a3428" opacity=".7" />
        <path d="M46 60.5 Q50 62 54 60.5" stroke="#b9786a" strokeWidth="1.2" fill="none" strokeLinecap="round" />
        {/* cabelo com degradê */}
        <path d="M29 38 Q28 14 50 12 Q73 13 71 38 Q70 30 66 28 Q60 22 50 23 Q38 23 33 30 Q30 33 29 38 Z" fill="#2a2320" />
        <path d="M29 38 Q29 32 32 29 L32 40 Z M71 38 Q71 32 68 29 L68 40 Z" fill="#5a524c" opacity=".7" />
        <path d="M36 17 Q50 11 66 18 M40 15 Q52 12 62 15" stroke="#4a3e38" strokeWidth="1" fill="none" />
        {/* óculos escuros */}
        <g className="l-glasses">
          <path d="M30 40 h40" stroke="#3a1a1a" strokeWidth="2" />
          <rect x="31" y="39" width="17" height="11" rx="3" fill="#120a0c" stroke="#3a1a1a" strokeWidth="1.6" />
          <rect x="52" y="39" width="17" height="11" rx="3" fill="#120a0c" stroke="#3a1a1a" strokeWidth="1.6" />
          <g className="l-glint">
            <path d="M34 42 l4 0" stroke="#fff" strokeWidth="1.2" strokeLinecap="round" opacity=".7" />
            <path d="M55 42 l4 0" stroke="#fff" strokeWidth="1.2" strokeLinecap="round" opacity=".7" />
          </g>
        </g>
        {/* folhinha (erva verde) aparece na boca ao usar a habilidade */}
        <path className="l-herb" d="M52 61 q6 -1 9 -5 q-5 0 -9 5z" fill="#4ade80" stroke="#1f7a3a" strokeWidth=".6" />
        {!look.head && <GearHelm r={look.gear?.helm} y={27} />}
        <HeadAcc look={look} y={2} />
      </g>
    </g>
  );
}

/* ---------------- Nyra — maga ---------------- */
function Nyra({ w, r, look }: { w: string; r: number; look: Look }) {
  const robe = look.o1 ?? "#4c2a8a", trim = look.o2 ?? "#ffd34d";
  return (
    <g className="l-all">
      <BackAcc look={look} />
      <g className="l-leg l-leg-l">
        <path d="M40 112 L48 112 L47 132 L39 132 Z" fill="#2a2040" />
        {shoe(38)}
        <GearBoot r={look.gear?.boots} x={34} />
      </g>
      <g className="l-leg l-leg-r">
        <path d="M52 112 L60 112 L61 132 L53 132 Z" fill="#2a2040" />
        {shoe(51)}
        <GearBoot r={look.gear?.boots} x={47} />
      </g>
      <g className="l-torso">
        <path d="M33 74 Q50 67 67 74 L74 118 Q50 124 26 118 Z" fill={robe} stroke="#1e1038" strokeWidth="1.2" />
        <path d="M50 76 L50 120" stroke="#c9a0ff" strokeWidth="1.2" />
        <path d="M27 116 Q50 122 73 116" stroke={trim} strokeWidth="1.6" fill="none" />
        <rect x="34" y="94" width="32" height="4" rx="1" fill="#2a1650" />
        <circle cx="50" cy="96" r="2.6" fill="#ffd34d" />
        <GearArmor r={look.gear?.armor} w={0.9} />
        <GearAmulet r={look.gear?.amulet} />
      </g>
      <g className="l-arm l-arm-l">
        <path d="M35 76 Q27 86 30 96" stroke={robe} strokeWidth="9" strokeLinecap="round" fill="none" />
        <circle cx="30" cy="99" r="3.6" fill="#ffe3d6" />
        <GearGlove r={look.gear?.gloves} cx={30} cy={99} />
      </g>
      <g className="l-arm l-arm-r">
        <path d="M65 76 Q73 86 70 96" stroke={robe} strokeWidth="9" strokeLinecap="round" fill="none" />
        <g className={`l-weapon wr${r}`} style={{ ["--wc" as string]: w }}>
          <path d="M69 130 L75 70" stroke="#6a4a2a" strokeWidth="3.2" strokeLinecap="round" />
          <path d="M71 70 q4 -7 8 0" stroke="#c9a06a" strokeWidth="1.6" fill="none" />
          <circle className="l-orb" cx="75" cy="63" r={5.5 + r * 0.4} fill={w} stroke="#fff" strokeWidth=".8" />
          <circle cx="73.5" cy="61.5" r="1.6" fill="#fff" opacity=".8" />
        </g>
        <circle cx="72" cy="99" r="4" fill="#ffe3d6" stroke="#d9a593" strokeWidth=".5" />
        <GearGlove r={look.gear?.gloves} cx={72} cy={99} />
      </g>
      <g className="l-head">
        <path d="M24 44 Q22 70 30 78 L40 70 L60 70 L70 78 Q78 70 76 44 Z" fill="#1e2a5a" />
        <ellipse cx="50" cy="46" rx="21" ry="20" fill="#ffe8de" />
        <path d="M29 42 Q32 28 50 28 Q68 28 71 42 Q60 36 50 40 Q40 36 29 42 Z" fill="#2a3a7a" />
        <ellipse cx="42" cy="49" rx="2.6" ry="3.2" fill="#2a1a4a" />
        <ellipse cx="58" cy="49" rx="2.6" ry="3.2" fill="#2a1a4a" />
        <circle cx="43" cy="48" r=".9" fill="#fff" /><circle cx="59" cy="48" r=".9" fill="#fff" />
        <ellipse cx="36" cy="56" rx="3" ry="1.6" fill="#ff9fcf" opacity=".5" />
        <ellipse cx="64" cy="56" rx="3" ry="1.6" fill="#ff9fcf" opacity=".5" />
        <path d="M47 58 Q50 60 53 58" stroke="#b9486f" strokeWidth="1.3" fill="none" strokeLinecap="round" />
        {/* chapéu */}
        <path d="M14 34 Q50 22 86 34 Q50 42 14 34 Z" fill="#3a1f6e" stroke="#1e1038" strokeWidth="1" />
        <path d="M30 32 Q40 0 66 -6 Q58 8 64 30 Z" fill={robe} stroke="#1e1038" strokeWidth="1" />
        <path d="M31 30 Q50 25 64 29" stroke="#ffd34d" strokeWidth="2.4" fill="none" />
        <path d="M50 14 l1.5 3 l3 .5 l-2.2 2 l.6 3 l-2.9 -1.5 l-2.9 1.5 l.6 -3 l-2.2 -2 l3 -.5z" fill="#ffd34d" />
        {!look.head && <GearHelm r={look.gear?.helm} y={36} />}
        <HeadAcc look={look} y={16} />
      </g>
    </g>
  );
}

/* ---------------- Tora — guardião ---------------- */
function Tora({ w, r, look }: { w: string; r: number; look: Look }) {
  const plate = look.o1 ?? "#a8b0c2", accent = look.o2 ?? "#fbbf24";
  return (
    <g className="l-all">
      <BackAcc look={look} />
      <g className="l-leg l-leg-l">
        <path d="M36 102 L48 102 L47 132 L36 132 Z" fill="#6a7080" stroke="#2a2e38" strokeWidth="1" />
        {shoe(35)}
        <GearBoot r={look.gear?.boots} x={31} />
      </g>
      <g className="l-leg l-leg-r">
        <path d="M52 102 L64 102 L64 132 L53 132 Z" fill="#6a7080" stroke="#2a2e38" strokeWidth="1" />
        {shoe(51)}
        <GearBoot r={look.gear?.boots} x={47} />
      </g>
      <g className="l-arm l-arm-l">
        <path d="M33 76 Q24 86 27 96" stroke="#8a93a6" strokeWidth="10" strokeLinecap="round" fill="none" />
        <circle cx="27" cy="99" r="4" fill="#e6b898" />
        <GearGlove r={look.gear?.gloves} cx={27} cy={99} />
        <path d="M27 99 L14 82" stroke="#6a4a2a" strokeWidth="3" strokeLinecap="round" />
        <rect x="6" y="74" width="14" height="10" rx="2" fill="#9aa3b4" stroke="#3a3e48" strokeWidth="1" transform="rotate(-40 13 79)" />
      </g>
      <g className="l-torso">
        <path d="M28 74 Q50 64 72 74 L71 102 Q50 107 29 102 Z" fill={plate} stroke="#3a3e48" strokeWidth="1.3" />
        <path d="M36 78 Q50 72 64 78 L62 96 Q50 100 38 96 Z" fill="#c9d0de" stroke="#5a6070" strokeWidth=".8" />
        <path d="M50 78 L50 98" stroke={accent} strokeWidth="2" />
        <circle cx="31" cy="76" r="6" fill="#8a93a6" stroke="#3a3e48" />
        <circle cx="69" cy="76" r="6" fill="#8a93a6" stroke="#3a3e48" />
        <GearArmor r={look.gear?.armor} w={1.15} />
        <GearAmulet r={look.gear?.amulet} />
      </g>
      <g className="l-head">
        <path d="M28 46 Q28 18 50 17 Q72 18 72 46 L72 60 Q50 70 28 60 Z" fill={plate} stroke="#3a3e48" strokeWidth="1.3" />
        <path d="M32 44 h36 v6 h-36z" fill="#1a1c22" />
        <path className="mon-glow" d="M36 46 h10 M54 46 h10" stroke="#ffd34d" strokeWidth="1.6" />
        <path d="M50 18 L50 66" stroke={accent} strokeWidth="2" />
        <path d="M48 17 Q44 2 60 -2 Q54 8 56 18 Z" fill="#e0402a" stroke="#7a1a10" strokeWidth=".8" />
        <path d="M34 58 Q50 64 66 58" stroke="#5a6070" strokeWidth="1" fill="none" />
        {!look.head && <GearHelm r={look.gear?.helm} y={30} />}
        <HeadAcc look={look} y={4} />
      </g>
      <g className="l-arm l-arm-r">
        <path d="M67 76 Q76 86 73 96" stroke="#8a93a6" strokeWidth="10" strokeLinecap="round" fill="none" />
        <circle cx="73" cy="99" r="4" fill="#e6b898" />
        <GearGlove r={look.gear?.gloves} cx={73} cy={99} />
        <g className={`l-weapon wr${r}`} style={{ ["--wc" as string]: w }}>
          <path d="M66 82 Q84 80 86 90 Q86 112 74 120 Q62 112 62 90 Q62 84 66 82 Z" fill="#5a6070" stroke={w} strokeWidth="2.4" />
          <path d="M74 88 l3 7 l7 .5 l-5.5 4.5 l2 7 l-6.5 -4 l-6.5 4 l2 -7 l-5.5 -4.5 l7 -.5z" fill="#fbbf24" opacity=".9" />
        </g>
      </g>
    </g>
  );
}

/* ---------------- Grigri — feiticeira sombria (cabelo cacheado, vestido roxo, chama na mão) ---------------- */
function Grigri({ w, r, look }: { w: string; r: number; look: Look }) {
  const dress = look.o1 ?? "#2a1834", trim = look.o2 ?? "#a855f7";
  const curls = [
    [26, 30, 9], [22, 44, 9], [20, 58, 9], [22, 72, 8], [28, 84, 7], [74, 30, 9], [78, 44, 9], [80, 58, 9], [78, 72, 8], [72, 84, 7],
    [34, 16, 9], [50, 11, 10], [66, 16, 9], [40, 12, 8], [60, 12, 8],
  ];
  return (
    <g className="l-all">
      <BackAcc look={look} />
      <g className="l-hair-back">
        {curls.map(([x, y, rr], i) => <circle key={i} cx={x} cy={y} r={rr} fill={i % 2 ? "#1a1418" : "#221a20"} stroke="#0a0608" strokeWidth=".6" />)}
      </g>
      <g className="l-leg l-leg-l">
        <path d="M39 108 L48 108 L47 132 L38 132 Z" fill="#16101c" />
        <rect x="38" y="116" width="9" height="2.4" fill={trim} />
        {shoe(37)}
        <GearBoot r={look.gear?.boots} x={33} />
      </g>
      <g className="l-leg l-leg-r">
        <path d="M52 108 L61 108 L62 132 L53 132 Z" fill="#16101c" />
        <rect x="53" y="116" width="9" height="2.4" fill={trim} />
        {shoe(51)}
        <GearBoot r={look.gear?.boots} x={47} />
      </g>
      <g className="l-torso">
        <path d="M34 92 Q50 88 66 92 L74 114 Q50 120 26 114 Z" fill={dress} stroke="#0a0610" strokeWidth="1.1" />
        <path d="M26 114 Q50 120 74 114" stroke={trim} strokeWidth="1.6" fill="none" />
        <path d="M34 74 Q50 68 66 74 L65 96 Q50 100 35 96 Z" fill={dress} stroke="#0a0610" strokeWidth="1.1" />
        <path d="M42 78 L50 84 L58 78 M42 84 L50 90 L58 84" stroke="#c9c3cf" strokeWidth=".8" fill="none" />
        <path d="M50 76 l3 4 l-3 4 l-3 -4z" fill={trim} stroke="#0a0610" strokeWidth=".5" />
        <path d="M35 95 Q50 99 65 95" stroke="#c9c3cf" strokeWidth="1.2" fill="none" />
        <rect x="44" y="68" width="12" height="3" rx="1.2" fill="#1a1020" />
        <path d="M50 70 l2 2.5 l-2 2.5 l-2 -2.5z" fill={trim} />
        <GearArmor r={look.gear?.armor} />
        <GearAmulet r={look.gear?.amulet} />
      </g>
      <g className="l-arm l-arm-l">
        <path d="M35 76 Q27 86 30 96" stroke="#141018" strokeWidth="8" strokeLinecap="round" fill="none" />
        <path d="M29 90 h5" stroke={trim} strokeWidth="1.4" />
        <circle cx="30" cy="99" r="3.8" fill="#141018" />
        <GearGlove r={look.gear?.gloves} cx={30} cy={99} />
      </g>
      <g className="l-arm l-arm-r">
        <path d="M65 76 Q73 86 70 96" stroke="#141018" strokeWidth="8" strokeLinecap="round" fill="none" />
        <path d="M66 90 h5" stroke={trim} strokeWidth="1.4" />
        <g className={`l-weapon wr${r}`} style={{ ["--wc" as string]: w }}>
          <path className="l-voidflame" d="M76 96 Q70 88 75 80 Q76 86 80 84 Q78 78 84 74 Q84 82 88 86 Q90 94 82 98 Q78 100 76 96 Z" fill={w} opacity=".9" />
          <path d="M78 95 Q75 89 79 85 Q80 89 83 88 Q85 93 80 96 Z" fill="#fff" opacity=".7" />
        </g>
        <circle cx="72" cy="99" r="3.8" fill="#141018" />
        <GearGlove r={look.gear?.gloves} cx={72} cy={99} />
      </g>
      <g className="l-head">
        <ellipse cx="50" cy="45" rx="20" ry="21" fill="#f3d8cc" />
        {/* cachos da frente */}
        {[[31, 30, 6], [38, 24, 6], [46, 22, 6], [54, 22, 6], [62, 24, 6], [69, 30, 6], [30, 40, 5], [70, 40, 5]].map(([x, y, rr], i) => (
          <circle key={i} cx={x} cy={y} r={rr} fill="#1e171c" stroke="#0a0608" strokeWidth=".5" />
        ))}
        <path d="M30 34 Q50 26 70 34 Q60 30 50 31 Q40 30 30 34 Z" fill="#1e171c" />
        <path d="M37 44 Q42 41 46 44" stroke="#2a1a20" strokeWidth="1.2" fill="none" />
        <path d="M54 44 Q58 41 63 44" stroke="#2a1a20" strokeWidth="1.2" fill="none" />
        <ellipse cx="42" cy="49" rx="2.8" ry="3.3" fill="#5a6a80" />
        <ellipse cx="58" cy="49" rx="2.8" ry="3.3" fill="#5a6a80" />
        <circle cx="43" cy="48" r="1" fill="#fff" /><circle cx="59" cy="48" r="1" fill="#fff" />
        <path d="M38.5 46 l-2 -1.5 M61.5 46 l2 -1.5" stroke="#1a1014" strokeWidth="1" />
        <ellipse cx="36" cy="56" rx="3" ry="1.6" fill="#ff8fbd" opacity=".35" />
        <ellipse cx="64" cy="56" rx="3" ry="1.6" fill="#ff8fbd" opacity=".35" />
        <path d="M46.5 58.5 Q50 61 53.5 58.5 Q50 59.6 46.5 58.5 Z" fill="#9a2a4a" stroke="#7a1a3a" strokeWidth=".8" />
        {!look.head && <GearHelm r={look.gear?.helm} y={27} />}
        <HeadAcc look={look} y={4} />
      </g>
    </g>
  );
}

/* ---------------- Samy (id interno "rubi") — pistoleira cyber (personagem original) ----------------
 * cabelo rosa pastel longo com franja reta, olhos magenta, duas presilhas tecnológicas de estrela,
 * top cropped preto, jaqueta vermelha caída nos ombros, saia com cinto, coldre na coxa, meia 7/8,
 * botas futuristas grandes com X rosa e duas pistolas pretas com brilho rosa. */
export type RubiExpr = "confiante" | "seria" | "feliz" | "brava" | "surpresa" | "triste" | "sono" | "envergonhada";
const RH = { light: "#c2552c", base: "#a8401f", shade: "#8a3018", line: "#3a1208", tip1: "#9c3a1c", tip2: "#7d2a12" };
const SKIN = "#fde2d3", SKIN_S = "#f3c3ad";

function RubiDefs() {
  return (
    <defs>
      <linearGradient id="rubi-hair" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor={RH.light} />
        <stop offset=".55" stopColor={RH.base} />
        <stop offset=".8" stopColor={RH.tip1} />
        <stop offset="1" stopColor={RH.tip2} />
      </linearGradient>
      <linearGradient id="rubi-blade" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor="#ff7ae0" />
        <stop offset=".5" stopColor="#ffffff" />
        <stop offset="1" stopColor="#ff4fd8" />
      </linearGradient>
    </defs>
  );
}

/** presilha tecnológica de estrela */
/** touca amarela */
function Beanie({ side = false }: { side?: boolean }) {
  return side ? (
    <g>
      <path d="M30 34 Q28 10 52 8 Q74 9 74 30 Q60 26 46 28 Q36 30 30 34 Z" fill="#e9cf6a" stroke="#3a2a08" strokeWidth=".9" />
      <path d="M29 34 Q46 26 74 30 L74 35 Q52 31 30 39 Z" fill="#d9b94a" stroke="#3a2a08" strokeWidth=".8" />
      <path d="M38 16 q8 -6 18 -5" stroke="#fff6c8" strokeWidth="1.6" fill="none" opacity=".7" strokeLinecap="round" />
    </g>
  ) : (
    <g>
      <path d="M26 33 Q22 12 48 10 Q72 9 76 26 Q78 30 74 33 Q50 27 26 33 Z" fill="#e9cf6a" stroke="#3a2a08" strokeWidth=".9" />
      <path d="M26 31 Q50 24 74 31 L74 37 Q50 30 26 37 Z" fill="#d9b94a" stroke="#3a2a08" strokeWidth=".8" />
      <path d="M30 33 v4 M35 31.5 v4 M40 30.5 v4 M45 30 v4 M50 29.8 v4 M55 30 v4 M60 30.5 v4 M65 31.5 v4 M70 33 v4" stroke="#b8962e" strokeWidth=".5" />
      <path d="M32 19 q8 -6 18 -6" stroke="#fff6c8" strokeWidth="1.6" fill="none" opacity=".7" strokeLinecap="round" />
    </g>
  );
}

function StarClip({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M0 -6 l1.8 3.9 l4.2 .5 l-3.1 2.9 l.8 4.2 l-3.7 -2.1 l-3.7 2.1 l.8 -4.2 l-3.1 -2.9 l4.2 -.5z" fill="#d8dee9" stroke="#4b5563" strokeWidth=".7" />
      <circle r="1.7" fill="#ff4fd8" className="rubi-led" />
      <path d="M-5.5 -1.5 h-2.5 M5.5 -1.5 h2.5" stroke="#9ca3af" strokeWidth=".8" />
    </g>
  );
}

/** rosto com expressões (usado no jogo e na folha de referência) */
export function RubiFace({ expr = "confiante" }: { expr?: RubiExpr }) {
  const eye = (cx: number, flip: boolean) => {
    const lid = flip ? -1 : 1;
    switch (expr) {
      case "feliz":
        return <path d={`M${cx - 3.6} 50 Q${cx} 45.5 ${cx + 3.6} 50`} stroke="#4a1030" strokeWidth="1.6" fill="none" strokeLinecap="round" />;
      case "sono":
        return <path d={`M${cx - 3.6} 49.5 Q${cx} 51.5 ${cx + 3.6} 49.5`} stroke="#4a1030" strokeWidth="1.4" fill="none" strokeLinecap="round" />;
      default: {
        const sleepy = expr === "seria" || expr === "brava" || expr === "confiante";
        const ry = expr === "surpresa" ? 5 : 4.4;
        const top = sleepy ? 47.6 : 45.6;
        return (
          <g>
            <ellipse cx={cx} cy={50} rx={3.7} ry={ry} fill="#5b6472" />
            <ellipse cx={cx} cy={50.8} rx={2.4} ry={ry * 0.66} fill="#1c1f26" />
            <ellipse cx={cx} cy={52.6} rx={2.6} ry={1.3} fill="#a8b0bd" opacity=".55" />
            <circle cx={cx + 1.2} cy={48.9} r={1.1} fill="#fff" />
            <circle cx={cx - 1.3} cy={52} r={.5} fill="#fff" />
            {/* pálpebra pesada cobre o topo do olho */}
            {sleepy && <path d={`M${cx - 4.4} 45 L${cx + 4.4} 45 L${cx + 4.4} ${top} Q${cx} ${top - 1.2} ${cx - 4.4} ${top} Z`} fill={SKIN} />}
            <path d={`M${cx - 4.6} ${top + 0.4} Q${cx} ${top - 1.6} ${cx + 4.6} ${top + 0.4}`} stroke="#14080c" strokeWidth="2.2" fill="none" strokeLinecap="round" />
            <path d={`M${cx - 4.2 * lid} ${top} l${-2 * lid} -1.4 M${cx - 4.4 * lid} ${top + 1.2} l${-1.8 * lid} .2`} stroke="#14080c" strokeWidth="1" strokeLinecap="round" />
            <path d={`M${cx - 2.6} 54.6 Q${cx} 55.4 ${cx + 2.6} 54.6`} stroke="#3a2a2a" strokeWidth=".6" fill="none" opacity=".7" />
          </g>
        );
      }

    }
  };
  const brow = (cx: number, flip: boolean) => {
    const d = flip ? -1 : 1;
    if (expr === "brava") return <path d={`M${cx - 3.5 * d} 41 L${cx + 3.5 * d} 43`} stroke="#5a2a18" strokeWidth="1.2" strokeLinecap="round" />;
    if (expr === "triste") return <path d={`M${cx - 3.5 * d} 43 L${cx + 3.5 * d} 41.2`} stroke="#5a2a18" strokeWidth="1.2" strokeLinecap="round" />;
    if (expr === "surpresa") return <path d={`M${cx - 3.5} 40.6 Q${cx} 39.2 ${cx + 3.5} 40.6`} stroke="#5a2a18" strokeWidth="1.1" fill="none" />;
    return <path d={`M${cx - 3.5} 42 Q${cx} 41 ${cx + 3.5} 42`} stroke="#5a2a18" strokeWidth="1.1" fill="none" />;
  };
  const mouth = {
    confiante: <path d="M46.5 58.3 Q50.5 60.6 54 57.6" stroke="#9d174d" strokeWidth="1.2" fill="none" strokeLinecap="round" />,
    seria: <path d="M47.6 59.4 Q50 57.6 52.4 59.4" stroke="#5a1a24" strokeWidth="1.1" fill="none" strokeLinecap="round" />,
    feliz: <path d="M46 57.2 Q50 63 54 57.2 Z" fill="#be185d" stroke="#9d174d" strokeWidth=".8" />,
    brava: <path d="M46.5 59.6 Q50 56.4 53.5 59.6 Z" fill="#9d174d" />,
    surpresa: <ellipse cx="50" cy="59" rx="2" ry="2.6" fill="#9d174d" />,
    triste: <path d="M46.8 59.8 Q50 57 53.2 59.8" stroke="#9d174d" strokeWidth="1.2" fill="none" strokeLinecap="round" />,
    sono: <ellipse cx="50" cy="58.8" rx="1.4" ry="1" fill="#9d174d" />,
    envergonhada: <path d="M47 58.5 q1.5 -1.2 3 0 q1.5 1.2 3 0" stroke="#9d174d" strokeWidth="1.1" fill="none" strokeLinecap="round" />,
  }[expr];
  const blush = expr === "envergonhada" || expr === "feliz" ? 0.75 : 0.35;
  return (
    <g>
      {brow(42, false)}
      {brow(58, true)}
      {eye(42, false)}
      {eye(58, true)}
      <ellipse cx="36.5" cy="55.5" rx="3.4" ry="1.7" fill="#fb7bb4" opacity={blush} />
      <ellipse cx="63.5" cy="55.5" rx="3.4" ry="1.7" fill="#fb7bb4" opacity={blush} />
      {expr === "envergonhada" && <path d="M34 55 l2 -1.5 M37 55 l2 -1.5 M61 55 l2 -1.5 M64 55 l2 -1.5" stroke="#e11d74" strokeWidth=".7" />}
      {mouth}
      {expr === "brava" && <path d="M68 30 l2.5 2.5 m0 -2.5 l-2.5 2.5 M72 28 q2 2 0 4 M66 34 q2 -2 4 0" stroke="#ef4444" strokeWidth="1.3" fill="none" strokeLinecap="round" />}
      {expr === "triste" && <path d="M38.5 53 q-1.2 3 0 4.6 q1.2 -1.6 0 -4.6z M61.5 53 q-1.2 3 0 4.6 q1.2 -1.6 0 -4.6z" fill="#7dd3fc" />}
      {expr === "sono" && <text x="66" y="32" fontSize="7" fontWeight="900" fill="#a78bfa">z</text>}
      {expr === "surpresa" && <text x="67" y="33" fontSize="9" fontWeight="900" fill="#f43f5e">!</text>}
    </g>
  );
}

/** cabeça (rosto + franja + presilha) */
function RubiHeadParts({ expr }: { expr: RubiExpr }) {
  return (
    <>
      <ellipse cx="50" cy="46" rx="20" ry="21" fill={SKIN} />
      <RubiFace expr={expr} />
      {/* cruz pintada embaixo do olho */}
      <path d="M36.5 54.5 v4 M34.6 56 h3.8" stroke="#1a1014" strokeWidth=".9" strokeLinecap="round" />
      {/* franja ondulada e bagunçada caindo nos olhos */}
      <path d="M27 50 Q22 26 50 23 Q78 26 73 50 Q71 44 68 41 Q69 47 65 50 Q63 43 59 39 Q59 46 54 49 Q54 42 50 38 Q47 45 42 48 Q44 41 41 38 Q37 44 34 47 Q34 42 33 40 Q29 44 27 50 Z" fill="url(#rubi-hair)" stroke={RH.line} strokeWidth=".8" />
      <path d="M50 38 Q48 44 46 46 M59 39 Q60 44 58 47" stroke={RH.line} strokeWidth=".5" fill="none" opacity=".6" />
      <path d="M29 46 Q22 58 27 66 Q23 72 28 80 Q34 72 32 64 Q35 56 33 48 Z M71 46 Q78 58 73 66 Q77 72 72 80 Q66 72 68 64 Q65 56 67 48 Z" fill="url(#rubi-hair)" stroke={RH.line} strokeWidth=".7" />
      <path d="M40 30 q5 -2 10 -2" stroke="#e07a4e" strokeWidth="1.2" fill="none" opacity=".7" strokeLinecap="round" />
      <Beanie />
    </>
  );
}
/** retrato da cabeça com expressão (folha de referência / emotes) */
export function RubiHead({ expr = "confiante" }: { expr?: RubiExpr }) {
  return (
    <svg viewBox="20 6 60 70" className="liss hero-rubi" aria-hidden>
      <RubiDefs />
      <path d="M30 32 Q22 50 24 76 L76 76 Q78 50 70 32 Z" fill="url(#rubi-hair)" stroke={RH.line} strokeWidth=".7" />
      <path d="M38 66 Q50 72 62 66 L64 76 L36 76 Z" fill="#141118" /><path d="M36 70 Q40 68 44 70 L42 76 L36 76Z M64 70 Q60 68 56 70 L58 76 L64 76Z" fill="#991b1b" />
      <RubiHeadParts expr={expr} />
    </svg>
  );
}

function RubiBoot({ x, accent }: { x: number; accent: string }) {
  return (
    <g>
      <path d={`M${x - 1.5} 118 h14 v9 h-14z`} fill="#5a1220" stroke="#000" strokeWidth=".7" />
      <path d={`M${x + 1.5} 120 l7 5 M${x + 8.5} 120 l-7 5`} stroke={accent} strokeWidth="1.3" strokeLinecap="round" />
      <path d={`M${x - 4.5} 128 q0 -3.5 4 -3.5 h11.5 q6.5 0 7.5 5.5 v4.5 h-23z`} fill="#3a0c16" stroke="#000" strokeWidth=".8" />
      <path d={`M${x - 4.5} 134 h23 v3.8 q0 2 -2 2 h-19 q-2 0 -2 -2z`} fill="#f1f5f9" stroke="#64748b" strokeWidth=".6" />
      <path d={`M${x - 4.5} 136.5 h23`} stroke="#141118" strokeWidth=".8" />
      <rect x={x + 11} y={121} width={2} height={5} rx={.6} fill="#7f1d1d" />
    </g>
  );
}

/** pistola preta com faixa rosa brilhante */
function Pistol({ x, y, flip = false, glow }: { x: number; y: number; flip?: boolean; glow: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${flip ? -1 : 1} 1)`}>
      <path d="M-1 -4 h18 q2 0 2 2 v3.4 h-20z" fill="#4a1220" stroke="#000" strokeWidth=".6" />
      <path d="M1.5 -2.2 h14" stroke={glow} strokeWidth="1.3" className="rubi-gunglow" />
      <path d="M8 -3.6 l2 2.4 m0 -2.4 l-2 2.4" stroke={glow} strokeWidth=".7" />
      <path d="M0 1.4 l-2 7.5 h5 l2.2 -7.5z" fill="#1a1216" stroke="#000" strokeWidth=".5" />
      <path d="M0 3.5 l3 0 M-.5 5.5 l3 0" stroke="#7f1d1d" strokeWidth=".6" />
      <path d="M5 1.4 q1 3.2 3.2 1.8" stroke="#000" strokeWidth=".6" fill="none" />
      <circle className="l-muzzle" cx="21" cy="-.6" r="3.4" fill="#ff3d6e" />
    </g>
  );
}

/** mão com luva preta sem dedos segurando a pistola (dedos aparecem no cabo) */
function GunHand({ x, y, flip = false }: { x: number; y: number; flip?: boolean }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${flip ? -1.3 : 1.3} 1.3)`}>
      {/* costas da mão (luva) */}
      <path d="M-4.2 -2.6 Q-4.8 3.6 -1.2 5.2 L3 5.2 Q4.6 2 3.8 -2.8 Q0 -4.6 -4.2 -2.6 Z" fill="#16121a" stroke="#000" strokeWidth=".6" />
      <path d="M-3.4 -1.2 h6" stroke="#6b1426" strokeWidth=".7" />
      {/* dedos fechados no cabo */}
      <path d="M2.6 -1 q2.4 .2 2.4 1.6 q0 1.4 -2.4 1.4" fill={SKIN} stroke="#c58f78" strokeWidth=".5" />
      <path d="M2.6 1.8 q2.2 .2 2.2 1.5 q0 1.3 -2.2 1.3" fill={SKIN} stroke="#c58f78" strokeWidth=".5" />
      {/* polegar por cima */}
      <path d="M-1.6 -3.4 q3.6 -1.6 6.4 -.4 q-.8 1.4 -3.4 1.2 q-2 .2 -3 -.8z" fill={SKIN} stroke="#c58f78" strokeWidth=".5" />
      {/* punho da luva */}
      <rect x="-4.6" y="-4.6" width="3" height="9.6" rx="1" fill="#2a1d24" stroke="#000" strokeWidth=".5" />
    </g>
  );
}

function Rubi({ w, r, look }: { w: string; r: number; look: Look }) {
  const jacket = look.o1 ?? "#6b1426", accent = look.o2 ?? "#f3e8e8";
  return (
    <g className="l-all">
      <RubiDefs />
      <BackAcc look={look} />
      <g className="l-hair-back">
        <path d="M30 32 Q16 48 20 66 Q14 78 20 90 Q16 102 24 110 Q30 106 33 112 Q38 102 38 90 L62 90 Q62 102 67 112 Q70 106 76 110 Q84 102 80 90 Q86 78 80 66 Q84 48 70 32 Z" fill="url(#rubi-hair)" stroke={RH.line} strokeWidth=".8" />
        <path d="M22 70 q4 4 2 10 M78 70 q-4 4 -2 10 M24 92 q4 4 3 10 M76 92 q-4 4 -3 10" stroke={RH.line} strokeWidth=".6" fill="none" opacity=".6" />
      </g>
      <g className="l-leg l-leg-l">
        <path d="M39 104 L48 104 L47.5 122 L38.5 122 Z" fill={SKIN} stroke="#c58f78" strokeWidth=".4" />
        {/* duas ligas com argola e bolsinha na coxa */}
        <path d="M38.6 108 h9.2 M38.7 112.5 h9" stroke="#16121a" strokeWidth="1.6" />
        <circle cx="47.6" cy="108" r="1.1" fill="none" stroke="#cbd5e1" strokeWidth=".6" />
        <rect x="35.8" y="106.5" width="4.6" height="7.4" rx="1" fill="#2a1d24" stroke="#000" strokeWidth=".5" />
        <path d="M36.6 108.3 l3 3 m0 -3 l-3 3" stroke="#f3e8e8" strokeWidth=".6" />
        <path d="M38.5 117 h9.1 v5 h-9.1z" fill="#16121a" />
        <RubiBoot x={37} accent={accent} />
        <GearBoot r={look.gear?.boots} x={33} />
      </g>
      <g className="l-leg l-leg-r">
        <path d="M52 104 L61 104 L61.5 122 L52.5 122 Z" fill={SKIN} stroke="#c58f78" strokeWidth=".4" />
        {/* meia 7/8 preta com liga */}
        <path d="M52.2 106 L61.3 106 L61.5 122 L52.5 122 Z" fill="#16121a" />
        <path d="M52.2 106 h9.1" stroke="#2a1d24" strokeWidth="1.2" />
        <path d="M56.8 104 v2" stroke="#16121a" strokeWidth=".9" />
        <RubiBoot x={51} accent={accent} />
        <GearBoot r={look.gear?.boots} x={47} />
      </g>
      <g className="l-torso">
        {/* saia preta pregueada */}
        <path d="M36 94 L64 94 L68 108 Q50 111 32 108 Z" fill="#16121a" stroke="#000" strokeWidth=".9" />
        <path d="M40 95 L37.5 108.6 M45 95 L44 109.6 M50 95 V110 M55 95 L56 109.6 M60 95 L62.5 108.6" stroke="#2e2630" strokeWidth=".8" />
        {/* cinto com fivela, bolsinha e corrente */}
        <rect x="34.5" y="92.6" width="31" height="3.6" rx="1" fill="#2a1d24" stroke="#000" strokeWidth=".5" />
        <rect x="46.6" y="92.4" width="6.8" height="4" rx=".7" fill="none" stroke="#d1d5db" strokeWidth="1" />
        <path d="M38 96.5 Q44 102 52 97" stroke="#b8bec9" strokeWidth=".8" fill="none" strokeDasharray="1.1 .7" />
        <rect x="58" y="95.5" width="6" height="6.5" rx="1" fill="#6b1426" stroke="#000" strokeWidth=".5" />
        <path d="M59.4 97.3 l3 3 m0 -3 l-3 3" stroke="#f3e8e8" strokeWidth=".6" />
        {/* top cropped preto + barriga */}
        <path d="M39 73 Q50 70 61 73 L60.5 86 Q50 88 39.5 86 Z" fill="#16121a" stroke="#000" strokeWidth=".8" />
        <path d="M39.5 86 Q50 88 60.5 86 L61 92.8 L39 92.8 Z" fill={SKIN} />
        <path d="M50 88.4 v2.6" stroke={SKIN_S} strokeWidth=".7" />
        {/* gargantilha */}
        <path d="M44 68.6 h12 v2.8 h-12z" fill="#16121a" />
        <rect x="48.8" y="68.7" width="2.4" height="2.6" rx=".4" fill="none" stroke="#cbd5e1" strokeWidth=".5" />
        {/* jaqueta vinho cropped e fofinha, com gola, alças e fivelas */}
        <path d="M30 74 Q34 69 44 69 L43 88 Q37 90 31 87 Z" fill={jacket} stroke="#1a0508" strokeWidth="1" />
        <path d="M70 74 Q66 69 56 69 L57 88 Q63 90 69 87 Z" fill={jacket} stroke="#1a0508" strokeWidth="1" />
        <path d="M44 69 L40 75 L43 77 Z M56 69 L60 75 L57 77 Z" fill="#4a0d18" stroke="#1a0508" strokeWidth=".6" />
        <path d="M31 87 Q37 90 43 88 M69 87 Q63 90 57 88" stroke="#4a0d18" strokeWidth="2.4" fill="none" />
        <path d="M33 79 Q37 77 42 79 M58 79 Q63 77 67 79" stroke="#4a0d18" strokeWidth=".9" fill="none" />
        <path d="M34 82 h7" stroke="#16121a" strokeWidth="1.6" />
        <rect x="36" y="80.8" width="2.6" height="2.4" rx=".4" fill="none" stroke="#cbd5e1" strokeWidth=".6" />
        <path d="M59 82 h7" stroke="#16121a" strokeWidth="1.6" />
        <rect x="61.6" y="80.8" width="2.6" height="2.4" rx=".4" fill="none" stroke="#cbd5e1" strokeWidth=".6" />
        <path d="M65 72 l2 1.2 l-1 2" stroke="#f3e8e8" strokeWidth=".6" fill="none" />
        <GearArmor r={look.gear?.armor} />
        <GearAmulet r={look.gear?.amulet} />
      </g>
      <g className="l-arm l-arm-l">
        {/* manga fofinha */}
        <path d="M36 74 Q24 80 22 91" stroke="#1a0508" strokeWidth="11.4" strokeLinecap="round" fill="none" />
        <path d="M36 74 Q24 80 22 91" stroke={jacket} strokeWidth="10" strokeLinecap="round" fill="none" />
        <path d="M31 77 q-2 3 -1 6 M27 82 q-1 3 0 5" stroke="#4a0d18" strokeWidth=".9" fill="none" />
        <path d="M18 90 Q22 87.5 26.4 90.4" stroke="#16121a" strokeWidth="3.4" strokeLinecap="round" fill="none" />
        <g className={`l-weapon l-weapon-2 wr${r}`} style={{ ["--wc" as string]: w }}>
          <Pistol x={22.5} y={95} flip glow={accent} />
        </g>
        <GunHand x={22.4} y={96.4} flip />
        <GearGlove r={look.gear?.gloves} cx={22} cy={96} />
      </g>
      <g className="l-arm l-arm-r">
        <path d="M64 74 Q76 80 78 91" stroke="#1a0508" strokeWidth="11.4" strokeLinecap="round" fill="none" />
        <path d="M64 74 Q76 80 78 91" stroke={jacket} strokeWidth="10" strokeLinecap="round" fill="none" />
        <path d="M69 77 q2 3 1 6 M73 82 q1 3 0 5" stroke="#4a0d18" strokeWidth=".9" fill="none" />
        <path d="M73.6 90.4 Q78 87.5 82 90" stroke="#16121a" strokeWidth="3.4" strokeLinecap="round" fill="none" />
        <g className={`l-weapon wr${r}`} style={{ ["--wc" as string]: w }}>
          <Pistol x={77.5} y={95} glow={accent} />
          {r >= 3 && <circle className="l-spark" cx="92" cy="94" r="2" fill={accent} />}
        </g>
        <GunHand x={77.6} y={96.4} />
        <GearGlove r={look.gear?.gloves} cx={78} cy={96} />
      </g>
      <g className="l-head">
        <RubiHeadParts expr="seria" />
        {!look.head && <GearHelm r={look.gear?.helm} y={27} />}
        <HeadAcc look={look} y={4} />
      </g>
    </g>
  );
}

/** visão de costas (folha de referência) */
export function RubiBack({ look = {} as Look }: { look?: Look }) {
  const jacket = look.o1 ?? "#6b1426", accent = look.o2 ?? "#f3e8e8";
  return (
    <svg viewBox="0 0 100 150" className="liss hero-rubi" aria-hidden>
      <RubiDefs />
      <ellipse cx="50" cy="146" rx="20" ry="3.5" fill="#000" opacity=".25" />
      <path d="M39 104 L48 104 L47.5 122 L38.5 122 Z" fill={SKIN} />
      <path d="M38.8 106.5 L47.8 106.5 L47.5 122 L38.5 122 Z" fill="#141118" />
      <path d="M52 104 L61 104 L61.5 122 L52.5 122 Z" fill={SKIN} />
      <path d="M52.2 109 h9.2" stroke="#141118" strokeWidth="1.8" />
      <RubiBoot x={37} accent={accent} />
      <RubiBoot x={51} accent={accent} />
      <path d="M36 94 L64 94 L67 107 Q50 110 33 107 Z" fill="#141118" stroke="#000" strokeWidth=".9" />
      <path d="M30 80 Q50 72 70 80 L69 92 Q50 95 31 92 Z" fill={jacket} stroke="#1a0505" strokeWidth="1" />
      <path d="M37 76 Q27 84 24 92 M63 76 Q73 84 76 92" stroke={jacket} strokeWidth="9" strokeLinecap="round" fill="none" />
      <circle cx="23" cy="96" r="3.9" fill="#141118" /><circle cx="77" cy="96" r="3.9" fill="#141118" />
      <path d="M50 18 Q74 18 72 44 Q76 62 75 84 Q75 100 70 112 Q66 106 62 114 Q57 104 50 112 Q43 104 38 114 Q34 106 30 112 Q25 100 25 84 Q24 62 28 44 Q26 18 50 18 Z" fill="url(#rubi-hair)" stroke={RH.line} strokeWidth=".7" />
      <path d="M42 30 Q46 70 44 108 M56 30 Q54 70 57 108 M50 24 Q50 70 50 110" stroke="#fff" strokeWidth=".8" fill="none" opacity=".35" />
      <path d="M26 33 Q22 12 48 10 Q72 9 76 26 Q78 30 74 33 Q50 30 26 33 Z" fill="#e9cf6a" stroke="#3a2a08" strokeWidth=".9" />
      <path d="M26 31 Q50 28 74 31 L74 37 Q50 34 26 37 Z" fill="#d9b94a" stroke="#3a2a08" strokeWidth=".8" />
    </svg>
  );
}

/** visão de lado (folha de referência) */
export function RubiSide({ look = {} as Look }: { look?: Look }) {
  const jacket = look.o1 ?? "#6b1426", accent = look.o2 ?? "#f3e8e8";
  return (
    <svg viewBox="0 0 100 150" className="liss hero-rubi" aria-hidden>
      <RubiDefs />
      <ellipse cx="50" cy="146" rx="20" ry="3.5" fill="#000" opacity=".25" />
      <path d="M44 36 Q22 50 26 86 Q26 106 32 118 Q38 110 42 118 Q48 100 48 80 Z" fill="url(#rubi-hair)" stroke={RH.line} strokeWidth=".7" />
      <path d="M45 104 L54 104 L54 122 L45 122 Z" fill={SKIN} />
      <path d="M45 106.5 h9 v15.5 h-9z" fill="#141118" />
      <RubiBoot x={44} accent={accent} />
      <path d="M42 94 L60 94 L63 107 Q52 110 40 107 Z" fill="#141118" stroke="#000" strokeWidth=".9" />
      <path d="M45 73 Q56 70 61 74 L60.5 86 Q52 88 45 86 Z" fill="#141118" />
      <path d="M45 86 L60.5 86 L61 94 L45 94 Z" fill={SKIN} />
      <path d="M41 78 Q46 74 52 75 L53 90 Q47 92 42 90 Z" fill={jacket} stroke="#1a0505" strokeWidth="1" />
      <path d="M49 77 Q60 82 70 82" stroke={jacket} strokeWidth="9" strokeLinecap="round" fill="none" />
      <circle cx="71" cy="82" r="3.9" fill="#141118" />
      <Pistol x={74} y={82} glow={accent} />
      <ellipse cx="49" cy="40" rx="21" ry="23" fill="url(#rubi-hair)" stroke={RH.line} strokeWidth=".7" />
      <ellipse cx="54" cy="46" rx="18" ry="21" fill={SKIN} />
      <path d="M36 44 Q34 18 56 16 Q74 20 72 38 L70 41 L68 37 L66 41 L64 37 L62 41 Q58 36 52 36 Q44 36 40 44 Z" fill="url(#rubi-hair)" stroke={RH.line} strokeWidth=".7" />
      <path d="M36 44 Q30 62 34 82 Q40 66 40 50 Z" fill="url(#rubi-hair)" stroke={RH.line} strokeWidth=".6" />
      <ellipse cx="64" cy="49.5" rx="2.6" ry="3.8" fill="#4b5563" />
      <circle cx="65" cy="48" r="1" fill="#fff" />
      <path d="M60.5 46 Q64 44.5 67.5 46.5" stroke="#3b0a24" strokeWidth="1.5" fill="none" strokeLinecap="round" />
      <path d="M61 57.6 Q64 59.2 66.5 57.2" stroke="#9d174d" strokeWidth="1.1" fill="none" strokeLinecap="round" />
      <ellipse cx="62" cy="54.5" rx="3" ry="1.5" fill="#fb7bb4" opacity=".4" />
      <Beanie side />
    </svg>
  );
}

/* ---------------- Tome — guerreiro de armadura negra (espadão roxo) ---------------- */
function Tome({ w, r, look, pose }: { w: string; r: number; look: Look; pose: LissPose }) {
  const plate = look.o1 ?? "#1c1a22", glow = look.o2 ?? "#a855f7";
  return (
    <g className="l-all">
      <BackAcc look={look} />
      <path className="l-cape" d="M33 74 Q50 70 67 74 Q72 110 74 130 Q50 136 26 130 Q28 110 33 74 Z" fill="#120f16" stroke="#000" strokeWidth="1" />
      <g className="l-leg l-leg-l">
        <path d="M37 102 L49 102 L48 132 L37 132 Z" fill={plate} stroke="#000" strokeWidth="1" />
        <path d="M39 112 l4 -3 l4 3" stroke={glow} strokeWidth="1.2" fill="none" />
        {shoe(35)}
        <GearBoot r={look.gear?.boots} x={31} />
      </g>
      <g className="l-leg l-leg-r">
        <path d="M51 102 L63 102 L63 132 L52 132 Z" fill={plate} stroke="#000" strokeWidth="1" />
        <path d="M53 112 l4 -3 l4 3" stroke={glow} strokeWidth="1.2" fill="none" />
        {shoe(51)}
        <GearBoot r={look.gear?.boots} x={47} />
      </g>
      <g className="l-arm l-arm-l">
        <path d="M33 76 Q24 86 27 96" stroke="#24222c" strokeWidth="10" strokeLinecap="round" fill="none" />
        <circle cx="27" cy="99" r="4.2" fill="#24222c" stroke="#000" strokeWidth=".6" />
        <GearGlove r={look.gear?.gloves} cx={27} cy={99} />
      </g>
      <g className="l-torso">
        <path d="M29 74 Q50 65 71 74 L70 102 Q50 107 30 102 Z" fill={plate} stroke="#000" strokeWidth="1.2" />
        <path d="M36 80 L50 74 L64 80 L60 96 L50 100 L40 96 Z" fill="#2a2632" stroke="#000" strokeWidth=".8" />
        <path d="M50 76 V98 M42 84 L50 90 L58 84" stroke={glow} strokeWidth="1.2" fill="none" opacity=".9" />
        <rect x="32" y="98" width="36" height="5" rx="1" fill="#3a2a20" />
        <rect x="47" y="98.5" width="6" height="4" rx=".6" fill="#8a8f9a" />
        {/* ombreiras pontudas */}
        <path d="M22 80 Q24 68 36 70 L34 80 Z M24 72 l-4 -7 l7 4z" fill="#2a2632" stroke="#000" strokeWidth=".8" />
        <path d="M78 80 Q76 68 64 70 L66 80 Z M76 72 l4 -7 l-7 4z" fill="#2a2632" stroke="#000" strokeWidth=".8" />
        <GearArmor r={look.gear?.armor} w={1.1} />
        <GearAmulet r={look.gear?.amulet} />
      </g>
      <g className="l-head">
        <ellipse cx="27" cy="46" rx="4" ry="6" fill="#e6b694" />
        <ellipse cx="73" cy="46" rx="4" ry="6" fill="#e6b694" />
        <path d="M29 36 Q29 64 50 68 Q71 64 71 36 Q71 18 50 18 Q29 18 29 36 Z" fill="#ecbd9c" />
        <path d="M31 44 Q32 66 50 69 Q68 66 69 44 Q66 58 58 60 Q50 57 42 60 Q34 58 31 44 Z" fill="#3a2a22" opacity=".75" />
        <path d="M43 57 Q50 53 57 57 Q50 56 43 57 Z" fill="#2a1a14" />
        <path d="M46 61 Q50 62.5 55 60" stroke="#8a4a3a" strokeWidth="1.2" fill="none" strokeLinecap="round" />
        <path d="M29 36 Q28 13 50 12 Q72 13 71 36 Q69 26 62 24 Q52 21 44 23 Q34 25 29 36 Z" fill="#241c18" />
        <path d="M29 36 Q29 30 32 27 L32 40 Z M71 36 Q71 30 68 27 L68 40 Z" fill="#4a4240" opacity=".7" />
        <path d="M37 42 Q41 40 46 42 M54 42 Q59 40 63 42" stroke="#241c18" strokeWidth="2" fill="none" />
        <ellipse cx="42" cy="47" rx="2.4" ry="2.8" fill="#2a1a14" />
        <ellipse cx="58" cy="47" rx="2.4" ry="2.8" fill="#2a1a14" />
        <circle cx="42.8" cy="46.2" r=".8" fill="#fff" /><circle cx="58.8" cy="46.2" r=".8" fill="#fff" />
        {!look.head && <GearHelm r={look.gear?.helm} y={27} />}
        <HeadAcc look={look} y={2} />
      </g>
      <g className="l-arm l-arm-r">
        <path d="M67 76 Q76 86 73 96" stroke="#24222c" strokeWidth="10" strokeLinecap="round" fill="none" />
        <g className={`l-weapon wr${r}`} style={{ ["--wc" as string]: w }} transform={`translate(73 99) rotate(${weaponAngle(pose, true)})`}>
          <rect x="-2" y="-2" width="4" height="12" rx="1" fill="#2a1a14" />
          <path d="M-9 -3 L9 -3 L7 -6 L-7 -6 Z" fill="#3a3640" stroke="#000" strokeWidth=".6" />
          <path d="M-4.5 -6 L-5 -40 L0 -48 L5 -40 L4.5 -6 Z" fill="#1c1a22" stroke="#000" strokeWidth=".8" />
          <path d="M-5 -12 l-3 -3 l3 -2 M-5 -22 l-3 -3 l3 -2 M-5 -32 l-3 -3 l3 -2 M5 -16 l3 -3 l-3 -2 M5 -26 l3 -3 l-3 -2" stroke="#1c1a22" strokeWidth="1.6" fill="none" />
          <path d="M0 -8 L0 -44" stroke={w} strokeWidth="1.6" />
          <path d="M-4 -8 L-4.5 -40 M4 -8 L4.5 -40" stroke={glow} strokeWidth=".8" opacity=".9" />
        </g>
        <circle cx="73" cy="99" r="4.2" fill="#24222c" stroke="#000" strokeWidth=".6" />
        <GearGlove r={look.gear?.gloves} cx={73} cy={99} />
      </g>
    </g>
  );
}

/* ---------------- Sweet — gatinha branca fofinha com coleira roxa ---------------- */
function Sweet({ w, r, look }: { w: string; r: number; look: Look }) {
  const collar = look.o1 ?? "#7c3aed";
  const fur = "#fbfaf8";
  return (
    <g className="l-all">
      <BackAcc look={look} />
      <path className="l-tail" d="M66 128 Q90 124 86 100 Q84 92 78 96 Q84 112 64 118 Z" fill={fur} stroke="#d9d4d8" strokeWidth="1.2" />
      <g className="l-leg l-leg-l">
        <ellipse cx="40" cy="136" rx="7" ry="6" fill={fur} stroke="#d9d4d8" strokeWidth="1" />
        <path d="M36 139 v2 M40 140 v2 M44 139 v2" stroke="#e0b8c8" strokeWidth="1" />
      </g>
      <g className="l-leg l-leg-r">
        <ellipse cx="60" cy="136" rx="7" ry="6" fill={fur} stroke="#d9d4d8" strokeWidth="1" />
        <path d="M56 139 v2 M60 140 v2 M64 139 v2" stroke="#e0b8c8" strokeWidth="1" />
      </g>
      <g className="l-torso">
        <path d="M30 132 Q26 98 50 92 Q74 98 70 132 Q50 138 30 132 Z" fill={fur} stroke="#d9d4d8" strokeWidth="1.2" />
        <path d="M40 104 q4 -3 8 0 M52 102 q4 -3 8 0 M44 114 q3 -2 6 0" stroke="#e9e4e8" strokeWidth="1.4" fill="none" />
      </g>
      <g className="l-arm l-arm-l">
        <ellipse cx="36" cy="124" rx="5.5" ry="7" fill={fur} stroke="#d9d4d8" strokeWidth="1" />
      </g>
      <g className="l-arm l-arm-r">
        <ellipse cx="64" cy="124" rx="5.5" ry="7" fill={fur} stroke="#d9d4d8" strokeWidth="1" />
        <circle cx="64" cy="129" r="1.4" fill="#f5b8cc" />
      </g>
      <g className="l-head">
        <path d="M24 46 L22 14 L44 30 Z" fill={fur} stroke="#d9d4d8" strokeWidth="1.2" />
        <path d="M27 38 L26 20 L39 30 Z" fill="#f8c6d6" />
        <path d="M76 46 L78 14 L56 30 Z" fill={fur} stroke="#d9d4d8" strokeWidth="1.2" />
        <path d="M73 38 L74 20 L61 30 Z" fill="#f8c6d6" />
        <ellipse cx="50" cy="58" rx="30" ry="27" fill={fur} stroke="#d9d4d8" strokeWidth="1.2" />
        <path d="M22 62 q-4 4 -2 8 M78 62 q4 4 2 8 M30 34 q2 -4 6 -4 M64 34 q4 0 6 4" stroke={fur} strokeWidth="4" fill="none" strokeLinecap="round" />
        <ellipse cx="38" cy="56" rx="7" ry="8" fill="#2a6ad0" />
        <ellipse cx="62" cy="56" rx="7" ry="8" fill="#2a6ad0" />
        <ellipse cx="38" cy="57" rx="4" ry="5" fill="#0a1a3a" />
        <ellipse cx="62" cy="57" rx="4" ry="5" fill="#0a1a3a" />
        <circle cx="35.5" cy="53" r="2.4" fill="#fff" /><circle cx="59.5" cy="53" r="2.4" fill="#fff" />
        <circle cx="40" cy="60" r="1" fill="#fff" opacity=".8" /><circle cx="64" cy="60" r="1" fill="#fff" opacity=".8" />
        <path d="M47 66 h6 l-3 3 z" fill="#f08aa8" />
        <path d="M50 69 q-3 4 -6 2 M50 69 q3 4 6 2" stroke="#c27a8a" strokeWidth="1" fill="none" />
        <path d="M30 66 h-12 M30 69 l-11 3 M70 66 h12 M70 69 l11 3" stroke="#d6cfd4" strokeWidth=".8" />
        <ellipse cx="30" cy="68" rx="4" ry="2.2" fill="#ffb8cc" opacity=".45" />
        <ellipse cx="70" cy="68" rx="4" ry="2.2" fill="#ffb8cc" opacity=".45" />
        {/* coleira com pingente de patinha (cor da "arma") */}
        <path d="M30 82 Q50 92 70 82 L70 87 Q50 97 30 87 Z" fill={collar} stroke="#3a1a6a" strokeWidth=".8" />
        <g className={`l-weapon wr${r}`} style={{ ["--wc" as string]: w }}>
          <circle cx="50" cy="96" r="5.4" fill="#e8eef8" stroke={w} strokeWidth="1.6" />
          <circle cx="50" cy="97.5" r="1.8" fill={w} /><circle cx="47.4" cy="94.4" r=".9" fill={w} /><circle cx="50" cy="93.3" r=".9" fill={w} /><circle cx="52.6" cy="94.4" r=".9" fill={w} />
        </g>
        {!look.head && <GearHelm r={look.gear?.helm} y={34} />}
        <HeadAcc look={look} y={12} />
      </g>
    </g>
  );
}

/* retrato pequeno (só a cabeça) para os painéis */
export function HeroFace({ id, size = 34, look }: { id: HeroId; size?: number; look?: Look }) {
  return (
    <span className="hero-face" style={{ width: size, height: size }}>
      <HeroSprite id={id} pose="idle" look={look} />
    </span>
  );
}
