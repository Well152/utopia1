import { LissCharacter, HeadAcc, BackAcc, type LissPose, type Look } from "@/components/LissCharacter";
import { RARITIES, cosById, type HeroId, type Save } from "./adventure";
import { GearArmor, GearAmulet, GearBoot, GearGlove, GearHelm } from "./ItemArt";

/**
 * Heróis do grupo. Todos usam as mesmas camadas da Liss (l-all, l-leg-*, l-arm-*, l-head)
 * para reaproveitar as animações de andar, atacar, comemorar etc.
 */
/** aparência do herói a partir do save (roupa, acessórios e arma) */
export function lookOf(s: Save, h: HeroId): { look: Look; weapon: string | null; wr: number } {
  const e = s.cos?.eq?.[h] ?? {};
  const o = cosById(e.outfit), hd = cosById(e.head), bk = cosById(e.back);
  const w = s.heroes[h].eq.weapon;
  return {
    look: {
      o1: o?.c1, o2: o?.c2, head: hd?.id, hc1: hd?.c1, hc2: hd?.c2, back: bk?.id, bc1: bk?.c1, bc2: bk?.c2,
      gear: {
        helm: s.heroes[h].eq.helm?.r, armor: s.heroes[h].eq.armor?.r, gloves: s.heroes[h].eq.gloves?.r,
        boots: s.heroes[h].eq.boots?.r, amulet: s.heroes[h].eq.amulet?.r, ring: s.heroes[h].eq.ring?.r,
      },
    },
    weapon: w ? RARITIES[w.r].color : null,
    wr: w?.r ?? 0,
  };
}

export function HeroSprite({ id, pose, weapon, wr = 0, look, talking = false }: { id: HeroId; pose: LissPose; weapon?: string | null; wr?: number; look?: Look; talking?: boolean }) {
  if (id === "liss") return <LissCharacter pose={pose} talking={talking} weapon={weapon} wr={wr} look={look} />;
  const Body = id === "kael" ? Kael : id === "nyra" ? Nyra : Tora;
  return (
    <svg viewBox="0 0 100 150" className={`liss hero-${id} pose-${pose}`} aria-hidden>
      <ellipse className="l-shadow" cx="50" cy="146" rx="20" ry="3.5" fill="#000" opacity=".35" />
      <Body w={weapon ?? "#a3acb9"} r={wr} look={look ?? {}} />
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

/* retrato pequeno (só a cabeça) para os painéis */
export function HeroFace({ id, size = 34, look }: { id: HeroId; size?: number; look?: Look }) {
  return (
    <span className="hero-face" style={{ width: size, height: size }}>
      <HeroSprite id={id} pose="idle" look={look} />
    </span>
  );
}
