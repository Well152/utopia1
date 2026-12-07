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
    const u = new SpeechSynthesisUtterance(clean);
    if (!voice) pickVoice();
    if (voice) u.voice = voice;
    u.lang = voice?.lang ?? "pt-BR";
    u.pitch = 1.45;
    u.rate = 1.08;
    u.volume = 0.9;
    synth.speak(u);
  } catch { /* */ }
}
