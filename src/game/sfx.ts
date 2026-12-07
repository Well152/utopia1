/**
 * Sons e música do jogo, gerados na hora com Web Audio (sem arquivos para baixar).
 * Tem eco (reverb), camadas e filtros; volume baixo; botões para silenciar o som e a música.
 */
type Snd =
  | "hit" | "crit" | "swing" | "arrow" | "magic" | "heal" | "coin" | "item" | "chest" | "chestShake" | "legend" | "cube"
  | "level" | "boss" | "bossDie" | "die" | "moo" | "meow" | "meteor" | "shield" | "buff" | "click" | "victory" | "defeat" | "roar" | "shot";

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let wet: GainNode | null = null;
let musicBus: GainNode | null = null;
const read = (k: string, d: boolean) => {
  try {
    const v = localStorage.getItem(k);
    return v === null ? d : v === "1";
  } catch {
    return d;
  }
};
let muted = read("utopia-sfx-muted", false);
let musicOn = read("utopia-music-on", false);
const listeners = new Set<() => void>();
const last: Record<string, number> = {};

function impulse(c: AudioContext, secs = 1.6, decay = 3) {
  const len = Math.floor(c.sampleRate * secs);
  const buf = c.createBuffer(2, len, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
  }
  return buf;
}

function ac() {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const C = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!C) return null;
    ctx = new C();
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18;
    comp.ratio.value = 4;
    comp.connect(ctx.destination);
    master = ctx.createGain();
    master.gain.value = 0.3;
    master.connect(comp);
    // eco suave
    const rev = ctx.createConvolver();
    rev.buffer = impulse(ctx);
    wet = ctx.createGain();
    wet.gain.value = 0.22;
    wet.connect(rev).connect(comp);
    musicBus = ctx.createGain();
    musicBus.gain.value = 0.11;
    musicBus.connect(comp);
    musicBus.connect(wet);
  }
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

export const isMuted = () => muted;
export const isMusicOn = () => musicOn;
export function setMuted(v: boolean) {
  muted = v;
  try {
    localStorage.setItem("utopia-sfx-muted", v ? "1" : "0");
  } catch {
    /* ignora */
  }
  if (v) stopMusic();
  else if (musicOn) startMusic();
  listeners.forEach((f) => f());
}
export function setMusic(v: boolean) {
  musicOn = v;
  try {
    localStorage.setItem("utopia-music-on", v ? "1" : "0");
  } catch {
    /* ignora */
  }
  if (v && !muted) startMusic();
  else stopMusic();
  listeners.forEach((f) => f());
}
export function onMuteChange(f: () => void) {
  listeners.add(f);
  return () => listeners.delete(f);
}
/** o navegador só libera áudio depois de um clique */
export function unlockAudio() {
  if (muted) return;
  ac();
  if (musicOn && !musicTimer) startMusic();
}

/* ---------- blocos de som ---------- */
type ToneOpt = { type?: OscillatorType; vol?: number; slide?: number; delay?: number; vib?: number; attack?: number; rev?: number; detune?: number; bus?: GainNode | null };
function tone(freq: number, dur: number, o: ToneOpt = {}) {
  const c = ac();
  if (!c || !master) return;
  const t = c.currentTime + (o.delay ?? 0);
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = o.type ?? "sine";
  osc.frequency.setValueAtTime(freq, t);
  if (o.detune) osc.detune.value = o.detune;
  if (o.slide) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.slide), t + dur);
  if (o.vib) {
    const lfo = c.createOscillator();
    const lg = c.createGain();
    lfo.frequency.value = 6;
    lg.gain.value = o.vib;
    lfo.connect(lg).connect(osc.frequency);
    lfo.start(t);
    lfo.stop(t + dur);
  }
  const vol = o.vol ?? 0.3;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + (o.attack ?? 0.008));
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g);
  g.connect(o.bus ?? master);
  if (wet && (o.rev ?? 0.5) > 0) {
    const s = c.createGain();
    s.gain.value = o.rev ?? 0.5;
    g.connect(s).connect(wet);
  }
  osc.start(t);
  osc.stop(t + dur + 0.05);
}

function noise(dur: number, o: { vol?: number; f?: number; f2?: number; q?: number; delay?: number; type?: BiquadFilterType; rev?: number } = {}) {
  const c = ac();
  if (!c || !master) return;
  const t = c.currentTime + (o.delay ?? 0);
  const len = Math.max(1, Math.floor(c.sampleRate * dur));
  const buf = c.createBuffer(1, len, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  const src = c.createBufferSource();
  src.buffer = buf;
  const f = c.createBiquadFilter();
  f.type = o.type ?? "lowpass";
  f.Q.value = o.q ?? 1;
  f.frequency.setValueAtTime(o.f ?? 1800, t);
  if (o.f2) f.frequency.exponentialRampToValueAtTime(o.f2, t + dur);
  const g = c.createGain();
  g.gain.setValueAtTime(o.vol ?? 0.3, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(master);
  if (wet && (o.rev ?? 0.3) > 0) {
    const s = c.createGain();
    s.gain.value = o.rev ?? 0.3;
    g.connect(s).connect(wet);
  }
  src.start(t);
}

const arp = (notes: number[], step: number, o: ToneOpt = {}) => notes.forEach((f, i) => tone(f, o.vib ? 0.5 : 0.35, { ...o, delay: (o.delay ?? 0) + i * step }));
/** sino (FM simples) */
function bell(f: number, delay = 0, vol = 0.22) {
  tone(f, 0.9, { type: "sine", vol, delay, rev: 0.8 });
  tone(f * 2.76, 0.4, { type: "sine", vol: vol * 0.35, delay, rev: 0.8 });
  tone(f * 5.4, 0.2, { type: "sine", vol: vol * 0.15, delay });
}

/** toca um som (com limite para não virar barulho) */
export function sfx(name: Snd) {
  if (muted || typeof window === "undefined") return;
  const now = performance.now();
  const gap = name === "shot" ? 60 : name === "hit" || name === "swing" ? 70 : name === "coin" ? 55 : 40;
  if (now - (last[name] ?? 0) < gap) return;
  last[name] = now;
  const p = 0.94 + Math.random() * 0.12; // varia um pouco o tom
  switch (name) {
    case "swing": noise(0.16, { vol: 0.25, f: 700 * p, f2: 3200, type: "bandpass", q: 2, rev: 0.1 }); break;
    case "hit":
      noise(0.14, { vol: 0.22, f: 900 * p, f2: 3600, type: "bandpass", q: 1.6, rev: 0.05 });
      tone(160 * p, 0.12, { type: "sine", vol: 0.35, slide: 55, delay: 0.04, rev: 0.1 });
      noise(0.05, { vol: 0.3, f: 2600, delay: 0.04, rev: 0 });
      break;
    case "crit":
      noise(0.12, { vol: 0.3, f: 1200, f2: 5000, type: "bandpass", q: 2 });
      tone(220 * p, 0.2, { type: "sine", vol: 0.45, slide: 50, delay: 0.04 });
      tone(1800 * p, 0.25, { type: "triangle", vol: 0.12, slide: 900, delay: 0.04, rev: 0.7 });
      noise(0.08, { vol: 0.35, f: 4000, delay: 0.04 });
      break;
    case "arrow":
      noise(0.22, { vol: 0.2, f: 2400 * p, f2: 600, type: "bandpass", q: 3, rev: 0.2 });
      tone(1200 * p, 0.05, { type: "triangle", vol: 0.1, slide: 700 });
      break;
    case "shot":
      noise(0.09, { vol: 0.32, f: 1800 * p, f2: 400, type: "bandpass", q: 1.2, rev: 0.25 });
      tone(140 * p, 0.08, { type: "square", vol: 0.12, slide: 60 });
      break;
    case "magic":
      tone(440 * p, 0.45, { type: "sine", vol: 0.2, slide: 1320, rev: 0.9 });
      tone(660 * p, 0.4, { type: "triangle", vol: 0.1, slide: 1760, delay: 0.04, rev: 0.9 });
      noise(0.35, { vol: 0.08, f: 6000, type: "highpass", rev: 0.9 });
      break;
    case "heal": [784, 988, 1175, 1568].forEach((f, i) => bell(f, i * 0.07, 0.14)); break;
    case "buff": arp([523, 659, 784, 1047], 0.05, { type: "triangle", vol: 0.15, rev: 0.7 }); break;
    case "coin": bell(1568 * p, 0, 0.12); bell(2093 * p, 0.06, 0.12); break;
    case "item": bell(880, 0, 0.18); bell(1320, 0.09, 0.16); break;
    case "chestShake": [0, 0.12, 0.24, 0.36, 0.5, 0.64, 0.8].forEach((d) => noise(0.06, { vol: 0.25, f: 500, delay: d, rev: 0.2 })); break;
    case "chest": noise(0.25, { vol: 0.2, f: 300, rev: 0.4 }); arp([523, 659, 784, 1047, 1319], 0.06, { type: "triangle", vol: 0.16, rev: 0.8 }); break;
    case "legend":
      noise(0.4, { vol: 0.25, f: 300, rev: 0.6 });
      arp([523, 659, 784, 1047, 1319, 1568, 2093], 0.07, { type: "triangle", vol: 0.17, rev: 0.9 });
      tone(262, 1.4, { type: "sawtooth", vol: 0.06, delay: 0.1, rev: 0.9, attack: 0.2 });
      tone(392, 1.4, { type: "sawtooth", vol: 0.05, delay: 0.1, rev: 0.9, attack: 0.2, detune: 7 });
      break;
    case "cube":
      tone(110, 1.3, { type: "sawtooth", vol: 0.1, slide: 440, attack: 0.4, rev: 0.9 });
      tone(165, 1.3, { type: "sawtooth", vol: 0.08, slide: 660, attack: 0.4, rev: 0.9, detune: 9 });
      noise(1.2, { vol: 0.12, f: 200, f2: 6000, type: "bandpass", q: 4, rev: 0.9 });
      break;
    case "level":
      arp([523, 659, 784, 1047], 0.09, { type: "square", vol: 0.09, rev: 0.6 });
      arp([1047, 1319, 1568, 2093], 0.09, { type: "triangle", vol: 0.1, delay: 0.36, rev: 0.9 });
      break;
    case "boss":
      tone(55, 1.4, { type: "sawtooth", vol: 0.3, slide: 41, attack: 0.05, rev: 0.6 });
      tone(58, 1.4, { type: "sawtooth", vol: 0.22, slide: 43, attack: 0.05, rev: 0.6 });
      noise(0.5, { vol: 0.35, f: 160, rev: 0.6 });
      noise(0.5, { vol: 0.3, f: 160, delay: 0.5, rev: 0.6 });
      break;
    case "roar":
      tone(170, 0.9, { type: "sawtooth", vol: 0.25, slide: 70, vib: 18, rev: 0.6 });
      tone(240, 0.8, { type: "sawtooth", vol: 0.12, slide: 90, vib: 25, rev: 0.6, detune: 15 });
      noise(0.8, { vol: 0.22, f: 900, f2: 300, type: "bandpass", q: 1.4, rev: 0.6 });
      break;
    case "bossDie":
      noise(0.9, { vol: 0.35, f: 1200, f2: 80, rev: 0.7 });
      tone(80, 0.8, { type: "sine", vol: 0.4, slide: 30 });
      arp([392, 523, 659, 784, 1047], 0.1, { type: "triangle", vol: 0.16, delay: 0.3, rev: 0.9 });
      break;
    case "die": noise(0.18, { vol: 0.15, f: 1500, f2: 300, rev: 0.3 }); tone(380 * p, 0.22, { type: "triangle", vol: 0.12, slide: 120 }); break;
    case "moo":
      // "muuu": serra com vibrato passando por filtros de vogal
      tone(185, 0.9, { type: "sawtooth", vol: 0.18, slide: 140, vib: 5, attack: 0.08, rev: 0.4 });
      tone(370, 0.9, { type: "triangle", vol: 0.08, slide: 280, vib: 5, attack: 0.08 });
      noise(0.9, { vol: 0.05, f: 500, type: "bandpass", q: 6 });
      break;
    case "meow":
      tone(620, 0.16, { type: "triangle", vol: 0.18, slide: 1150, rev: 0.4 });
      tone(1150, 0.3, { type: "triangle", vol: 0.16, slide: 560, delay: 0.15, vib: 12, rev: 0.4 });
      break;
    case "meteor":
      noise(0.5, { vol: 0.2, f: 3000, f2: 300, type: "bandpass", q: 1, rev: 0.4 });
      noise(0.7, { vol: 0.45, f: 400, f2: 60, delay: 0.38, rev: 0.6 });
      tone(90, 0.6, { type: "sine", vol: 0.45, slide: 30, delay: 0.38 });
      break;
    case "shield": bell(392, 0, 0.18); bell(523, 0.05, 0.16); tone(196, 0.6, { type: "sine", vol: 0.15, slide: 392, rev: 0.8 }); break;
    case "click": tone(1100, 0.04, { type: "square", vol: 0.06, rev: 0 }); break;
    case "victory":
      arp([523, 659, 784], 0.12, { type: "square", vol: 0.1, rev: 0.6 });
      arp([1047, 1047, 1319, 1568], 0.12, { type: "triangle", vol: 0.12, delay: 0.38, rev: 0.9 });
      break;
    case "defeat": arp([392, 370, 349, 294], 0.18, { type: "triangle", vol: 0.14, rev: 0.8 }); break;
  }
}

/* ---------- música de fundo (melodia gerada, muda um pouco com o mapa) ---------- */
let musicTimer: number | null = null;
let step = 0;
let mood = 0;
const SCALES = [
  [0, 2, 4, 7, 9], // pentatônica maior
  [0, 3, 5, 7, 10], // pentatônica menor
  [0, 2, 3, 7, 8], // japonesa (in)
];
export function setMusicMood(scenario: number) {
  mood = scenario;
}
function startMusic() {
  if (musicTimer || typeof window === "undefined") return;
  if (!ac()) return;
  step = 0;
  musicTimer = window.setInterval(() => {
    const c = ctx;
    if (!c || muted || !musicOn) return;
    const scale = SCALES[mood % SCALES.length];
    const root = 220 * Math.pow(2, ((mood * 5) % 12) / 12);
    const n = (deg: number, oct = 0) => root * Math.pow(2, (scale[((deg % scale.length) + scale.length) % scale.length] + 12 * (oct + Math.floor(deg / scale.length))) / 12);
    const bar = Math.floor(step / 8) % 4;
    if (step % 8 === 0) {
      // acorde suave (pad)
      const chord = [0, 2, 4].map((d) => n(d + [0, 3, 1, 4][bar], -1));
      chord.forEach((f, i) => tone(f, 2.4, { type: "triangle", vol: 0.05, attack: 0.5, bus: musicBus, rev: 0.6, detune: i * 4 }));
      tone(n([0, 3, 1, 4][bar], -2), 2.2, { type: "sine", vol: 0.09, attack: 0.05, bus: musicBus, rev: 0.2 });
    }
    // melodia
    if (Math.random() < 0.72) {
      const deg = Math.floor(Math.random() * 7) + [0, 3, 1, 4][bar];
      tone(n(deg, 1), 0.5, { type: "sine", vol: 0.06, bus: musicBus, rev: 0.8 });
      tone(n(deg, 2), 0.25, { type: "triangle", vol: 0.015, bus: musicBus, rev: 0.8 });
    }
    // percussão leve
    if (step % 4 === 0) noise(0.05, { vol: 0.03, f: 200, rev: 0 });
    if (step % 4 === 2) noise(0.03, { vol: 0.015, f: 7000, type: "highpass", rev: 0 });
    step++;
  }, 300);
}
function stopMusic() {
  if (musicTimer) clearInterval(musicTimer);
  musicTimer = null;
}
