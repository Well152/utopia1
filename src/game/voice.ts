import { isMuted } from "./sfx";

/** Voz falada da Liss (voz do navegador em português, ajustada para ficar mais fofa) */
const KEY = "liss-voice";
let on = true;
try { on = localStorage.getItem(KEY) !== "0"; } catch { /* */ }
const subs = new Set<(v: boolean) => void>();
export const isVoiceOn = () => on;
export function setVoice(v: boolean) {
  on = v;
  try { localStorage.setItem(KEY, v ? "1" : "0"); } catch { /* */ }
  if (!v) try { window.speechSynthesis?.cancel(); } catch { /* */ }
  subs.forEach((f) => f(v));
}
export function onVoiceChange(f: (v: boolean) => void) { subs.add(f); return () => subs.delete(f); }

/** estilo da voz: "anime" (fofa, aguda e animada) ou "suave" */
export type VoiceStyle = "anime" | "suave";
const SKEY = "liss-voice-style";
let style: VoiceStyle = "anime";
try { if (localStorage.getItem(SKEY) === "suave") style = "suave"; } catch { /* */ }
export const voiceStyle = () => style;
export function setVoiceStyle(v: VoiceStyle) {
  style = v;
  try { localStorage.setItem(SKEY, v); } catch { /* */ }
  subs.forEach((f) => f(on));
}
/** botão 🗣️: desligada → anime → suave → desligada */
export function cycleVoice() {
  if (!on) { setVoiceStyle("anime"); setVoice(true); speak("Yatta! Agora eu falo com você, ne~!"); return; }
  if (style === "anime") { setVoiceStyle("suave"); speak("Oi! Agora com voz mais calminha."); return; }
  setVoice(false);
}
export const voiceLabel = () => (!on ? "Voz desligada" : style === "anime" ? "Voz de anime" : "Voz suave");

const KAWAII_HAPPY = ["Yatta! ", "Uwaa! ", "Ehehe~ "];
const KAWAII_SOFT = ["Ne, ", "Hmm~ ", "Ano, "];
/** jeitinho de personagem de anime: interjeições fofas e frases curtas com entonação */
function animeize(t: string) {
  const happy = /!|boa|vit[oó]ria|venc|conseg|lend[aá]ri|m[ií]tic|level|n[ií]vel|parab/i.test(t);
  const r = Math.random();
  let out = t;
  if (happy && r < 0.55) out = KAWAII_HAPPY[Math.floor(Math.random() * KAWAII_HAPPY.length)] + out;
  else if (!happy && r < 0.3) out = KAWAII_SOFT[Math.floor(Math.random() * KAWAII_SOFT.length)] + out;
  if (Math.random() < 0.25 && !/[?]$/.test(out)) out = out.replace(/[.!]?$/, ", ne!");
  return out;
}

let voice: SpeechSynthesisVoice | null = null;
function pickVoice() {
  const all = window.speechSynthesis?.getVoices?.() ?? [];
  const br = all.filter((v) => /pt[-_]BR/i.test(v.lang));
  const pt = br.length ? br : all.filter((v) => /^pt/i.test(v.lang));
  // prefere vozes femininas conhecidas
  voice = pt.find((v) => /francisca|maria|luciana|vit[oó]ria|camila|thalita|female|feminina/i.test(v.name))
    ?? pt.find((v) => /google/i.test(v.name)) ?? pt[0] ?? null;
}
if (typeof window !== "undefined" && "speechSynthesis" in window) {
  pickVoice();
  window.speechSynthesis.onvoiceschanged = pickVoice;
}

let last = "", lastAt = 0;
export function speak(text: string) {
  if (!on || isMuted() || typeof window === "undefined" || !("speechSynthesis" in window)) return;
  const clean = text
    .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, "")
    .replace(/[*_#>`~|]/g, "")
    .replace(/https?:\/\/\S+/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 220);
  if (!clean) return;
  const now = Date.now();
  if (clean === last && now - lastAt < 4000) return;
  last = clean; lastAt = now;
  try {
    const synth = window.speechSynthesis;
    synth.cancel();
    if (!voice) pickVoice();
    const anime = style === "anime";
    const text2 = anime ? animeize(clean) : clean;
    // fala frase por frase: no estilo anime cada frase tem sua entonação (sobe na empolgação e na pergunta)
    const parts = anime ? text2.match(/[^.!?]+[.!?~]*/g) ?? [text2] : [text2];
    for (const part of parts) {
      const p = part.trim();
      if (!p) continue;
      const u = new SpeechSynthesisUtterance(p);
      if (voice) u.voice = voice;
      u.lang = voice?.lang ?? "pt-BR";
      if (anime) {
        const excited = /!/.test(p), ask = /\?/.test(p);
        u.pitch = Math.min(2, (excited ? 1.95 : ask ? 1.9 : 1.8) + Math.random() * 0.05);
        u.rate = excited ? 1.18 : 1.1;
      } else {
        u.pitch = 1.3;
        u.rate = 1.02;
      }
      u.volume = 0.9;
      synth.speak(u);
    }
  } catch { /* */ }
}
