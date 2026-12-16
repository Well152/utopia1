import { useEffect, useRef, useState } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { Mic, MicOff, MonitorUp, MonitorX, PhoneOff, Loader2, Volume2, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Avatar } from "@/components/Avatar";

/*
 * Call de voz em malha (cada pessoa liga direto com cada outra, WebRTC).
 * O Supabase Realtime serve só de "telefonista" (troca de ofertas/ICE);
 * o áudio e a tela vão de navegador para navegador, sem passar pelo banco.
 * Usa o padrão "perfect negotiation" para evitar colisão de ofertas.
 */

type Me = { id: string; nome: string; avatar_url: string | null };
type Peer = Me & { muted: boolean; sharing: boolean };
type Signal =
  | { kind: "sdp"; from: string; to: string; sdp: RTCSessionDescriptionInit }
  | { kind: "ice"; from: string; to: string; cand: RTCIceCandidateInit };

const ICE: RTCConfiguration = {
  iceServers: [
    { urls: ["stun:stun.l.google.com:19302", "stun:stun1.l.google.com:19302"] },
    { urls: "stun:stun.cloudflare.com:3478" },
  ],
};

type Conn = { pc: RTCPeerConnection; polite: boolean; making: boolean; ignore: boolean; audio: HTMLAudioElement; screen?: MediaStream };

export function VoiceCall({
  room,
  title,
  me,
  docked,
  onState,
  onLeave,
  candidates,
  onInvite,
}: {
  room: string;
  title: string;
  me: Me;
  docked: boolean;
  onState: (s: { muted: boolean; sharing: boolean }) => void;
  onLeave: () => void;
  candidates?: Me[];
  onInvite?: () => void;
}) {
  const [status, setStatus] = useState<"mic" | "connecting" | "live" | "error">("mic");
  const [muted, setMuted] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [peers, setPeers] = useState<Record<string, Peer>>({});
  const [speaking, setSpeaking] = useState<Record<string, boolean>>({});
  const [screens, setScreens] = useState<Record<string, MediaStream>>({});
  const [focus, setFocus] = useState<string | null>(null);

  const localRef = useRef<MediaStream | null>(null);
  const screenRef = useRef<MediaStream | null>(null);
  const chRef = useRef<RealtimeChannel | null>(null);
  const conns = useRef<Map<string, Conn>>(new Map());
  const stateRef = useRef({ muted: false, sharing: false });

  useEffect(() => {
    onState({ muted, sharing });
    stateRef.current = { muted, sharing };
    void chRef.current?.track({ nome: me.nome, avatar_url: me.avatar_url, muted, sharing });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [muted, sharing]);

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
      setSpeaking(next);
    }, 180);

    const send = (msg: Signal) => void chRef.current?.send({ type: "broadcast", event: "signal", payload: msg });

    const connect = (id: string) => {
      if (conns.current.has(id) || !localRef.current) return conns.current.get(id);
      const pc = new RTCPeerConnection(ICE);
      const audio = new Audio();
      audio.autoplay = true;
      const c: Conn = { pc, polite: me.id > id, making: false, ignore: false, audio };
      conns.current.set(id, c);
      for (const t of localRef.current.getTracks()) pc.addTrack(t, localRef.current);
      if (screenRef.current) for (const t of screenRef.current.getVideoTracks()) pc.addTrack(t, screenRef.current);
      pc.onicecandidate = (e) => e.candidate && send({ kind: "ice", from: me.id, to: id, cand: e.candidate.toJSON() });
      pc.onnegotiationneeded = async () => {
        try {
          c.making = true;
          await pc.setLocalDescription();
          if (pc.localDescription) send({ kind: "sdp", from: me.id, to: id, sdp: pc.localDescription.toJSON() });
        } catch { /* */ } finally { c.making = false; }
      };
      pc.ontrack = ({ track, streams }) => {
        const stream = streams[0] ?? new MediaStream([track]);
        if (track.kind === "audio") {
          audio.srcObject = stream;
          void audio.play().catch(() => {});
          meter(id, stream);
        } else {
          setScreens((s) => ({ ...s, [id]: stream }));
          track.onended = () => setScreens((s) => { const n = { ...s }; delete n[id]; return n; });
          stream.onremovetrack = () => setScreens((s) => { const n = { ...s }; delete n[id]; return n; });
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
      setScreens((s) => { const n = { ...s }; delete n[id]; return n; });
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
      ch.on("broadcast", { event: "signal" }, ({ payload }) => void onSignal(payload as Signal));
      ch.on("presence", { event: "sync" }, () => {
        const st = ch.presenceState<{ nome: string; avatar_url: string | null; muted: boolean; sharing: boolean }>();
        const next: Record<string, Peer> = {};
        for (const [id, metas] of Object.entries(st)) {
          if (id === me.id || !metas[0]) continue;
          next[id] = { id, nome: metas[0].nome, avatar_url: metas[0].avatar_url, muted: !!metas[0].muted, sharing: !!metas[0].sharing };
        }
        setPeers(next);
        // quem tem o id "menor" puxa a ligação; o outro só responde
        for (const id of Object.keys(next)) if (me.id < id) connect(id);
        for (const id of [...conns.current.keys()]) if (!next[id]) drop(id);
      });
      ch.subscribe((s) => {
        if (s === "SUBSCRIBED") {
          setStatus("live");
          void ch.track({ nome: me.nome, avatar_url: me.avatar_url, ...stateRef.current });
        } else if (s === "CHANNEL_ERROR" || s === "TIMED_OUT") setStatus("connecting");
      });
    })();

    return () => {
      dead = true;
      window.clearInterval(tick);
      for (const id of [...conns.current.keys()]) drop(id);
      localRef.current?.getTracks().forEach((t) => t.stop());
      screenRef.current?.getTracks().forEach((t) => t.stop());
      localRef.current = null;
      screenRef.current = null;
      if (chRef.current) void supabase.removeChannel(chRef.current);
      chRef.current = null;
      void audioCtx?.close();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room, me.id]);

  function toggleMute() {
    const next = !muted;
    localRef.current?.getAudioTracks().forEach((t) => (t.enabled = !next));
    setMuted(next);
  }

  async function toggleShare() {
    if (sharing) return stopShare();
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 15 }, audio: false });
      screenRef.current = stream;
      const track = stream.getVideoTracks()[0];
      track.onended = () => stopShare();
      for (const c of conns.current.values()) c.pc.addTrack(track, stream);
      setScreens((s) => ({ ...s, [me.id]: stream }));
      setFocus(me.id);
      setSharing(true);
    } catch {
      /* cancelou a escolha da tela */
    }
  }
  function stopShare() {
    const stream = screenRef.current;
    if (!stream) return;
    for (const c of conns.current.values()) {
      for (const sender of c.pc.getSenders()) if (sender.track && sender.track.kind === "video") c.pc.removeTrack(sender);
    }
    stream.getTracks().forEach((t) => t.stop());
    screenRef.current = null;
    setScreens((s) => { const n = { ...s }; delete n[me.id]; return n; });
    setSharing(false);
  }

  const everyone: Peer[] = [{ ...me, muted, sharing }, ...Object.values(peers)];
  const shownScreen = focus && screens[focus] ? focus : Object.keys(screens)[0] ?? null;
  const statusText = status === "mic" ? "Pedindo o microfone…" : status === "connecting" ? "Conectando…" : status === "error" ? "Sem microfone" : `${everyone.length} na call`;

  const controls = (
    <div className="flex items-center gap-2">
      <button type="button" onClick={toggleMute} title={muted ? "Ativar microfone" : "Silenciar"} className={`grid h-11 w-11 place-items-center rounded-full transition ${muted ? "bg-destructive text-destructive-foreground" : "bg-secondary hover:bg-secondary/70"}`}>
        {muted ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
      </button>
      {typeof navigator !== "undefined" && !!navigator.mediaDevices?.getDisplayMedia && (
        <button type="button" onClick={toggleShare} title={sharing ? "Parar de transmitir" : "Transmitir tela"} className={`grid h-11 w-11 place-items-center rounded-full transition ${sharing ? "bg-primary text-primary-foreground" : "bg-secondary hover:bg-secondary/70"}`}>
          {sharing ? <MonitorX className="h-5 w-5" /> : <MonitorUp className="h-5 w-5" />}
        </button>
      )}
      {onInvite && (
        <button type="button" onClick={onInvite} title="Chamar alguém" className="grid h-11 w-11 place-items-center rounded-full bg-secondary transition hover:bg-secondary/70">
          <UserPlus className="h-5 w-5" />
        </button>
      )}
      <button type="button" onClick={onLeave} title="Sair da call" className="grid h-11 w-14 place-items-center rounded-full bg-destructive text-destructive-foreground transition hover:brightness-110">
        <PhoneOff className="h-5 w-5" />
      </button>
    </div>
  );

  if (!docked) {
    // mini barra quando a pessoa volta para os canais de texto
    return (
      <div className="pointer-events-auto absolute bottom-20 right-4 z-20 flex items-center gap-3 rounded-2xl border border-success/40 bg-card/95 px-3 py-2 shadow-xl backdrop-blur">
        <div className="flex -space-x-2">
          {everyone.slice(0, 4).map((p) => (
            <Avatar key={p.id} url={p.avatar_url} nome={p.nome} className={`h-7 w-7 ring-2 ${speaking[p.id] ? "ring-success" : "ring-card"}`} />
          ))}
        </div>
        <div className="text-xs">
          <p className="font-bold text-success">{title}</p>
          <p className="text-muted-foreground">{statusText}</p>
        </div>
        <button type="button" onClick={toggleMute} className={`grid h-8 w-8 place-items-center rounded-full ${muted ? "bg-destructive text-destructive-foreground" : "bg-secondary"}`}>{muted ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}</button>
        <button type="button" onClick={onLeave} className="grid h-8 w-8 place-items-center rounded-full bg-destructive text-destructive-foreground"><PhoneOff className="h-4 w-4" /></button>
      </div>
    );
  }

  return (
    <div className="absolute inset-0 z-10 flex flex-col bg-background/95 backdrop-blur">
      <header className="flex items-center gap-2 border-b border-border/60 px-4 py-3">
        <Volume2 className="h-5 w-5 text-success" />
        <span className="font-bold">{title}</span>
        <span className="text-xs text-muted-foreground">· {statusText}</span>
        {status !== "live" && status !== "error" && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
      </header>
      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-4">
        {shownScreen && (
          <div className="relative overflow-hidden rounded-xl border border-border/60 bg-black">
            <ScreenVideo stream={screens[shownScreen]} muted />
            <span className="absolute left-2 top-2 rounded bg-destructive px-1.5 py-0.5 text-[10px] font-bold uppercase text-destructive-foreground">
              Ao vivo · {everyone.find((p) => p.id === shownScreen)?.nome ?? "?"}
            </span>
          </div>
        )}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
          {everyone.map((p) => (
            <button
              type="button"
              key={p.id}
              onClick={() => screens[p.id] && setFocus(p.id)}
              className={`relative grid aspect-video place-items-center rounded-xl border-2 bg-secondary/40 transition ${speaking[p.id] && !p.muted ? "border-success shadow-[0_0_18px_-4px] shadow-success" : "border-transparent"}`}
            >
              <Avatar url={p.avatar_url} nome={p.nome} className="h-16 w-16" />
              <span className="absolute bottom-2 left-2 flex items-center gap-1 rounded-md bg-black/60 px-2 py-0.5 text-xs font-semibold text-white">
                {p.muted && <MicOff className="h-3 w-3 text-destructive" />}
                {p.nome}{p.id === me.id ? " (você)" : ""}
              </span>
              {p.sharing && <span className="absolute right-2 top-2 rounded bg-destructive px-1.5 py-0.5 text-[9px] font-bold uppercase text-destructive-foreground">Ao vivo</span>}
            </button>
          ))}
        </div>
        {everyone.length === 1 && status === "live" && (
          <p className="text-center text-sm text-muted-foreground">
            Você está sozinho aqui. {candidates?.length ? `${candidates.length} pessoa(s) online podem entrar.` : "Chame alguém da guilda!"}
          </p>
        )}
      </div>
      <footer className="flex justify-center border-t border-border/60 p-3">{controls}</footer>
    </div>
  );
}

function ScreenVideo({ stream, muted }: { stream: MediaStream; muted?: boolean }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.srcObject = stream;
  }, [stream]);
  return <video ref={ref} autoPlay playsInline muted={muted} className="max-h-[55vh] w-full object-contain" />;
}
