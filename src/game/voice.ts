import { isMuted } from "./sfx";
import { neuralSay, stopNeural } from "./neuralVoice";

/**
 * Voz falada da Liss — vozes femininas estilo anime.
 * Usa as vozes neurais/do sistema que o navegador tem (Edge: Francisca/Thalita Natural; Chrome: Google português;
 * Windows: Maria; Mac: Luciana) e aplica um "jeito de personagem" (tom, ritmo, entonação e falas típicas).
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

const KEY = "liss-voice";
const SKEY = "liss-voice-style2";
const VKEY = "liss-voice-name";
let on = true;
let style = "kawaii";
let voiceName = "";
try {
  on = localStorage.getItem(KEY) !== "0";
  style = localStorage.getItem(SKEY) || "kawaii";
  voiceName = localStorage.getItem(VKEY) || "";
} catch { /* */ }
if (!ANIME_VOICES.some((v) => v.id === style)) style = "kawaii";

const subs = new Set<(v: boolean) => void>();
const emit = () => subs.forEach((f) => f(on));
export const isVoiceOn = () => on;
export const voiceStyle = () => style;
export const voiceStyleInfo = () => ANIME_VOICES.find((v) => v.id === style) ?? ANIME_VOICES[0];
export const chosenVoiceName = () => voiceName;
export function setVoice(v: boolean) {
  on = v;
  try { localStorage.setItem(KEY, v ? "1" : "0"); } catch { /* */ }
  if (!v) { try { window.speechSynthesis?.cancel(); } catch { /* */ } stopNeural(); }
  emit();
}
export function setVoiceStyle(id: string) {
  style = id;
  try { localStorage.setItem(SKEY, id); } catch { /* */ }
  emit();
}
export function setVoiceName(n: string) {
  voiceName = n;
  try { localStorage.setItem(VKEY, n); } catch { /* */ }
  pickVoice();
  emit();
}
export function onVoiceChange(f: (v: boolean) => void) { subs.add(f); return () => subs.delete(f); }

/** abre o seletor de voz (o componente VoicePicker escuta este evento) */
export function openVoicePicker() {
  window.dispatchEvent(new CustomEvent("liss-voice-picker"));
}

// ---------- vozes do navegador ----------
const FEMALE = /francisca|thalita|maria|luciana|vit[oó]ria|camila|leila|yara|manuela|brenda|elza|giovanna|leticia|let[ií]cia|female|feminina|google portugu|fernanda|raquel|joana|catarina/i;
const MALE = /daniel|ant[oô]nio|donato|fabio|f[aá]bio|humberto|julio|j[uú]lio|nicolau|valerio|val[eé]rio|felipe|duarte|cristiano|male\b/i;

export function femaleVoices(): SpeechSynthesisVoice[] {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return [];
  const all = window.speechSynthesis.getVoices();
  const pt = all.filter((v) => /^pt/i.test(v.lang));
  const fem = pt.filter((v) => FEMALE.test(v.name) || !MALE.test(v.name));
  // neurais (Natural/Online/Google) primeiro, depois pt-BR
  const score = (v: SpeechSynthesisVoice) => (/natural|online|neural/i.test(v.name) ? 0 : /google/i.test(v.name) ? 1 : 2) * 2 + (/BR/i.test(v.lang) ? 0 : 1);
  return fem.sort((a, b) => score(a) - score(b));
}

let voice: SpeechSynthesisVoice | null = null;
function pickVoice() {
  const list = femaleVoices();
  voice = (voiceName && list.find((v) => v.name === voiceName)) || list[0] || null;
}
if (typeof window !== "undefined" && "speechSynthesis" in window) {
  pickVoice();
  window.speechSynthesis.onvoiceschanged = () => { pickVoice(); emit(); };
}
export const currentVoiceName = () => voice?.name ?? "";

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

function say(text: string, st: AnimeStyle) {
  const synth = "speechSynthesis" in window ? window.speechSynthesis : null;
  synth?.cancel();
  // voz neural (Kokoro) quando o jogador ligou e ela já carregou; senão, a do navegador
  if (neuralSay(text, st.np, st.nr)) return;
  stopNeural();
  if (!synth) return;
  if (!voice) pickVoice();
  const parts = text.match(/[^.!?…]+[.!?…~]*/g) ?? [text];
  for (const part of parts) {
    const p = part.replace(/~/g, "").trim();
    if (!p) continue;
    const u = new SpeechSynthesisUtterance(p);
    if (voice) u.voice = voice;
    u.lang = voice?.lang ?? "pt-BR";
    const excited = /!/.test(part), ask = /\?/.test(part);
    u.pitch = Math.min(2, st.pitch + (excited ? st.excite + 0.05 : ask ? 0.06 : 0) + Math.random() * 0.03);
    u.rate = Math.min(1.6, st.rate + (excited ? st.excite : 0));
    u.volume = 0.92;
    synth.speak(u);
  }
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
