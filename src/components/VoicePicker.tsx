import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Play, X } from "lucide-react";
import { ANIME_VOICES, isVoiceOn, onVoiceChange, previewVoice, setVoice, setVoiceStyle, voiceStyle } from "@/game/voice";
import {
  NEURAL_VOICES,
  ensureNeural,
  neuralError,
  neuralProgress,
  neuralState,
  neuralSupported,
  neuralVoiceId,
  onNeuralChange,
  setNeuralVoice,
} from "@/game/neuralVoice";

/** Janela para escolher a voz de anime da Liss (abre pelo botão 🌸 ou pelo menu da Liss) */
export function VoicePicker() {
  const [open, setOpen] = useState(false);
  const [, tick] = useState(0);
  useEffect(() => {
    const o = () => setOpen(true);
    window.addEventListener("liss-voice-picker", o);
    const off = onVoiceChange(() => tick((n) => n + 1));
    const off2 = onNeuralChange(() => tick((n) => n + 1));
    return () => {
      window.removeEventListener("liss-voice-picker", o);
      off();
      off2();
    };
  }, []);
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [open]);
  if (!open || typeof document === "undefined") return null;

  const on = isVoiceOn();
  const cur = voiceStyle();

  return createPortal(
    <div className="vp-back" onClick={() => setOpen(false)}>
      <div className="vp" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Escolher voz da Liss">
        <div className="vp-head">
          <div>
            <b>🎙️ Voz da Liss</b>
            <span>Escolha o jeito de anime que ela fala. Clique em ▶ para ouvir.</span>
          </div>
          <button className="vp-x" onClick={() => setOpen(false)} aria-label="Fechar"><X className="h-4 w-4" /></button>
        </div>

        <label className="vp-switch">
          <input type="checkbox" checked={on} onChange={(e) => setVoice(e.target.checked)} />
          <span className="vp-track"><i /></span>
          {on ? "Voz ligada" : "Voz desligada"}
        </label>

        <div className="vp-grid">
          {ANIME_VOICES.map((v) => (
            <div key={v.id} className={`vp-card ${cur === v.id ? "is-on" : ""}`} onClick={() => { setVoiceStyle(v.id); if (!on) setVoice(true); previewVoice(v.id); }} role="button">
              <span className="vp-emo">{v.emoji}</span>
              <span className="min-w-0 flex-1">
                <b>{v.name}</b>
                <small>{v.desc}</small>
              </span>
              <button className="vp-play" onClick={(e) => { e.stopPropagation(); previewVoice(v.id); }} title="Ouvir"><Play className="h-3.5 w-3.5" /></button>
            </div>
          ))}
        </div>

        <NeuralBox cur={cur} />

      </div>
    </div>,
    document.body,
  );
}

/** Voz neural (Kokoro, roda no navegador): mostra o download e escolhe o timbre */
function NeuralBox({ cur }: { cur: string }) {
  if (!neuralSupported()) return <div className="vp-neural"><small>Seu navegador não consegue rodar a voz da Liss (precisa de um navegador atualizado com WebAssembly).</small></div>;
  const st = neuralState(), pct = neuralProgress(), vid = neuralVoiceId();
  if (st === "off") ensureNeural();
  return (
    <div className="vp-neural is-on">
      <b>✨ Timbre da voz</b>
      {(st === "loading" || st === "off") && (
        <div className="vp-load">
          <div className="vp-bar"><i style={{ width: `${Math.max(3, pct)}%` }} /></div>
          <small>Carregando a voz da Liss… {pct}% (~95 MB só na primeira vez, depois fica salva no navegador)</small>
        </div>
      )}
      {st === "error" && (
        <div className="vp-load is-err">
          <small>Não deu para carregar a voz ({neuralError() || "erro"}).</small>
          <button className="vp-retry" onClick={() => ensureNeural(true)}>Tentar de novo</button>
        </div>
      )}
      <div className="vp-nvoices">
        {NEURAL_VOICES.map((v) => (
          <button key={v.id} className={`vp-nv ${vid === v.id ? "is-on" : ""}`} disabled={st !== "ready"}
            onClick={() => { setNeuralVoice(v.id); previewVoice(cur); }}>
            <b>{v.name}</b><small>{v.desc}</small>
          </button>
        ))}
      </div>
      {st === "ready" && <small className="vp-ok">✅ Voz pronta. Clique num jeito de anime acima para ouvir.</small>}
    </div>
  );
}
