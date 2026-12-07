import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Play, X } from "lucide-react";
import {
  ANIME_VOICES,
  chosenVoiceName,
  currentVoiceName,
  femaleVoices,
  isVoiceOn,
  onVoiceChange,
  previewVoice,
  setVoice,
  setVoiceName,
  setVoiceStyle,
  voiceStyle,
} from "@/game/voice";

/** Janela para escolher a voz de anime da Liss (abre pelo botão 🌸 ou pelo menu da Liss) */
export function VoicePicker() {
  const [open, setOpen] = useState(false);
  const [, tick] = useState(0);
  useEffect(() => {
    const o = () => setOpen(true);
    window.addEventListener("liss-voice-picker", o);
    const off = onVoiceChange(() => tick((n) => n + 1));
    return () => {
      window.removeEventListener("liss-voice-picker", o);
      off();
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
  const voices = femaleVoices();
  const vName = chosenVoiceName() || currentVoiceName();
  const hasNatural = voices.some((v) => /natural|online|neural|google/i.test(v.name));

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

        <div className="vp-sys">
          <span>Voz base (do seu navegador)</span>
          {voices.length ? (
            <select value={vName} onChange={(e) => { setVoiceName(e.target.value); previewVoice(cur); }}>
              {voices.map((v) => (
                <option key={v.name} value={v.name}>{v.name.replace(/^Microsoft /, "").replace(/ - Portuguese \(Brazil\)| \(Portuguese.*\)/i, "")}{/natural|online/i.test(v.name) ? " ✨" : ""}</option>
              ))}
            </select>
          ) : (
            <em>Seu navegador não tem voz feminina em português instalada.</em>
          )}
          {!hasNatural && <small>Dica: no navegador <b>Microsoft Edge</b> aparecem as vozes neurais “Francisca” e “Thalita” (✨), que soam bem mais naturais.</small>}
        </div>
      </div>
    </div>,
    document.body,
  );
}
