import type { MonsterKind, Scenario, Slot } from "./adventure";
import { REAL_MONS, RealMonster } from "./selvaArt";
import { Sword, HardHat, Shirt, Hand, Footprints, Gem, Sparkles } from "lucide-react";

/** Monstros originais em SVG (viewBox 60x60, pés em y=58). */
export function MonsterSprite({ kind, c1, c2, boss, mapBoss, elite, moving, attacking }: { kind: MonsterKind; c1: string; c2: string; boss?: boolean; mapBoss?: boolean; elite?: boolean; moving?: boolean; attacking?: boolean }) {
  if (kind in REAL_MONS) return <RealMonster kind={kind} moving={moving} attacking={attacking} />;
  const aura = mapBoss ? "#ff3a3a" : elite ? "#ffcf3d" : null;
  return (
    <svg viewBox="0 0 60 60" className={`mon mon-${kind}`} aria-hidden>
      {aura && <ellipse className="mon-aura" cx="30" cy="36" rx="26" ry="24" fill={aura} opacity=".22" />}
      <ellipse cx="30" cy="58" rx={kind === "bat" || kind === "eye" || kind === "ghost" ? 10 : kind === "snake" || kind === "spider" ? 20 : 16} ry="2.5" fill="#000" opacity=".35" />
      <g className="mon-body">
        {(BODY[kind] ?? BODY.slime!)(c1, c2)}
      </g>
      {mapBoss && (
        <g className="mon-horns">
          <path d="M14 18 Q6 8 10 0 Q14 10 20 14 Z M46 18 Q54 8 50 0 Q46 10 40 14 Z" fill="#2a0a0a" stroke="#ff3a3a" strokeWidth=".8" />
        </g>
      )}
      {boss && (
        <g className="mon-crown">
          <path d="M20 8 L24 2 L28 7 L30 0 L32 7 L36 2 L40 8 Z" fill="#ffcf3d" stroke="#a8741a" strokeWidth="1" />
          <circle cx="30" cy="5" r="1.4" fill="#ff5fae" />
        </g>
      )}
    </svg>
  );
}

const eyes = (y: number, dx = 6, color = "#1a0f1a", r = 2.4) => (
  <g className="mon-eyes">
    <ellipse cx={30 - dx} cy={y} rx={r} ry={r * 1.25} fill={color} />
    <ellipse cx={30 + dx} cy={y} rx={r} ry={r * 1.25} fill={color} />
    <circle cx={30 - dx + 0.8} cy={y - 1} r={r * 0.35} fill="#fff" />
    <circle cx={30 + dx + 0.8} cy={y - 1} r={r * 0.35} fill="#fff" />
  </g>
);

const BODY: Partial<Record<MonsterKind, (c1: string, c2: string) => React.ReactNode>> = {
  slime: (c1, c2) => (
    <>
      <path d="M8 57 Q5 34 30 24 Q55 34 52 57 Z" fill={c1} stroke="#00000055" strokeWidth="1.2" />
      <ellipse cx="22" cy="34" rx="6" ry="3.5" fill={c2} opacity=".7" />
      {eyes(42)}
      <path d="M26 49 Q30 52 34 49" stroke="#1a0f1a" strokeWidth="1.6" fill="none" strokeLinecap="round" />
    </>
  ),
  bat: (c1, c2) => (
    <g transform="translate(0 -10)">
      <path className="mon-wing-l" d="M22 32 Q8 20 2 30 Q8 30 9 36 Q14 32 16 38 Q19 33 22 36 Z" fill={c1} stroke="#00000066" />
      <path className="mon-wing-r" d="M38 32 Q52 20 58 30 Q52 30 51 36 Q46 32 44 38 Q41 33 38 36 Z" fill={c1} stroke="#00000066" />
      <circle cx="30" cy="33" r="10" fill={c1} stroke="#00000066" />
      <path d="M23 25 L21 17 L27 23 Z M37 25 L39 17 L33 23 Z" fill={c1} />
      {eyes(32, 4, c2, 2)}
      <path d="M27 38 l1.5 2 l1.5 -2 l1.5 2 l1.5 -2" stroke="#fff" strokeWidth="1" fill="none" />
    </g>
  ),
  mushroom: (c1, c2) => (
    <>
      <path d="M21 38 h18 l2 19 h-22z" fill="#f6e6d0" stroke="#00000044" />
      <path d="M6 38 Q6 14 30 12 Q54 14 54 38 Z" fill={c1} stroke="#00000055" strokeWidth="1.2" />
      <circle cx="19" cy="26" r="4" fill={c2} />
      <circle cx="34" cy="20" r="3" fill={c2} />
      <circle cx="44" cy="30" r="3.5" fill={c2} />
      {eyes(46, 5, "#1a0f1a", 2)}
    </>
  ),
  ghost: (c1, c2) => (
    <g transform="translate(0 -6)">
      <path d="M12 56 L12 30 Q12 12 30 12 Q48 12 48 30 L48 56 L42 50 L36 56 L30 50 L24 56 L18 50 Z" fill={c1} opacity=".9" stroke="#00000033" />
      <ellipse cx="24" cy="30" rx="3.2" ry="5" fill={c2} />
      <ellipse cx="36" cy="30" rx="3.2" ry="5" fill={c2} />
      <ellipse cx="30" cy="41" rx="3" ry="3.6" fill={c2} opacity=".8" />
    </g>
  ),
  eye: (c1, c2) => (
    <g transform="translate(0 -9)">
      <path className="mon-wing-l" d="M14 30 Q2 22 2 34 Q8 32 14 36 Z" fill={c2} opacity=".85" />
      <path className="mon-wing-r" d="M46 30 Q58 22 58 34 Q52 32 46 36 Z" fill={c2} opacity=".85" />
      <circle cx="30" cy="32" r="16" fill="#fbf6ef" stroke="#00000055" strokeWidth="1.2" />
      <path d="M17 26 Q22 22 26 25 M34 25 Q38 21 43 26" stroke="#d94a6a" strokeWidth=".8" fill="none" opacity=".6" />
      <circle className="mon-iris" cx="30" cy="33" r="8" fill={c1} />
      <circle cx="30" cy="33" r="4" fill="#12080f" />
      <circle cx="32.5" cy="30.5" r="1.6" fill="#fff" />
      <path d="M22 48 q2 6 -1 9 M30 48 q0 6 1 9 M38 48 q-2 6 1 9" stroke={c1} strokeWidth="2" fill="none" strokeLinecap="round" />
    </g>
  ),
  golem: (c1, c2) => (
    <>
      <rect x="10" y="26" width="8" height="22" rx="3" fill={c1} stroke="#00000066" />
      <rect x="42" y="26" width="8" height="22" rx="3" fill={c1} stroke="#00000066" />
      <rect x="16" y="24" width="28" height="26" rx="5" fill={c1} stroke="#00000066" strokeWidth="1.2" />
      <rect x="20" y="48" width="8" height="10" rx="2" fill={c1} stroke="#00000066" />
      <rect x="32" y="48" width="8" height="10" rx="2" fill={c1} stroke="#00000066" />
      <rect x="21" y="8" width="18" height="17" rx="4" fill={c1} stroke="#00000066" strokeWidth="1.2" />
      <path d="M22 30 l6 4 l-3 6 M38 30 l-5 6" stroke="#00000044" strokeWidth="1.2" fill="none" />
      <rect className="mon-glow" x="24" y="14" width="4" height="3" rx="1" fill={c2} />
      <rect className="mon-glow" x="32" y="14" width="4" height="3" rx="1" fill={c2} />
      <circle className="mon-glow" cx="30" cy="36" r="3" fill={c2} opacity=".8" />
    </>
  ),
  skeleton: (c1, c2) => (
    <>
      <path d="M30 28 v18 M22 32 h16 M23 36 h14 M24 40 h12" stroke={c1} strokeWidth="2.4" strokeLinecap="round" />
      <path d="M24 30 L16 42 M36 30 L44 42" stroke={c1} strokeWidth="2.6" strokeLinecap="round" />
      <path d="M44 42 L52 26" stroke="#9aa3ad" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M50 30 L54 32" stroke="#6a4a2a" strokeWidth="3" strokeLinecap="round" />
      <path d="M26 46 L23 57 M34 46 L37 57" stroke={c1} strokeWidth="2.6" strokeLinecap="round" />
      <circle cx="30" cy="17" r="10" fill={c1} stroke="#00000055" />
      <rect x="25" y="24" width="10" height="5" rx="1.5" fill={c1} stroke="#00000055" />
      <circle className="mon-glow" cx="26" cy="17" r="2.6" fill={c2} />
      <circle className="mon-glow" cx="34" cy="17" r="2.6" fill={c2} />
      <path d="M27 26 v2 M30 26 v2 M33 26 v2" stroke="#00000066" strokeWidth=".8" />
    </>
  ),
  imp: (c1, c2) => (
    <>
      <path className="mon-wing-l" d="M18 30 Q4 20 6 36 Q12 32 18 36 Z" fill={c1} opacity=".8" stroke="#00000055" />
      <path className="mon-wing-r" d="M42 30 Q56 20 54 36 Q48 32 42 36 Z" fill={c1} opacity=".8" stroke="#00000055" />
      <path d="M40 48 Q52 50 50 40 l3 -1 l-2 -3" stroke={c1} strokeWidth="2.2" fill="none" strokeLinecap="round" />
      <ellipse cx="30" cy="42" rx="12" ry="13" fill={c1} stroke="#00000066" strokeWidth="1.2" />
      <path d="M24 54 v4 M36 54 v4" stroke={c1} strokeWidth="4" strokeLinecap="round" />
      <circle cx="30" cy="24" r="11" fill={c1} stroke="#00000066" strokeWidth="1.2" />
      <path d="M21 17 L17 6 L25 14 Z M39 17 L43 6 L35 14 Z" fill="#2a1a1a" />
      {eyes(24, 4.5, c2, 2.2)}
      <path d="M25 30 Q30 33 35 30" stroke="#1a0f1a" strokeWidth="1.4" fill="none" />
      <path d="M27 31 l1 2 l1 -2 M31 31 l1 2 l1 -2" fill="#fff" />
    </>
  ),
};

Object.assign(BODY, {
  spider: (c1: string, c2: string) => (
    <>
      {[0, 1, 2, 3].map((i) => (
        <g key={i} className={i % 2 ? "mon-leg-a" : "mon-leg-b"}>
          <path d={`M24 40 Q${10 - i * 2} ${28 + i * 4} ${4 + i * 2} ${50 + i * 2}`} stroke={c1} strokeWidth="2.4" fill="none" strokeLinecap="round" />
          <path d={`M36 40 Q${50 + i * 2} ${28 + i * 4} ${56 - i * 2} ${50 + i * 2}`} stroke={c1} strokeWidth="2.4" fill="none" strokeLinecap="round" />
        </g>
      ))}
      <ellipse cx="38" cy="36" rx="14" ry="12" fill={c1} stroke="#00000066" strokeWidth="1.2" />
      <path d="M34 30 l4 6 l4 -6 M38 36 v6" stroke={c2} strokeWidth="1.4" fill="none" opacity=".8" />
      <circle cx="24" cy="42" r="9" fill={c1} stroke="#00000066" strokeWidth="1.2" />
      <circle className="mon-glow" cx="19" cy="40" r="1.8" fill={c2} />
      <circle className="mon-glow" cx="23" cy="38" r="1.4" fill={c2} />
      <circle className="mon-glow" cx="26" cy="41" r="1.6" fill={c2} />
      <path d="M18 48 l-2 4 M22 49 l0 4" stroke="#fff" strokeWidth="1.2" />
    </>
  ),
  plant: (c1: string, c2: string) => (
    <>
      <path d="M30 58 Q28 46 31 36" stroke="#3f8a3a" strokeWidth="3.5" fill="none" />
      <path d="M30 52 Q18 50 14 42 Q24 42 30 50 Z M31 48 Q44 48 47 40 Q37 40 31 46 Z" fill={c2} stroke="#00000044" />
      <g className="mon-jaw">
        <path d="M14 24 Q30 2 46 24 Q30 20 14 24 Z" fill={c1} stroke="#00000066" strokeWidth="1.2" />
        <path d="M14 26 Q30 46 46 26 Q30 30 14 26 Z" fill={c1} stroke="#00000066" strokeWidth="1.2" />
        <path d="M18 24 l2 3 l2 -3 l2 3 l2 -3 l2 3 l2 -3 l2 3 l2 -3 l2 3 l2 -3 l2 3" stroke="#fff" strokeWidth="1" fill="none" />
        <circle cx="24" cy="15" r="2" fill="#fff" opacity=".8" />
        <circle cx="36" cy="16" r="1.5" fill="#fff" opacity=".6" />
      </g>
    </>
  ),
  snake: (c1: string, c2: string) => (
    <>
      <path className="mon-tail" d="M4 54 Q14 44 24 54 Q34 62 42 50" stroke={c1} strokeWidth="9" fill="none" strokeLinecap="round" />
      <path d="M8 52 Q14 47 20 52 M26 56 Q32 59 38 52" stroke={c2} strokeWidth="2" fill="none" opacity=".6" strokeDasharray="2 3" />
      <path d="M42 50 Q48 36 40 26" stroke={c1} strokeWidth="9" fill="none" strokeLinecap="round" />
      <ellipse cx="38" cy="22" rx="10" ry="8" fill={c1} stroke="#00000066" strokeWidth="1.2" />
      <circle cx="36" cy="19" r="2.2" fill={c2} />
      <circle cx="36" cy="19" r=".9" fill="#000" />
      <path className="mon-tongue" d="M28 25 l-6 1 l-2 -2 M22 26 l-2 2" stroke="#ff3a5a" strokeWidth="1.2" fill="none" />
    </>
  ),
});

/* ---------- fundo dos cenários (silhuetas que se repetem) ---------- */
const enc = (svg: string) => `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;

export function decoTile(sc: Scenario) {
  const c = sc.decoColor;
  const g = (inner: string) => `<svg xmlns='http://www.w3.org/2000/svg' width='240' height='70' viewBox='0 0 240 70'><g fill='${c}'>${inner}</g></svg>`;
  switch (sc.deco) {
    case "trees":
      return enc(g(`<rect x='38' y='36' width='5' height='34' fill='#2a1424'/><circle cx='40' cy='30' r='17' opacity='.55'/><circle cx='30' cy='38' r='11' opacity='.45'/><circle cx='52' cy='36' r='12' opacity='.5'/><rect x='158' y='44' width='4' height='26' fill='#2a1424'/><circle cx='160' cy='40' r='12' opacity='.45'/><circle cx='170' cy='45' r='8' opacity='.4'/><circle cx='105' cy='66' r='9' opacity='.3'/><circle cx='215' cy='64' r='7' opacity='.3'/>`));
    case "hills":
      return enc(g(`<path d='M0 70 Q40 28 90 52 Q140 18 190 48 Q220 36 240 46 L240 70 Z' opacity='.35'/><path d='M70 70 l6 -12 l6 12 z M180 70 l5 -10 l5 10 z' opacity='.6'/><circle cx='120' cy='64' r='5' opacity='.5'/>`));
    case "dunes":
      return enc(g(`<path d='M0 70 Q60 40 120 60 Q180 44 240 62 L240 70 Z' opacity='.35'/><path d='M60 70 v-24 q0 -4 4 -4 q4 0 4 4 v24 z M56 56 v-8 q0 -3 3 -3 v11 z M72 52 v-6 q0 -3 3 -3 v13 z' opacity='.7'/><path d='M190 70 v-14 q0 -3 3 -3 q3 0 3 3 v14 z' opacity='.6'/>`));
    case "swamp":
      return enc(g(`<path d='M30 70 v-40 l-8 -10 M30 40 l9 -12 M30 52 l-7 -6' stroke='${c}' stroke-width='3' fill='none' opacity='.5'/><path d='M150 70 q2 -20 0 -30 M156 70 q-1 -16 3 -24 M144 70 q-3 -14 -1 -20' stroke='${c}' stroke-width='2' fill='none' opacity='.55'/><ellipse cx='100' cy='66' rx='26' ry='4' opacity='.25'/><ellipse cx='210' cy='67' rx='18' ry='3' opacity='.25'/>`));
    case "crystals":
      return enc(g(`<path d='M30 70 l8 -36 l8 36 z M44 70 l6 -22 l6 22 z M20 70 l5 -16 l5 16 z' opacity='.55'/><path d='M150 70 l10 -46 l10 46 z M168 70 l6 -24 l6 24 z' opacity='.45'/><path d='M38 34 l3 12' stroke='#fff' stroke-width='1.5' opacity='.5'/><path d='M100 6 l2 4 l4 2 l-4 2 l-2 4 l-2 -4 l-4 -2 l4 -2z' fill='#fff' opacity='.5'/>`));
    case "pines":
      return enc(g(`<path d='M40 70 l-18 0 l18 -26 l18 26 z M40 52 l-14 0 l14 -22 l14 22 z M40 36 l-10 0 l10 -18 l10 18 z' fill='#2d4a5f' opacity='.75'/><path d='M40 18 l-5 9 h10 z M40 30 l-6 8 h12 z' opacity='.9'/><path d='M170 70 l-13 0 l13 -20 l13 20 z M170 56 l-10 0 l10 -18 l10 18 z' fill='#2d4a5f' opacity='.7'/><path d='M170 38 l-5 8 h10 z' opacity='.9'/><circle cx='110' cy='20' r='1.5' opacity='.8'/><circle cx='210' cy='12' r='1.5' opacity='.8'/><circle cx='80' cy='8' r='1.2' opacity='.7'/>`));
    case "volcano":
      return enc(g(`<path d='M40 70 L90 18 L110 18 L160 70 Z' fill='#1c0a08' opacity='.85'/><path d='M90 18 L110 18 L104 30 L96 26 Z' opacity='.9'/><path d='M100 14 q-6 -8 2 -14 q-2 8 6 10' opacity='.5'/><circle cx='200' cy='50' r='2' opacity='.7'/><circle cx='20' cy='40' r='1.5' opacity='.6'/>`));
    case "pillars":
      return enc(g(`<rect x='30' y='22' width='12' height='48' opacity='.5'/><rect x='26' y='18' width='20' height='5' opacity='.6'/><rect x='84' y='38' width='12' height='32' opacity='.45'/><path d='M84 38 l4 -6 l4 4 l4 -3 v5 z' opacity='.45'/><rect x='170' y='28' width='12' height='42' opacity='.5'/><rect x='166' y='24' width='20' height='5' opacity='.55'/><rect x='120' y='62' width='18' height='8' opacity='.35'/>`));
    case "towers":
      return enc(g(`<rect x='30' y='14' width='22' height='56' opacity='.55'/><path d='M30 14 v-6 h4 v6 h3 v-6 h4 v6 h3 v-6 h4 v6 h4 v-6 h4 v6' opacity='.55'/><rect x='38' y='30' width='5' height='8' fill='#ffcf6a' opacity='.7'/><path d='M150 70 v-40 l12 -14 l12 14 v40 z' opacity='.45'/><rect x='159' y='36' width='5' height='7' fill='#ffcf6a' opacity='.6'/><circle cx='110' cy='12' r='7' fill='#f2e8ff' opacity='.5'/>`));
    case "bamboo":
      return enc(g(`<g opacity='.55'><rect x='20' y='0' width='5' height='70'/><rect x='34' y='8' width='4' height='62'/><rect x='120' y='0' width='5' height='70'/><rect x='190' y='4' width='4' height='66'/></g><g fill='#0a1a0a' opacity='.35'><rect x='20' y='20' width='5' height='1.5'/><rect x='20' y='44' width='5' height='1.5'/><rect x='34' y='32' width='4' height='1.5'/><rect x='120' y='28' width='5' height='1.5'/><rect x='190' y='38' width='4' height='1.5'/></g><path d='M25 20 q10 -4 16 2 M125 28 q10 -6 18 0 M38 32 q-8 -6 -16 -2' stroke='${c}' stroke-width='2' fill='none' opacity='.5'/>`));
    case "rocks":
      return enc(g(`<path d='M0 70 L18 40 L34 46 L52 22 L70 44 L80 70 Z' opacity='.4'/><path d='M130 70 L148 48 L160 52 L176 34 L196 70 Z' opacity='.35'/><path d='M60 70 q4 -8 10 0 M210 70 q5 -7 10 0' opacity='.6'/>`));
    case "mine":
      return enc(g(`<g fill='#5a3a20' opacity='.85'><rect x='20' y='10' width='6' height='60'/><rect x='90' y='10' width='6' height='60'/><rect x='16' y='8' width='84' height='6'/></g><path d='M58 14 v10' stroke='#888' stroke-width='1'/><circle cx='58' cy='27' r='4' fill='#ffcf6a' opacity='.85'/><circle cx='58' cy='27' r='10' fill='#ffcf6a' opacity='.12'/><path d='M140 70 l10 -14 l14 4 l8 10 z' opacity='.45'/><path d='M150 60 l3 -2 l2 3z M160 62 l2 -3 l3 2z' fill='#ffd34d' opacity='.9'/>`));
    case "pagoda":
      return enc(g(`<g opacity='.55'><path d='M40 70 v-14 h40 v14 z'/><path d='M30 56 q30 -10 60 0 z'/><path d='M44 44 h32 v8 h-32 z'/><path d='M36 44 q24 -9 48 0 z'/><path d='M48 32 h24 v8 h-24 z'/><path d='M42 32 q18 -8 36 0 z'/><path d='M59 16 h2 v10 h-2z'/></g><g opacity='.7'><rect x='160' y='34' width='4' height='36'/><rect x='184' y='34' width='4' height='36'/><rect x='154' y='30' width='40' height='5'/><rect x='158' y='40' width='32' height='3'/></g><circle cx='120' cy='30' r='3' fill='#ffcf6a' opacity='.8'/>`));
    case "coral":
      return enc(g(`<path d='M30 70 v-20 q-8 -4 -6 -14 M30 54 q8 -4 8 -16 M30 60 q-10 0 -14 -8' stroke='${c}' stroke-width='3' fill='none' opacity='.55' stroke-linecap='round'/><path d='M150 70 q-4 -26 6 -40 q8 16 2 40 z' fill='#ff7aa0' opacity='.45'/><circle cx='100' cy='30' r='3' fill='none' stroke='#fff' opacity='.4'/><circle cx='106' cy='18' r='2' fill='none' stroke='#fff' opacity='.35'/><circle cx='200' cy='40' r='2.5' fill='none' stroke='#fff' opacity='.35'/>`));
    case "spikes":
      return enc(g(`<path d='M10 70 l8 -40 l8 40 z M28 70 l6 -26 l6 26 z M120 70 l10 -54 l10 54 z M142 70 l6 -22 l6 22 z M200 70 l7 -34 l7 34 z' opacity='.55'/><circle cx='80' cy='20' r='10' fill='${c}' opacity='.15'/><circle cx='80' cy='20' r='4' opacity='.5'/>`));
    case "clouds":
      return enc(g(`<g opacity='.45'><circle cx='40' cy='50' r='12'/><circle cx='56' cy='46' r='15'/><circle cx='74' cy='52' r='10'/><rect x='34' y='52' width='48' height='10' rx='5'/></g><g opacity='.3'><circle cx='170' cy='30' r='9'/><circle cx='182' cy='26' r='11'/><circle cx='195' cy='31' r='8'/></g><path d='M120 10 l1.5 3 l3 1.5 l-3 1.5 l-1.5 3 l-1.5 -3 l-3 -1.5 l3 -1.5z' fill='#fff8d0' opacity='.8'/>`));
  }
}

export function groundTile(sc: Scenario) {
  return enc(
    `<svg xmlns='http://www.w3.org/2000/svg' width='80' height='14'><rect width='80' height='14' fill='${sc.ground}'/><rect width='80' height='2' fill='${sc.decoColor}' opacity='.45'/><circle cx='14' cy='7' r='1.2' fill='${sc.decoColor}' opacity='.35'/><circle cx='50' cy='10' r='1' fill='${sc.decoColor}' opacity='.3'/><rect x='30' y='5' width='6' height='1.5' rx='.7' fill='#000' opacity='.25'/><rect x='64' y='8' width='8' height='1.5' rx='.7' fill='#000' opacity='.25'/></svg>`,
  );
}

export const SLOT_ICON: Record<Slot, typeof Sword> = {
  weapon: Sword,
  helm: HardHat,
  armor: Shirt,
  gloves: Hand,
  boots: Footprints,
  ring: Gem,
  amulet: Sparkles,
};
