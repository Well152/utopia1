/**
 * Voz neural da Liss (de verdade, não a do navegador).
 * Modelo Kokoro-82M (Apache-2.0) rodando no próprio navegador, num Web Worker:
 * - texto → fonemas do português do Brasil com o eSpeak NG (pacote "phonemizer", Apache-2.0)
 * - fonemas → áudio com o Kokoro (transformers.js + ONNX Runtime Web)
 * Baixa ~95 MB na primeira vez (fica guardado no cache do navegador). Nada é enviado para servidor nenhum.
 */

export type NeuralVoice = { id: string; name: string; desc: string; mix: [string, number][] };

/** Dora é a voz feminina do português do Brasil; as misturas com vozes japonesas deixam o timbre mais "anime" */
export const NEURAL_VOICES: NeuralVoice[] = [
  { id: "dora", name: "Dora", desc: "natural, português do Brasil", mix: [["pf_dora", 1]] },
  { id: "dora-alpha", name: "Dora × Alpha", desc: "timbre de anime (experimental)", mix: [["pf_dora", 0.65], ["jf_alpha", 0.35]] },
  { id: "dora-nezumi", name: "Dora × Nezumi", desc: "mais fofinha (experimental)", mix: [["pf_dora", 0.65], ["jf_nezumi", 0.35]] },
];

const MODEL = "onnx-community/Kokoro-82M-v1.0-ONNX";
const TF = "https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1/dist/transformers.web.min.js";
const PH = "https://cdn.jsdelivr.net/npm/phonemizer@1.2.1/dist/phonemizer.js";

// código do worker (módulo), montado como texto para não entrar no build do servidor
const WORKER_SRC = `
const MODEL = ${JSON.stringify(MODEL)};
let tf, ph, model, tok;
const voices = new Map();
const PUNCT = ';:,.!?¡¿—…"«»“”(){}[]';
const esc = (s) => s.replace(/[.*+?^\${}()|[\\]\\\\]/g, "\\\\$&");
const PUNCT_RE = new RegExp("(\\\\s*[" + esc(PUNCT) + "]+\\\\s*)+", "g");
// mesmas trocas que o Kokoro usa no treino (misaki/espeak.py, EspeakG2P)
const E2M = [["a^ɪ","I"],["a^ʊ","W"],["d^z","ʣ"],["d^ʒ","ʤ"],["e^ɪ","A"],["o^ʊ","O"],["ə^ʊ","Q"],["s^s","S"],["t^s","ʦ"],["t^ʃ","ʧ"],["ɔ^ɪ","Y"]];
function split(text) {
  const out = []; let prev = 0;
  for (const m of text.matchAll(PUNCT_RE)) {
    if (prev < m.index) out.push({ p: false, t: text.slice(prev, m.index) });
    if (m[0].length) out.push({ p: true, t: m[0] });
    prev = m.index + m[0].length;
  }
  if (prev < text.length) out.push({ p: false, t: text.slice(prev) });
  return out;
}
async function g2p(text) {
  const parts = await Promise.all(split(text).map(async (s) => s.p ? s.t : (await ph.phonemize(s.t, "pt-br")).join(" ")));
  let ps = parts.join("").replace(/\\u200d/g, "^");
  for (const [a, b] of E2M) ps = ps.split(a).join(b);
  return ps.replace(/\\^/g, "").replace(/-/g, "").trim();
}
async function voiceData(id) {
  if (voices.has(id)) return voices.get(id);
  const url = "https://huggingface.co/" + MODEL + "/resolve/main/voices/" + id + ".bin";
  let buf;
  try {
    const c = await caches.open("liss-kokoro-voices");
    const hit = await c.match(url);
    if (hit) buf = await hit.arrayBuffer();
    else { const r = await fetch(url); buf = await r.arrayBuffer(); try { await c.put(url, new Response(buf.slice(0))); } catch (e) {} }
  } catch (e) { buf = await (await fetch(url)).arrayBuffer(); }
  const v = new Float32Array(buf); voices.set(id, v); return v;
}
async function mixVoice(mix) {
  const datas = await Promise.all(mix.map(([id]) => voiceData(id)));
  const out = new Float32Array(datas[0].length);
  mix.forEach(([, w], i) => { const d = datas[i]; for (let k = 0; k < out.length; k++) out[k] += d[k] * w; });
  return out;
}
async function init({ tfUrl, phUrl }) {
  [tf, ph] = await Promise.all([import(tfUrl), import(phUrl)]);
  tf.env.allowLocalModels = false;
  const seen = {};
  const progress = (p) => {
    if (p.status === "progress" && p.file) {
      seen[p.file] = { l: p.loaded || 0, t: p.total || 0 };
      let l = 0, t = 0; for (const k in seen) { l += seen[k].l; t += seen[k].t; }
      if (t) postMessage({ type: "progress", pct: Math.round((l / t) * 100) });
    }
  };
  [model, tok] = await Promise.all([
    tf.StyleTextToSpeech2Model.from_pretrained(MODEL, { dtype: "q8", device: "wasm", progress_callback: progress }),
    tf.AutoTokenizer.from_pretrained(MODEL),
  ]);
  await voiceData("pf_dora");
  postMessage({ type: "ready" });
}
async function speak({ id, text, mix, speed }) {
  const style = await mixVoice(mix);
  const sentences = text.match(/[^.!?…]+[.!?…]*/g) || [text];
  for (const s of sentences) {
    const t = s.trim(); if (!t) continue;
    const ps = await g2p(t);
    if (!ps) continue;
    const { input_ids } = tok(ps, { truncation: true });
    const n = Math.min(Math.max(input_ids.dims.at(-1) - 2, 0), 509);
    const st = style.slice(n * 256, n * 256 + 256);
    const { waveform } = await model({ input_ids, style: new tf.Tensor("float32", st, [1, 256]), speed: new tf.Tensor("float32", [speed], [1]) });
    const pcm = new Float32Array(waveform.data);
    postMessage({ type: "audio", id, pcm }, [pcm.buffer]);
  }
  postMessage({ type: "done", id });
}
onmessage = async (e) => {
  const m = e.data;
  try {
    if (m.type === "init") await init(m);
    else if (m.type === "speak") await speak(m);
  } catch (err) { postMessage({ type: "error", id: m.id, msg: String(err && err.message || err) }); }
};
`;

type State = "off" | "loading" | "ready" | "error";
const KEY = "liss-neural";
const NKEY = "liss-neural-voice";
let enabled = false;
let chosen = "dora-alpha";
try {
  enabled = localStorage.getItem(KEY) === "1";
  chosen = localStorage.getItem(NKEY) || "dora-alpha";
} catch { /* */ }
if (!NEURAL_VOICES.some((v) => v.id === chosen)) chosen = "dora";

let state: State = "off";
let pct = 0;
let errMsg = "";
let worker: Worker | null = null;
let ctx: AudioContext | null = null;
let playId = 0;
let nextAt = 0;
let sources: AudioBufferSourceNode[] = [];
let curRate = 1;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());

export const neuralEnabled = () => enabled;
export const neuralState = () => state;
export const neuralProgress = () => pct;
export const neuralError = () => errMsg;
export const neuralVoiceId = () => chosen;
export function onNeuralChange(f: () => void) { subs.add(f); return () => subs.delete(f); }
export const neuralSupported = () => typeof window !== "undefined" && "Worker" in window && "AudioContext" in window && typeof WebAssembly === "object";

export function setNeuralVoice(id: string) {
  chosen = id;
  try { localStorage.setItem(NKEY, id); } catch { /* */ }
  emit();
}

export function setNeuralEnabled(v: boolean) {
  enabled = v;
  try { localStorage.setItem(KEY, v ? "1" : "0"); } catch { /* */ }
  if (v) ensureNeural(); else stopNeural();
  emit();
}

function onMsg(e: MessageEvent) {
  const m = e.data;
  if (m.type === "progress") { pct = m.pct; emit(); }
  else if (m.type === "ready") { state = "ready"; pct = 100; emit(); }
  else if (m.type === "error") {
    if (state === "loading") { state = "error"; errMsg = m.msg; emit(); }
    else console.warn("[voz neural]", m.msg);
  } else if (m.type === "audio" && m.id === playId) play(m.pcm as Float32Array);
}

/** começa a baixar/carregar o modelo (só uma vez) */
export function ensureNeural() {
  if (!neuralSupported() || worker) return;
  state = "loading"; pct = 0; errMsg = ""; emit();
  try {
    const url = URL.createObjectURL(new Blob([WORKER_SRC], { type: "text/javascript" }));
    worker = new Worker(url, { type: "module" });
    worker.onmessage = onMsg;
    worker.onerror = (e) => { state = "error"; errMsg = e.message || "falha ao carregar"; emit(); };
    worker.postMessage({ type: "init", tfUrl: TF, phUrl: PH });
  } catch (e) {
    state = "error"; errMsg = String(e); emit();
  }
}

function play(pcm: Float32Array) {
  if (!ctx) return;
  const buf = ctx.createBuffer(1, pcm.length, 24000);
  buf.getChannelData(0).set(pcm);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  src.playbackRate.value = curRate; // sobe o tom (voz mais jovem/anime)
  const g = ctx.createGain(); g.gain.value = 0.95;
  src.connect(g).connect(ctx.destination);
  const at = Math.max(ctx.currentTime + 0.02, nextAt);
  src.start(at);
  nextAt = at + buf.duration / curRate + 0.06;
  sources.push(src);
  src.onended = () => { sources = sources.filter((s) => s !== src); };
}

export function stopNeural() {
  playId++;
  sources.forEach((s) => { try { s.stop(); } catch { /* */ } });
  sources = [];
  nextAt = 0;
}

/**
 * Fala com a voz neural. pitch = quanto sobe o tom (1 = normal); rate = velocidade final.
 * Retorna false se ainda não está pronta (aí quem chamou usa a voz do navegador).
 */
export function neuralSay(text: string, pitch = 1.12, rate = 1, voiceId = chosen): boolean {
  if (!enabled || state !== "ready" || !worker) return false;
  try {
    if (!ctx) ctx = new AudioContext();
    if (ctx.state === "suspended") void ctx.resume();
  } catch { return false; }
  stopNeural();
  const v = NEURAL_VOICES.find((x) => x.id === voiceId) ?? NEURAL_VOICES[0];
  curRate = Math.max(0.8, Math.min(1.35, pitch));
  // tocar mais rápido sobe o tom, então o modelo fala mais devagar para compensar
  const speed = Math.max(0.6, Math.min(1.6, rate / curRate));
  worker.postMessage({ type: "speak", id: playId, text: text.replace(/~/g, ""), mix: v.mix, speed });
  return true;
}

// se já estava ligada numa visita anterior, carrega sozinha (do cache, sem baixar de novo)
if (typeof window !== "undefined" && enabled) setTimeout(() => ensureNeural(), 2500);
