import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { Mic, MicOff, MonitorUp, MonitorX, PhoneOff, Loader2, Volume2, UserPlus, Headphones, HeadphoneOff, Maximize2, Eye, Settings } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Avatar } from "@/components/Avatar";

/*
 * Call de voz em malha (cada pessoa liga direto com cada outra, WebRTC).
 * O Supabase Realtime serve só de "telefonista" (ofertas/ICE); áudio e tela
 * vão de navegador para navegador, sem passar pelo banco.
 *
 * Transmissão de tela: cada conexão já nasce com um canal de vídeo reservado
 * (transceiver). Começar/parar de transmitir só troca a faixa desse canal
 * (replaceTrack), sem renegociar — por isso é rápido e não "trava" a call.
 * Quem está transmitindo é avisado pela presença (campo sharing).
 */

type Me = { id: string; nome: string; avatar_url: string | null };
type Peer = Me & { muted: boolean; deafened: boolean; sharing: boolean };
type Signal =
  | { kind: "sdp"; from: string; to: string; sdp: RTCSessionDescriptionInit }
  | { kind: "ice"; from: string; to: string; cand: RTCIceCandidateInit };

export type VoiceState = { muted: boolean; deafened: boolean; sharing: boolean; status: "mic" | "connecting" | "live" | "error"; count: number };
export type VoiceCallHandle = { toggleMute: () => void; toggleDeafen: () => void; toggleShare: () => void };

const ICE: RTCConfiguration = {
  iceServers: [
    { urls: ["stun:stun.l.google.com:19302", "stun:stun1.l.google.com:19302"] },
    { urls: "stun:stun.cloudflare.com:3478" },
  ],
};

const QUALITY = {
  "720p": { width: 1280, height: 720, frameRate: 30, bitrate: 2_500_000 },
  "1080p": { width: 1920, height: 1080, frameRate: 30, bitrate: 4_500_000 },
  "texto": { width: 1920, height: 1080, frameRate: 8, bitrate: 2_000_000 },
} as const;
type Quality = keyof typeof QUALITY;

type Conn = { pc: RTCPeerConnection; polite: boolean; making: boolean; ignore: boolean; audio: HTMLAudioElement; video: MediaStream };

/** sons curtos de entrar/sair (sem arquivo de áudio) */
function chime(kind: "join" | "leave" | "mute" | "unmute") {
  try {
    const ctx = new AudioContext();
    const notes = kind === "join" ? [523, 784] : kind === "leave" ? [784, 440] : kind === "mute" ? [440] : [660];
    notes.forEach((f, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = "sine";
      o.frequency.value = f;
      const t = ctx.currentTime + i * 0.11;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.12, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      o.connect(g).connect(ctx.destination);
      o.start(t);
      o.stop(t + 0.2);
    });
    setTimeout(() => void ctx.close(), 600);
  } catch { /* sem áudio */ }
}

export const VoiceCall = forwardRef<VoiceCallHandle, {
  room: string;
  title: string;
  me: Me;
  docked: boolean;
  onState: (s: VoiceState) => void;
  onLeave: () => void;
  onInvite?: () => void;
}>(function VoiceCall({ room, title, me, docked, onState, onLeave, onInvite }, ref) {
  const [status, setStatus] = useState<VoiceState["status"]>("mic");
  const [muted, setMuted] = useState(false);
  const [deafened, setDeafened] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [quality, setQuality] = useState<Quality>("720p");
  const [qOpen, setQOpen] = useState(false);
  const [peers, setPeers] = useState<Record<string, Peer>>({});
  const [speaking, setSpeaking] = useState<Record<string, boolean>>({});
  const [streams, setStreams] = useState<Record<string, MediaStream>>({});
  const [focus, setFocus] = useState<string | null>(null);

  const localRef = useRef<MediaStream | null>(null);
  const screenRef = useRef<MediaStream | null>(null);
  const chRef = useRef<RealtimeChannel | null>(null);
  const conns = useRef<Map<string, Conn>>(new Map());
  const stateRef = useRef({ muted: false, deafened: false, sharing: false });
  const peersRef = useRef<Record<string, Peer>>({});
  const stageRef = useRef<HTMLDivElement>(null);

  const count = Object.keys(peers).length + 1;
  useEffect(() => {
    onState({ muted, deafened, sharing, status, count });
    stateRef.current = { muted, deafened, sharing };
    if (status === "live") void chRef.current?.track({ nome: me.nome, avatar_url: me.avatar_url, muted, deafened, sharing });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [muted, deafened, sharing, status, count]);

  // surdo = não ouve ninguém (e fica mudo também, como no Discord)
  useEffect(() => {
    for (const c of conns.current.values()) c.audio.muted = deafened;
  }, [deafened]);

  useEffect(() => {
    let dead = false;
    const audioCtx = typeof AudioContext !== "undefined" ? new AudioContext() : null;
    const meters: { id: string; an: AnalyserNode; buf: Uint8Array }[] = [];
    const meter = (id: string, stream: MediaStream) => {
      if (!audioCtx || !stream.getAudioTracks().length) return;
      try {
        const src = audioCtx.createMediaStreamSource(stream);
        const an = audioCtx.createAnalyser();
        an.fftSize = 512;
        src.connect(an);
        meters.push({ id, an, buf: new Uint8Array(an.frequencyBinCount) });
      } catch { /* */ }
    };
    const tick = window.setInterval(() => {
      const next: Record<string, boolean> = {};
      for (const m of meters) {
        m.an.getByteFrequencyData(m.buf as Uint8Array<ArrayBuffer>);
        let s = 0;
        for (let i = 0; i < m.buf.length; i++) s += m.buf[i];
        next[m.id] = s / m.buf.length > 14;
      }
      if (stateRef.current.muted) next[me.id] = false;
      setSpeaking((prev) => (Object.keys(next).every((k) => prev[k] === next[k]) && Object.keys(prev).length === Object.keys(next).length ? prev : next));
    }, 160);

    const send = (msg: Signal) => void chRef.current?.send({ type: "broadcast", event: "signal", payload: msg });

    const connect = (id: string) => {
      const existing = conns.current.get(id);
      if (existing || !localRef.current) return existing;
      const pc = new RTCPeerConnection(ICE);
      const audio = new Audio();
      audio.autoplay = true;
      audio.muted = stateRef.current.deafened;
      const c: Conn = { pc, polite: me.id > id, making: false, ignore: false, audio, video: new MediaStream() };
      conns.current.set(id, c);
      for (const t of localRef.current.getAudioTracks()) pc.addTrack(t, localRef.current);
      // quem puxa a ligação reserva o canal de vídeo da tela
      if (me.id < id) {
        const tr = pc.addTransceiver("video", { direction: "sendrecv" });
        if (screenRef.current) void tr.sender.replaceTrack(screenRef.current.getVideoTracks()[0] ?? null);
      }
      pc.onicecandidate = (e) => e.candidate && send({ kind: "ice", from: me.id, to: id, cand: e.candidate.toJSON() });
      pc.onnegotiationneeded = async () => {
        try {
          c.making = true;
          await pc.setLocalDescription();
          if (pc.localDescription) send({ kind: "sdp", from: me.id, to: id, sdp: pc.localDescription.toJSON() });
        } catch { /* */ } finally { c.making = false; }
      };
      pc.ontrack = ({ track, streams: ss, transceiver }) => {
        if (track.kind === "audio") {
          const stream = ss[0] ?? new MediaStream([track]);
          audio.srcObject = stream;
          void audio.play().catch(() => {});
          meter(id, stream);
        } else {
          // o outro lado reservou o vídeo: passa a enviar por ele também
          if (transceiver.direction !== "sendrecv") transceiver.direction = "sendrecv";
          if (screenRef.current) void transceiver.sender.replaceTrack(screenRef.current.getVideoTracks()[0] ?? null);
          c.video = new MediaStream([track]);
          setStreams((s) => ({ ...s, [id]: c.video }));
        }
      };
      pc.onconnectionstatechange = () => {
        if (pc.connectionState === "failed") pc.restartIce();
      };
      return c;
    };
    const drop = (id: string) => {
      const c = conns.current.get(id);
      if (!c) return;
      c.pc.close();
      c.audio.srcObject = null;
      conns.current.delete(id);
      setStreams((s) => { const n = { ...s }; delete n[id]; return n; });
    };

    const onSignal = async (msg: Signal) => {
      if (msg.to !== me.id) return;
      const c = connect(msg.from);
      if (!c) return;
      const { pc } = c;
      try {
        if (msg.kind === "sdp") {
          const collision = msg.sdp.type === "offer" && (c.making || pc.signalingState !== "stable");
          c.ignore = !c.polite && collision;
          if (c.ignore) return;
          await pc.setRemoteDescription(msg.sdp);
          if (msg.sdp.type === "offer") {
            await pc.setLocalDescription();
            if (pc.localDescription) send({ kind: "sdp", from: me.id, to: msg.from, sdp: pc.localDescription.toJSON() });
          }
        } else {
          try { await pc.addIceCandidate(msg.cand); } catch (e) { if (!c.ignore) throw e; }
        }
      } catch { /* sinal fora de ordem: a próxima negociação corrige */ }
    };

    (async () => {
      try {
        localRef.current = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        });
      } catch {
        if (!dead) {
          setStatus("error");
          toast.error("Libere o microfone no navegador para entrar na call.");
        }
        return;
      }
      if (dead) { localRef.current.getTracks().forEach((t) => t.stop()); return; }
      meter(me.id, localRef.current);
      setStatus("connecting");
      const ch = supabase.channel(room, { config: { presence: { key: me.id }, broadcast: { self: false } } });
      chRef.current = ch;
      let first = true;
      ch.on("broadcast", { event: "signal" }, ({ payload }) => void onSignal(payload as Signal));
      ch.on("presence", { event: "sync" }, () => {
        const st = ch.presenceState<{ nome: string; avatar_url: string | null; muted: boolean; deafened?: boolean; sharing: boolean }>();
        const next: Record<string, Peer> = {};
        for (const [id, metas] of Object.entries(st)) {
          if (id === me.id || !metas[0]) continue;
          const m = metas[0];
          next[id] = { id, nome: m.nome, avatar_url: m.avatar_url, muted: !!m.muted, deafened: !!m.deafened, sharing: !!m.sharing };
        }
        const before = peersRef.current;
        if (!first) {
          if (Object.keys(next).some((id) => !before[id])) chime("join");
          else if (Object.keys(before).some((id) => !next[id])) chime("leave");
          for (const [id, p] of Object.entries(next)) if (p.sharing && !before[id]?.sharing) toast(`${p.nome} começou a transmitir a tela`, { icon: "🔴" });
        }
        first = false;
        peersRef.current = next;
        setPeers(next);
        // quem tem o id "menor" puxa a ligação; o outro só responde
        for (const id of Object.keys(next)) if (me.id < id) connect(id);
        for (const id of [...conns.current.keys()]) if (!next[id]) drop(id);
      });
      ch.subscribe((s) => {
        if (s === "SUBSCRIBED") {
          setStatus("live");
          chime("join");
          void ch.track({ nome: me.nome, avatar_url: me.avatar_url, ...stateRef.current });
        } else if (s === "CHANNEL_ERROR" || s === "TIMED_OUT") setStatus("connecting");
      });
    })();

    return () => {
      dead = true;
      chime("leave");
      window.clearInterval(tick);
      for (const id of [...conns.current.keys()]) drop(id);
      localRef.current?.getTracks().forEach((t) => t.stop());
      screenRef.current?.getTracks().forEach((t) => t.stop());
      localRef.current = null;
      screenRef.current = null;
      if (chRef.current) {
        const ch = chRef.current;
        void ch.untrack().finally(() => void supabase.removeChannel(ch));
      }
      chRef.current = null;
      void audioCtx?.close();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room, me.id]);

  function setMic(nextMuted: boolean) {
    localRef.current?.getAudioTracks().forEach((t) => (t.enabled = !nextMuted));
    setMuted(nextMuted);
  }
  function toggleMute() {
    const next = !muted;
    if (!next && deafened) setDeafened(false);
    setMic(next);
    chime(next ? "mute" : "unmute");
  }
  function toggleDeafen() {
    const next = !deafened;
    setDeafened(next);
    setMic(next ? true : false);
    chime(next ? "mute" : "unmute");
  }

  const videoSenders = () => {
    const out: RTCRtpSender[] = [];
    for (const c of conns.current.values()) {
      const tr = c.pc.getTransceivers().find((t) => t.receiver.track?.kind === "video");
      if (tr) out.push(tr.sender);
    }
    return out;
  };
  async function applyQuality(q: Quality, track?: MediaStreamTrack) {
    const cfg = QUALITY[q];
    const t = track ?? screenRef.current?.getVideoTracks()[0];
    if (!t) return;
    t.contentHint = q === "texto" ? "detail" : "motion";
    await t.applyConstraints({ width: { ideal: cfg.width }, height: { ideal: cfg.height }, frameRate: { ideal: cfg.frameRate } }).catch(() => {});
    for (const s of videoSenders()) {
      const p = s.getParameters();
      if (!p.encodings?.length) p.encodings = [{}];
      p.encodings[0].maxBitrate = cfg.bitrate;
      await s.setParameters(p).catch(() => {});
    }
  }
  async function startShare() {
    try {
      const cfg = QUALITY[quality];
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: { width: { ideal: cfg.width }, height: { ideal: cfg.height }, frameRate: { ideal: cfg.frameRate } },
        audio: false,
      });
      const track = stream.getVideoTracks()[0];
      screenRef.current = stream;
      track.onended = () => stopShare();
      await Promise.all(videoSenders().map((s) => s.replaceTrack(track)));
      await applyQuality(quality, track);
      setStreams((s) => ({ ...s, [me.id]: stream }));
      setFocus(me.id);
      setSharing(true);
    } catch {
      /* cancelou a escolha da tela */
    }
  }
  function stopShare() {
    const stream = screenRef.current;
    if (!stream) return;
    void Promise.all(videoSenders().map((s) => s.replaceTrack(null)));
    stream.getTracks().forEach((t) => t.stop());
    screenRef.current = null;
    setStreams((s) => { const n = { ...s }; delete n[me.id]; return n; });
    setSharing(false);
  }
  function toggleShare() { if (sharing) stopShare(); else void startShare(); }

  useImperativeHandle(ref, () => ({ toggleMute, toggleDeafen, toggleShare }));

  const everyone: Peer[] = [{ ...me, muted, deafened, sharing }, ...Object.values(peers)];
  // só mostra a tela de quem avisou que está transmitindo
  const live = everyone.filter((p) => p.sharing && streams[p.id]);
  const main = live.find((p) => p.id === focus) ?? live[0] ?? null;
  const statusText = status === "mic" ? "Pedindo o microfone…" : status === "connecting" ? "Conectando…" : status === "error" ? "Sem microfone" : `${everyone.length} na call`;
  const canShare = typeof navigator !== "undefined" && !!navigator.mediaDevices?.getDisplayMedia;

  if (!docked) return null;

  const btn = "grid h-12 w-12 place-items-center rounded-full transition active:scale-95";
  return (
    <div className="absolute inset-0 z-10 flex flex-col bg-[radial-gradient(ellipse_at_top,_color-mix(in_oklab,var(--primary)_14%,transparent),transparent_60%)] bg-background/95 backdrop-blur">
      <header className="flex items-center gap-2.5 border-b border-white/5 px-4 py-3">
        <span className="grid h-8 w-8 place-items-center rounded-lg bg-success/15 text-success"><Volume2 className="h-4 w-4" /></span>
        <div className="min-w-0">
          <p className="truncate font-bold leading-tight">{title}</p>
          <p className="flex items-center gap-1 text-[11px] text-muted-foreground">
            {status === "live" ? <span className="h-1.5 w-1.5 rounded-full bg-success" /> : status !== "error" && <Loader2 className="h-3 w-3 animate-spin" />}
            {statusText}{live.length ? ` · ${live.length} transmitindo` : ""}
          </p>
        </div>
      </header>

      <div ref={stageRef} className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-4">
        {main && (
          <div className="group/s relative overflow-hidden rounded-2xl border border-white/10 bg-black shadow-2xl">
            <ScreenVideo stream={streams[main.id]} muted />
            <div className="absolute inset-x-0 top-0 flex items-center gap-2 bg-gradient-to-b from-black/70 to-transparent p-2.5">
              <span className="rounded bg-destructive px-1.5 py-0.5 text-[10px] font-bold uppercase text-destructive-foreground">Ao vivo</span>
              <span className="text-xs font-semibold text-white">{main.id === me.id ? "Sua tela" : main.nome}</span>
              <span className="flex-1" />
              <FullBtn />
            </div>
          </div>
        )}
        {live.length > 1 && (
          <div className="flex gap-2 overflow-x-auto">
            {live.map((p) => (
              <button key={p.id} type="button" onClick={() => setFocus(p.id)} className={`flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${main?.id === p.id ? "border-primary bg-primary/15" : "border-white/10 bg-white/5"}`}>
                <Eye className="h-3.5 w-3.5" /> {p.id === me.id ? "Sua tela" : p.nome}
              </button>
            ))}
          </div>
        )}
        <div className={`grid gap-3 ${main ? "grid-cols-3 sm:grid-cols-4 xl:grid-cols-6" : everyone.length <= 2 ? "grid-cols-1 sm:grid-cols-2" : "grid-cols-2 sm:grid-cols-3 xl:grid-cols-4"}`}>
          {everyone.map((p) => {
            const talk = speaking[p.id] && !p.muted;
            return (
              <button type="button" key={p.id} onClick={() => p.sharing && setFocus(p.id)}
                className={`relative grid place-items-center overflow-hidden rounded-2xl border-2 bg-gradient-to-br from-white/[0.06] to-white/[0.02] transition ${main ? "aspect-square" : "aspect-video"} ${talk ? "border-success shadow-[0_0_24px_-6px] shadow-success" : "border-white/5"}`}>
                <div className={`rounded-full transition ${talk ? "ring-4 ring-success/60" : ""}`}>
                  <Avatar url={p.avatar_url} nome={p.nome} className={main ? "h-12 w-12" : "h-20 w-20"} textClass="text-lg" />
                </div>
                <span className="absolute bottom-2 left-2 flex max-w-[85%] items-center gap-1 rounded-lg bg-black/60 px-2 py-0.5 text-xs font-semibold text-white backdrop-blur">
                  {p.deafened ? <HeadphoneOff className="h-3 w-3 shrink-0 text-destructive" /> : p.muted && <MicOff className="h-3 w-3 shrink-0 text-destructive" />}
                  <span className="truncate">{p.nome}{p.id === me.id ? " (você)" : ""}</span>
                </span>
                {p.sharing && <span className="absolute right-2 top-2 rounded bg-destructive px-1.5 py-0.5 text-[9px] font-bold uppercase text-destructive-foreground">Ao vivo</span>}
              </button>
            );
          })}
        </div>
        {everyone.length === 1 && status === "live" && (
          <div className="mx-auto mt-2 max-w-sm rounded-2xl border border-white/10 bg-white/[0.03] p-4 text-center">
            <p className="text-sm font-semibold">Você é o primeiro aqui 🎧</p>
            <p className="mt-1 text-xs text-muted-foreground">Quem entrar neste canal de voz aparece aqui na hora.</p>
            {onInvite && <button type="button" onClick={onInvite} className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-primary px-3 py-1.5 text-xs font-bold text-primary-foreground"><UserPlus className="h-3.5 w-3.5" /> Copiar convite</button>}
          </div>
        )}
      </div>

      <footer className="relative flex items-center justify-center gap-2.5 border-t border-white/5 bg-black/20 p-3">
        <button type="button" onClick={toggleMute} title={muted ? "Ativar microfone" : "Silenciar"} className={`${btn} ${muted ? "bg-destructive text-destructive-foreground" : "bg-white/10 hover:bg-white/15"}`}>
          {muted ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
        </button>
        <button type="button" onClick={toggleDeafen} title={deafened ? "Voltar a ouvir" : "Desligar o som"} className={`${btn} ${deafened ? "bg-destructive text-destructive-foreground" : "bg-white/10 hover:bg-white/15"}`}>
          {deafened ? <HeadphoneOff className="h-5 w-5" /> : <Headphones className="h-5 w-5" />}
        </button>
        {canShare && (
          <div className="relative flex">
            <button type="button" onClick={toggleShare} title={sharing ? "Parar de transmitir" : "Transmitir tela"} className={`flex h-12 items-center gap-2 rounded-l-full pl-4 pr-3 text-sm font-semibold transition active:scale-95 ${sharing ? "bg-primary text-primary-foreground" : "bg-white/10 hover:bg-white/15"}`}>
              {sharing ? <MonitorX className="h-5 w-5" /> : <MonitorUp className="h-5 w-5" />}
              <span className="hidden sm:inline">{sharing ? "Parar" : "Transmitir"}</span>
            </button>
            <button type="button" onClick={() => setQOpen((v) => !v)} title="Qualidade" className={`grid h-12 w-9 place-items-center rounded-r-full border-l border-black/20 transition ${sharing ? "bg-primary text-primary-foreground" : "bg-white/10 hover:bg-white/15"}`}>
              <Settings className="h-4 w-4" />
            </button>
            {qOpen && (
              <div className="absolute bottom-full left-0 mb-2 w-52 overflow-hidden rounded-xl border border-white/10 bg-card shadow-2xl">
                <p className="border-b border-white/5 px-3 py-1.5 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Qualidade da transmissão</p>
                {(Object.keys(QUALITY) as Quality[]).map((q) => (
                  <button key={q} type="button" onClick={() => { setQuality(q); setQOpen(false); void applyQuality(q); }}
                    className={`flex w-full items-center justify-between px-3 py-2 text-left text-xs hover:bg-white/5 ${quality === q ? "text-primary" : ""}`}>
                    <span className="font-semibold">{q === "texto" ? "Texto nítido" : q}</span>
                    <span className="text-muted-foreground">{q === "texto" ? "8 fps · planilhas, mapa" : `${QUALITY[q].frameRate} fps · jogo, vídeo`}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
        <button type="button" onClick={onLeave} title="Sair da call" className="grid h-12 w-16 place-items-center rounded-full bg-destructive text-destructive-foreground transition hover:brightness-110 active:scale-95">
          <PhoneOff className="h-5 w-5" />
        </button>
      </footer>
    </div>
  );

  function FullBtn() {
    return (
      <button type="button" title="Tela cheia" onClick={(e) => {
        const box = (e.currentTarget.closest(".group\\/s") as HTMLElement | null) ?? stageRef.current;
        if (document.fullscreenElement) void document.exitFullscreen();
        else void box?.requestFullscreen?.();
      }} className="grid h-7 w-7 place-items-center rounded-lg bg-black/50 text-white hover:bg-black/70">
        <Maximize2 className="h-3.5 w-3.5" />
      </button>
    );
  }
});

function ScreenVideo({ stream, muted }: { stream: MediaStream; muted?: boolean }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    if (ref.current && ref.current.srcObject !== stream) ref.current.srcObject = stream;
  }, [stream]);
  return <video ref={ref} autoPlay playsInline muted={muted} className="max-h-[60vh] w-full bg-black object-contain [:fullscreen_&]:max-h-none [:fullscreen_&]:h-full" />;
}
