/**
 * Sons do jogo, gerados na hora com Web Audio (sem arquivos para baixar).
 * Volume baixo por padrão e botão para silenciar (fica salvo no navegador).
 */
type Snd =
  | "hit" | "crit" | "arrow" | "magic" | "heal" | "coin" | "item" | "chest" | "level" | "boss" | "bossDie"
  | "die" | "moo" | "meow" | "meteor" | "shield" | "buff" | "click" | "victory" | "defeat" | "roar";

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let muted = (() => {
  try {
    return localStorage.getItem("utopia-sfx-muted") === "1";
  } catch {
    return false;
  }
})();
const listeners = new Set<() => void>();
const last: Record<string, number> = {};

function ac() {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const C = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!C) return null;
    ctx = new C();
    master = ctx.createGain();
    master.gain.value = 0.22;
    master.connect(ctx.destination);
  }
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

export const isMuted = () => muted;
export function setMuted(v: boolean) {
  muted = v;
  try {
    localStorage.setItem("utopia-sfx-muted", v ? "1" : "0");
  } catch {
    /* ignora */
  }
  listeners.forEach((f) => f());
}
export function onMuteChange(f: () => void) {
  listeners.add(f);
  return () => listeners.delete(f);
}
/** o navegador só libera áudio depois de um clique */
export function unlockAudio() {
  if (!muted) ac();
}

function tone(freq: number, dur: number, type: OscillatorType = "sine", vol = 1, slideTo?: number, delay = 0, vib = 0) {
  const c = ac();
  if (!c || !master) return;
  const t = c.currentTime + delay;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
  if (vib) {
    const lfo = c.createOscillator();
    const lg = c.createGain();
    lfo.frequency.value = 7;
    lg.gain.value = vib;
    lfo.connect(lg).connect(o.frequency);
    lfo.start(t);
    lfo.stop(t + dur);
  }
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(master);
  o.start(t);
  o.stop(t + dur + 0.02);
}

function noise(dur: number, vol = 1, filter = 1800, delay = 0, type: BiquadFilterType = "lowpass") {
  const c = ac();
  if (!c || !master) return;
  const t = c.currentTime + delay;
  const len = Math.floor(c.sampleRate * dur);
  const buf = c.createBuffer(1, len, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = c.createBufferSource();
  src.buffer = buf;
  const f = c.createBiquadFilter();
  f.type = type;
  f.frequency.value = filter;
  const g = c.createGain();
  g.gain.value = vol;
  src.connect(f).connect(g).connect(master);
  src.start(t);
}

/** toca um som (com limite para não virar barulho) */
export function sfx(name: Snd) {
  if (muted || typeof window === "undefined") return;
  const now = performance.now();
  const gap = name === "hit" ? 70 : name === "coin" ? 60 : 40;
  if (now - (last[name] ?? 0) < gap) return;
  last[name] = now;
  switch (name) {
    case "hit": noise(0.07, 0.5, 1400); tone(180, 0.06, "square", 0.15, 90); break;
    case "crit": noise(0.1, 0.7, 2600); tone(420, 0.12, "square", 0.25, 160); break;
    case "arrow": noise(0.12, 0.35, 4000, 0, "highpass"); tone(900, 0.08, "triangle", 0.12, 500); break;
    case "magic": tone(500, 0.25, "sine", 0.3, 1200); tone(750, 0.2, "triangle", 0.15, 1500, 0.05); break;
    case "heal": [660, 880, 1100].forEach((f, i) => tone(f, 0.22, "sine", 0.25, undefined, i * 0.07)); break;
    case "coin": tone(1300, 0.06, "square", 0.12); tone(1950, 0.1, "square", 0.12, undefined, 0.06); break;
    case "item": [700, 1050].forEach((f, i) => tone(f, 0.12, "triangle", 0.25, undefined, i * 0.08)); break;
    case "chest": [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.18, "triangle", 0.28, undefined, i * 0.07)); break;
    case "level": [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.22, "square", 0.16, undefined, i * 0.08)); break;
    case "boss": tone(70, 0.9, "sawtooth", 0.35, 45); noise(0.6, 0.4, 300); tone(110, 0.5, "square", 0.15, 55, 0.3); break;
    case "roar": tone(140, 0.7, "sawtooth", 0.3, 60, 0, 25); noise(0.5, 0.35, 600); break;
    case "bossDie": [392, 523, 659, 784, 1047].forEach((f, i) => tone(f, 0.3, "triangle", 0.25, undefined, i * 0.09)); noise(0.4, 0.4, 900); break;
    case "die": tone(300, 0.25, "triangle", 0.2, 80); break;
    case "moo": tone(210, 0.7, "sawtooth", 0.28, 150, 0, 6); tone(105, 0.7, "sine", 0.2, 75); break;
    case "meow": tone(700, 0.18, "triangle", 0.25, 1100); tone(1100, 0.25, "triangle", 0.22, 600, 0.17); break;
    case "meteor": noise(0.6, 0.6, 500); tone(160, 0.6, "sawtooth", 0.25, 40); break;
    case "shield": tone(330, 0.35, "sine", 0.3, 660); tone(495, 0.35, "sine", 0.2, 990, 0.05); break;
    case "buff": [440, 554, 659].forEach((f, i) => tone(f, 0.15, "sine", 0.22, undefined, i * 0.05)); break;
    case "click": tone(900, 0.04, "square", 0.1); break;
    case "victory": [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, 0.22, "square", 0.16, undefined, i * 0.11)); break;
    case "defeat": [392, 349, 311, 262].forEach((f, i) => tone(f, 0.3, "triangle", 0.2, undefined, i * 0.15)); break;
  }
}
