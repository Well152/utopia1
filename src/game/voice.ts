import { isMuted, onMuteChange } from "./sfx";
import { ensureNeural, neuralCached, neuralSay, neuralState, neuralSupported, onNeuralChange, stopNeural, unlockAudio } from "./neuralVoice";

/**
 * Voz falada da Liss — voz neural (Kokoro, ver neuralVoice.ts) com "jeitos" de anime
 * (tom, ritmo e falas típicas). Não usa mais a voz do navegador.
 */
/** np/nr: quanto a voz neural sobe o tom e a velocidade final para esse jeito */
export type AnimeStyle = { id: string; name: string; emoji: string; desc: string; pitch: number; rate: number; excite: number; pre: string[]; happyPre: string[]; tail?: string; sample: string; np: number; nr: number };

export const ANIME_VOICES: AnimeStyle[] = [
  { id: "kawaii", name: "Kawaii", emoji: "🌸", desc: "fofa, doce e alegre", pitch: 1.95, rate: 1.12, excite: 0.05, pre: ["Ne, ", "Hmm~ ", "Ano, "], happyPre: ["Yatta! ", "Uwaa! ", "Ehehe~ "], tail: ", ne!", sample: "Ehehe~ Oi! Eu sou a Liss, vamos caçar uns bosses juntos, ne?", np: 1.14, nr: 1.05 },
  { id: "genki", name: "Genki", emoji: "⚡", desc: "elétrica, rápida e empolgada", pitch: 1.85, rate: 1.32, excite: 0.1, pre: ["Ei ei! ", "Bora! "], happyPre: ["Yahoo! ", "Sugoi! ", "Isso aí! "], sample: "Yahoo! O boss vai nascer, bora bora bora! Eu tô pronta!", np: 1.12, nr: 1.18 },
  { id: "tsundere", name: "Tsundere", emoji: "😤", desc: "orgulhosa e marrenta (mas fofa)", pitch: 1.75, rate: 1.1, excite: 0.08, pre: ["Hmph! ", "B-baka! ", "N-não é que eu ligue, mas "], happyPre: ["Hmph, até que foi bom! ", "N-não fiquei feliz não, tá? "], sample: "Hmph! N-não é que eu queira te ajudar, mas o próximo boss nasce já já, baka!", np: 1.1, nr: 1.06 },
  { id: "kuudere", name: "Kuudere", emoji: "🌙", desc: "calma, fria e misteriosa", pitch: 1.55, rate: 0.94, excite: 0, pre: ["… ", "Hm. "], happyPre: ["… Bom trabalho. "], sample: "… Hm. O próximo chefe aparece em breve. Esteja pronto.", np: 1.03, nr: 0.94 },
  { id: "dandere", name: "Dandere", emoji: "🎀", desc: "tímida e delicada", pitch: 1.9, rate: 0.98, excite: 0.02, pre: ["U-um… ", "É-é que… "], happyPre: ["Que bom… ", "E-eu fiquei feliz… "], sample: "U-um… se você quiser… eu posso te avisar quando o boss nascer…", np: 1.13, nr: 0.95 },
  { id: "onee", name: "Onee-san", emoji: "💋", desc: "madura, charmosa e confiante", pitch: 1.35, rate: 1.0, excite: 0.04, pre: ["Ara ara~ ", "Querido, "], happyPre: ["Ara ara~ muito bem! ", "Fufu~ "], sample: "Ara ara~ veio caçar comigo de novo? Fufu, o próximo boss é todo seu.", np: 1.0, nr: 1.0 },
  { id: "chibi", name: "Chibi", emoji: "🍬", desc: "mascote mini, voz bem fininha", pitch: 2, rate: 1.42, excite: 0.06, pre: ["Nya~ ", "Pii! "], happyPre: ["Nyaa! ", "Waaai! "], tail: ", nya!", sample: "Nyaa! Eu sou pequenininha mas caço boss igual gente grande, nya!", np: 1.22, nr: 1.12 },
];

// chave nova: a voz começa DESLIGADA para todo mundo; só liga quando a pessoa ativa
const KEY = "liss-voice-on";
const SKEY = "liss-voice-style2";
let on = false;
let style = "kawaii";
try {
  on = localStorage.getItem(KEY) === "1";
  style = localStorage.getItem(SKEY) || "kawaii";
} catch { /* */ }
if (!ANIME_VOICES.some((v) => v.id === style)) style = "kawaii";

const subs = new Set<(v: boolean) => void>();
const emit = () => subs.forEach((f) => f(on));
export const isVoiceOn = () => on;
export const voiceStyle = () => style;
export const voiceStyleInfo = () => ANIME_VOICES.find((v) => v.id === style) ?? ANIME_VOICES[0];
export function setVoice(v: boolean) {
  on = v;
  try { localStorage.setItem(KEY, v ? "1" : "0"); } catch { /* */ }
  if (!v) { stopNeural(); pending = null; }
  else ensureNeural();
  emit();
}
export function setVoiceStyle(id: string) {
  style = id;
  try { localStorage.setItem(SKEY, id); } catch { /* */ }
  emit();
}
export function onVoiceChange(f: (v: boolean) => void) { subs.add(f); return () => subs.delete(f); }

/** abre o seletor de voz (o componente VoicePicker escuta este evento) */
export function openVoicePicker() {
  window.dispatchEvent(new CustomEvent("liss-voice-picker"));
}


const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];

/** jeito de personagem: falas típicas no começo e às vezes no fim */
function characterize(t: string, st: AnimeStyle) {
  const happy = /!|boa|vit[oó]ria|venc|conseg|lend[aá]ri|m[ií]tic|n[ií]vel|parab|feito|ganh/i.test(t);
  let out = t;
  const r = Math.random();
  if (happy && st.happyPre.length && r < 0.55) out = pick(st.happyPre) + out;
  else if (!happy && st.pre.length && r < 0.35) out = pick(st.pre) + out;
  if (st.tail && Math.random() < 0.25 && !/\?$/.test(out)) out = out.replace(/[.!]?$/, st.tail);
  return out;
}

let last = "", lastAt = 0;
function clean(text: string) {
  return text
    .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, "")
    .replace(/[*_#>`|]/g, "")
    .replace(/https?:\/\/\S+/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 240);
}

/** fala só com a voz neural; se ela ainda está carregando, guarda a última fala e diz quando ficar pronta */
let pending: { text: string; st: AnimeStyle; at: number } | null = null;
function say(text: string, st: AnimeStyle) {
  if (neuralSay(text, st.np, st.nr)) { pending = null; return; }
  pending = { text, st, at: Date.now() };
  ensureNeural();
}
if (typeof window !== "undefined") {
  // silenciar (botão de som) corta a fala na hora, inclusive o que já estava na fila
  onMuteChange(() => { if (isMuted()) { stopNeural(); pending = null; } });
  // a voz (modelo de ~80 MB) só é baixada/carregada se a pessoa ligou a voz
  if (neuralSupported()) {
    if (on && neuralCached()) setTimeout(() => ensureNeural(), 1500);
    const first = () => { unlockAudio(); if (on) ensureNeural(); window.removeEventListener("pointerdown", first); window.removeEventListener("keydown", first); };
    window.addEventListener("pointerdown", first);
    window.addEventListener("keydown", first);
  }
  onNeuralChange(() => {
    if (neuralState() === "ready" && pending && Date.now() - pending.at < 20000 && on && !isMuted()) {
      const p = pending; pending = null;
      neuralSay(p.text, p.st.np, p.st.nr);
    }
  });
}

export function speak(text: string) {
  if (!on || isMuted() || typeof window === "undefined") return;
  const c = clean(text);
  if (!c) return;
  const now = Date.now();
  if (c === last && now - lastAt < 4000) return;
  last = c; lastAt = now;
  try {
    const st = voiceStyleInfo();
    say(characterize(c, st), st);
  } catch { /* */ }
}

/** ouvir uma amostra (funciona mesmo com a voz desligada) */
export function previewVoice(id: string) {
  if (typeof window === "undefined") return;
  const st = ANIME_VOICES.find((v) => v.id === id) ?? ANIME_VOICES[0];
  try { say(st.sample, st); } catch { /* */ }
}
