import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { Hash, Volume2, Plus, Trash2, Send, Users, Settings2, PhoneOff, MicOff, Signal, Loader2, Menu, Radio, Sparkles } from "lucide-react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { voiceOccupants, type VoicePresence } from "@/lib/voice-presence";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import { useRoles } from "@/hooks/use-roles";
import { Avatar } from "@/components/Avatar";
import { RoleBadge } from "@/components/RoleBadge";
import { VoiceCall } from "@/components/VoiceCall";

export const Route = createFileRoute("/_app/neutropia")({
  head: () => ({
    meta: [
      { title: "Neutropia — Canais da Guilda Utopia" },
      { name: "description", content: "Canais de texto e de voz da guilda Utopia, no estilo Discord, com call e transmissão de tela." },
      { property: "og:title", content: "Neutropia — Canais da Guilda Utopia" },
      { property: "og:description", content: "Canais de texto e de voz da guilda Utopia, no estilo Discord." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Neutropia,
});

type Channel = { id: string; name: string; kind: string; topic: string | null; position: number };
type Msg = { id: string; channel_id: string; user_id: string; content: string; created_at: string };
type Profile = { id: string; nome: string; avatar_url: string | null; last_seen_at: string | null };
type VoiceUser = { id: string; voice: string | null; nome: string; avatar_url: string | null; muted: boolean; sharing: boolean };

function Neutropia() {
  const { user } = useAuth();
  const { meIsAdmin, topRole } = useRoles();
  const [channelsLoading, setChannelsLoading] = useState(true);
  const [channelsError, setChannelsError] = useState(false);
  const [lobbyStatus, setLobbyStatus] = useState("CONNECTING");
  const [channels, setChannels] = useState<Channel[]>([]);
  const [active, setActive] = useState<string | null>(null);
  const [voice, setVoice] = useState<Channel | null>(null);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [profiles, setProfiles] = useState<Record<string, Profile>>({});
  const [text, setText] = useState("");
  const [showMembers, setShowMembers] = useState(true);
  const [creating, setCreating] = useState<null | "text" | "voice">(null);
  const [newName, setNewName] = useState("");
  const endRef = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<"text" | "voice">("text");
  const [drawer, setDrawer] = useState(false);
  const [voiceState, setVoiceState] = useState({ muted: false, sharing: false });
  const [lobby, setLobby] = useState<VoiceUser[]>([]);
  const lobbyRef = useRef<RealtimeChannel | null>(null);
  const lobbyReady = useRef(false);

  const loadChannels = async () => {
    setChannelsLoading(true);
    const { data, error } = await supabase.from("neutropia_channels").select("id,name,kind,topic,position").order("position").abortSignal(AbortSignal.timeout(12000));
    setChannelsLoading(false);
    setChannelsError(!!error);
    if (error) return;
    const list = (data as Channel[]) ?? [];
    setChannels(list);
    setActive((a) => (a && list.some((c) => c.id === a) ? a : list.find((c) => c.kind === "text")?.id ?? null));
  };

  useEffect(() => {
    if (!user) return;
    loadChannels();
    supabase.from("profiles").select("id,nome,avatar_url,last_seen_at").then(({ data }) => {
      setProfiles(Object.fromEntries(((data as Profile[]) ?? []).map((p) => [p.id, p])));
    });
    const ch = supabase
      .channel(`neutropia-channels-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "neutropia_channels" }, () => loadChannels())
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [user?.id]);

  useEffect(() => {
    if (!active) return;
    let alive = true;
    supabase.from("neutropia_messages").select("*").eq("channel_id", active).order("created_at", { ascending: false }).limit(100)
      .then(({ data }) => { if (alive) setMsgs(((data as Msg[]) ?? []).reverse()); });
    const ch = supabase
      .channel(`neutropia-msgs-${active}-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "neutropia_messages", filter: `channel_id=eq.${active}` },
        ({ new: m }) => setMsgs((l) => (l.some((x) => x.id === (m as Msg).id) ? l : [...l, m as Msg])))
      .on("postgres_changes", { event: "DELETE", schema: "public", table: "neutropia_messages" },
        ({ old }) => setMsgs((l) => l.filter((x) => x.id !== (old as Msg).id)))
      .subscribe();
    return () => { alive = false; supabase.removeChannel(ch); };
  }, [active]);

  useEffect(() => { endRef.current?.scrollIntoView({ block: "end" }); }, [msgs.length, active]);

  const current = channels.find((c) => c.id === active);
  const textChannels = channels.filter((c) => c.kind === "text");
  const voiceChannels = channels.filter((c) => c.kind === "voice");
  const now = Date.now();
  const members = useMemo(() => {
    const list = Object.values(profiles);
    const isOn = (p: Profile) => !!p.last_seen_at && now - new Date(p.last_seen_at).getTime() < 5 * 60_000;
    return { on: list.filter(isOn), off: list.filter((p) => !isOn(p)) };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profiles]);

  async function send() {
    const content = text.trim();
    if (!content || !user || !active) return;
    setText("");
    const { error } = await supabase.from("neutropia_messages").insert({ channel_id: active, user_id: user.id, content });
    if (error) { toast.error("Não consegui enviar."); setText(content); }
  }
  async function del(id: string) {
    setMsgs((l) => l.filter((m) => m.id !== id));
    await supabase.from("neutropia_messages").delete().eq("id", id);
  }
  async function createChannel() {
    const name = newName.trim();
    if (!name || !creating) return;
    const clean = creating === "text" ? name.toLowerCase().replace(/\s+/g, "-") : name;
    const { error } = await supabase.from("neutropia_channels").insert({ name: clean, kind: creating, position: channels.length + (creating === "voice" ? 100 : 0) });
    if (error) return toast.error("Não consegui criar o canal.");
    setNewName(""); setCreating(null); toast.success("Canal criado!");
  }
  async function removeChannel(c: Channel) {
    if (!confirm(`Apagar o canal ${c.name}? As mensagens dele também somem.`)) return;
    const { error } = await supabase.from("neutropia_channels").delete().eq("id", c.id);
    if (error) toast.error("Não consegui apagar.");
  }

  const me = user ? { id: user.id, nome: profiles[user.id]?.nome ?? "Jogador", avatar_url: profiles[user.id]?.avatar_url ?? null } : null;

  // Shared "who is in which voice channel" presence, visible to everyone on
  // this page (Discord shows connected users under each voice channel).
  useEffect(() => {
    if (!user) return;
    const ch = supabase.channel("neutropia-voice-lobby", { config: { presence: { key: user.id } } });
    lobbyRef.current = ch;
    ch.on("presence", { event: "sync" }, () => {
      setLobby(voiceOccupants(ch.presenceState<VoicePresence>()));
    });
    ch.subscribe((s) => {
      setLobbyStatus(s);
      lobbyReady.current = s === "SUBSCRIBED";
      if (s === "SUBSCRIBED") { lobbyReady.current = true; publishLobby(); }
    });
    const resume = () => { if (document.visibilityState === "visible") publishLobby(); };
    window.addEventListener("online", resume);
    document.addEventListener("visibilitychange", resume);
    return () => { window.removeEventListener("online", resume); document.removeEventListener("visibilitychange", resume); lobbyReady.current = false; lobbyRef.current = null; supabase.removeChannel(ch); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);
  const lobbyPayload = useRef<Omit<VoiceUser, "id">>({ voice: null, nome: "", avatar_url: null, muted: false, sharing: false });
  function publishLobby() {
    if (lobbyReady.current) lobbyRef.current?.track(lobbyPayload.current);
  }
  useEffect(() => {
    if (!me) return;
    lobbyPayload.current = { voice: voice?.id ?? null, nome: me.nome, avatar_url: me.avatar_url, ...voiceState };
    publishLobby();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [voice?.id, me?.nome, me?.avatar_url, voiceState.muted, voiceState.sharing]);

  const inVoice = (cid: string) => lobby.filter((u) => u.voice === cid);
  function openVoice(c: Channel) {
    if (voice?.id !== c.id) { setVoiceState({ muted: false, sharing: false }); setVoice(c); }
    setView("voice");
  }
  function leaveVoice() { setVoice(null); setView("text"); setVoiceState({ muted: false, sharing: false }); }

  const roleColor = (uid: string) => ROLE_COLOR[topRole(uid) ?? ""] ?? "";
  const pick = (fn: () => void) => () => { fn(); setDrawer(false); };

  const sidebar = (
    <aside className="flex h-full w-64 shrink-0 flex-col bg-gradient-to-b from-secondary/40 to-background/40">
      {/* cabeçalho do servidor */}
      <div className="relative overflow-hidden border-b border-white/5 px-4 pb-3 pt-4">
        <div className="pointer-events-none absolute -right-8 -top-10 h-28 w-28 rounded-full bg-primary/25 blur-2xl" />
        <p className="relative flex items-center gap-1.5 font-display text-lg font-bold tracking-wide">
          <Sparkles className="h-4 w-4 text-primary" /> Neutropia
        </p>
        <p className="relative mt-0.5 text-[11px] text-muted-foreground">Servidor da guilda Utopia</p>
        <div className="relative mt-2.5 flex gap-1.5 text-[10px] font-semibold">
          <span className="inline-flex items-center gap-1 rounded-full bg-success/15 px-2 py-0.5 text-success"><span className="h-1.5 w-1.5 rounded-full bg-success" />{members.on.length} online</span>
          <span className="inline-flex items-center gap-1 rounded-full bg-white/5 px-2 py-0.5 text-muted-foreground">{members.on.length + members.off.length} membros</span>
        </div>
      </div>

      <div className="flex-1 space-y-5 overflow-y-auto px-2.5 py-3">
        <Section title="Canais de texto" canAdd={meIsAdmin} onAdd={() => setCreating("text")}>
          {textChannels.map((c) => (
            <ChannelRow key={c.id} active={view === "text" && c.id === active} icon={<Hash className="h-4 w-4" />} name={c.name}
              onClick={pick(() => { setActive(c.id); setView("text"); })} canDelete={meIsAdmin} onDelete={() => removeChannel(c)} />
          ))}
        </Section>
        <Section title="Canais de voz" canAdd={meIsAdmin} onAdd={() => setCreating("voice")}>
          {channelsLoading && <Loader2 aria-label="Carregando canais" className="m-2 h-4 w-4 animate-spin text-muted-foreground" />}
          {!channelsLoading && channelsError && <div className="space-y-2 p-2 text-xs text-muted-foreground"><p>Não foi possível carregar os canais.</p><Button variant="outline" size="sm" onClick={loadChannels}>Tentar novamente</Button></div>}
          {!channelsLoading && !channelsError && !channels.length && <p className="p-2 text-xs text-muted-foreground">Nenhum canal ainda.</p>}
          {channels.length > 0 && lobbyStatus !== "SUBSCRIBED" && <p role="status" className="px-2 py-1 text-[11px] text-warning">{lobbyStatus === "CONNECTING" ? "Conectando às chamadas…" : "Reconectando às chamadas…"}</p>}
          {voiceChannels.map((c) => {
            const people = inVoice(c.id);
            return (
              <ChannelRow key={c.id} active={view === "voice" && voice?.id === c.id} live={people.length > 0}
                icon={<Volume2 className="h-4 w-4" />} name={c.name} count={people.length}
                onClick={pick(() => openVoice(c))} canDelete={meIsAdmin} onDelete={() => removeChannel(c)}
                extra={people.length ? (
                  <div className="ml-4 mt-1 space-y-0.5 border-l border-success/30 pl-2.5">
                    {people.map((u) => (
                      <button key={u.id} type="button" onClick={pick(() => openVoice(c))}
                        className="flex w-full items-center gap-2 rounded-md px-1.5 py-1 text-left text-xs text-muted-foreground transition hover:bg-white/5 hover:text-foreground">
                        <Avatar url={u.avatar_url} nome={u.nome} className="h-5 w-5 ring-1 ring-success/50" />
                        <span className={`min-w-0 flex-1 truncate ${u.id === user?.id ? "font-semibold text-foreground" : ""}`}>{u.nome}</span>
                        {u.muted && <MicOff className="h-3 w-3 text-destructive" />}
                        {u.sharing && <span className="rounded bg-destructive px-1 text-[8px] font-bold uppercase text-destructive-foreground">Ao vivo</span>}
                      </button>
                    ))}
                  </div>
                ) : null} />
            );
          })}
        </Section>
        {creating && (
          <div className="space-y-2 rounded-xl border border-primary/30 bg-card/80 p-2.5 shadow-lg">
            <p className="text-[10px] font-bold uppercase tracking-widest text-primary">Novo canal de {creating === "text" ? "texto" : "voz"}</p>
            <div className="flex items-center gap-1.5 rounded-lg border border-border bg-background/60 px-2 focus-within:border-primary/60">
              {creating === "text" ? <Hash className="h-3.5 w-3.5 text-muted-foreground" /> : <Volume2 className="h-3.5 w-3.5 text-muted-foreground" />}
              <input autoFocus value={newName} onChange={(e) => setNewName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && createChannel()}
                placeholder={creating === "text" ? "estratégias" : "Call PvP"} maxLength={40}
                className="w-full bg-transparent py-1.5 text-sm outline-none" />
            </div>
            <div className="flex gap-1.5">
              <button onClick={createChannel} className="flex-1 rounded-lg bg-primary py-1.5 text-xs font-bold text-primary-foreground hover:brightness-110">Criar</button>
              <button onClick={() => { setCreating(null); setNewName(""); }} className="flex-1 rounded-lg bg-white/5 py-1.5 text-xs font-semibold hover:bg-white/10">Cancelar</button>
            </div>
          </div>
        )}
      </div>

      {voice && (
        <div className="mx-2 mb-2 flex items-center gap-2 rounded-xl border border-success/30 bg-success/10 px-2.5 py-2">
          <Signal className="h-4 w-4 animate-pulse text-success" />
          <button type="button" onClick={pick(() => setView("voice"))} className="min-w-0 flex-1 text-left">
            <p className="text-xs font-bold text-success">Voz conectada</p>
            <p className="truncate text-[10px] text-muted-foreground">{voice.name}</p>
          </button>
          <button onClick={leaveVoice} className="grid h-8 w-8 place-items-center rounded-lg text-destructive transition hover:bg-destructive/15" title="Desconectar" aria-label="Desconectar">
            <PhoneOff className="h-4 w-4" />
          </button>
        </div>
      )}
      {me && (
        <div className="flex items-center gap-2.5 border-t border-white/5 bg-black/20 px-3 py-2.5">
          <div className="relative">
            <Avatar url={me.avatar_url} nome={me.nome} className="h-9 w-9" />
            <span className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-background bg-success" />
          </div>
          <div className="min-w-0 flex-1">
            <p className={`truncate text-xs font-bold ${roleColor(me.id)}`}>{me.nome}</p>
            <p className="text-[10px] text-muted-foreground">{voice ? (voiceState.muted ? "Na call · mudo" : "Na call") : "Online"}</p>
          </div>
          {voice && voiceState.muted && <MicOff className="h-4 w-4 text-destructive" />}
        </div>
      )}
    </aside>
  );

  return (
    <div className="relative flex h-[calc(100vh-11rem)] min-h-[540px] overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-card/95 via-card/85 to-background/90 shadow-2xl backdrop-blur-xl">
      {/* trilho do servidor */}
      <div className="hidden w-[68px] shrink-0 flex-col items-center gap-3 border-r border-white/5 bg-black/25 py-3 md:flex">
        <div className="relative">
          <span className="absolute -left-3 top-1/2 h-8 w-1 -translate-y-1/2 rounded-r-full bg-foreground" />
          <div className="grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-primary to-primary/50 font-display text-lg font-bold text-primary-foreground shadow-glow">N</div>
        </div>
        <div className="h-px w-8 bg-white/10" />
        <div title={`${members.on.length} online`} className="grid h-12 w-12 place-items-center rounded-full bg-white/5 text-[11px] font-bold text-success">{members.on.length}</div>
      </div>

      {/* canais (desktop) */}
      <div className="hidden border-r border-white/5 md:block">{sidebar}</div>

      {/* canais (celular, gaveta) */}
      {drawer && (
        <div className="absolute inset-0 z-30 flex md:hidden">
          <div className="h-full shadow-2xl">{sidebar}</div>
          <button type="button" aria-label="Fechar" onClick={() => setDrawer(false)} className="flex-1 bg-black/50 backdrop-blur-sm" />
        </div>
      )}

      {/* mensagens / palco de voz */}
      <main className="relative flex min-w-0 flex-1 flex-col">
        <header className="flex items-center gap-2.5 border-b border-white/5 bg-black/10 px-4 py-3 backdrop-blur">
          <button type="button" onClick={() => setDrawer(true)} className="grid h-8 w-8 place-items-center rounded-lg hover:bg-white/5 md:hidden" aria-label="Canais"><Menu className="h-5 w-5" /></button>
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-primary/15 text-primary"><Hash className="h-4 w-4" /></span>
          <div className="min-w-0">
            <p className="truncate font-bold leading-tight">{current?.name ?? "—"}</p>
            {current?.topic && <p className="truncate text-[11px] text-muted-foreground">{current.topic}</p>}
          </div>
          <span className="flex-1" />
          {voice && view === "text" && (
            <button type="button" onClick={() => setView("voice")} className="hidden items-center gap-1.5 rounded-full bg-success/15 px-3 py-1 text-xs font-semibold text-success hover:bg-success/25 sm:inline-flex">
              <Radio className="h-3.5 w-3.5" /> Voltar à call
            </button>
          )}
          <button onClick={() => setShowMembers((v) => !v)} className={`grid h-9 w-9 place-items-center rounded-xl transition ${showMembers ? "bg-primary/15 text-primary" : "text-muted-foreground hover:bg-white/5"}`} title="Membros">
            <Users className="h-4 w-4" />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto px-3 py-4 sm:px-5">
          {current && (
            <div className="mb-6 rounded-2xl border border-white/5 bg-gradient-to-br from-primary/10 to-transparent p-5">
              <div className="grid h-14 w-14 place-items-center rounded-2xl bg-primary/20 text-primary"><Hash className="h-7 w-7" /></div>
              <p className="mt-3 font-display text-2xl font-bold">Bem-vindo a #{current.name}!</p>
              <p className="mt-1 text-sm text-muted-foreground">{current.topic ?? `Este é o começo do canal #${current.name}.`}</p>
            </div>
          )}
          {msgs.length === 0 && current && <p className="py-6 text-center text-sm text-muted-foreground">Nenhuma mensagem ainda. Diga oi! 👋</p>}
          {msgs.map((m, i) => {
            const p = profiles[m.user_id];
            const prev = msgs[i - 1];
            const at = new Date(m.created_at);
            const newDay = !prev || new Date(prev.created_at).toDateString() !== at.toDateString();
            const grouped = !newDay && prev && prev.user_id === m.user_id && at.getTime() - new Date(prev.created_at).getTime() < 5 * 60_000;
            const time = at.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
            const mine = m.user_id === user?.id;
            return (
              <div key={m.id}>
                {newDay && (
                  <div className="my-4 flex items-center gap-3 text-[11px] font-semibold text-muted-foreground">
                    <span className="h-px flex-1 bg-white/10" />{dayLabel(at)}<span className="h-px flex-1 bg-white/10" />
                  </div>
                )}
                <div className={`group relative flex gap-3 rounded-xl px-2 transition hover:bg-white/[0.04] ${grouped ? "py-0.5" : "mt-2 py-1.5"}`}>
                  {grouped ? (
                    <span className="w-10 shrink-0 pt-0.5 text-right text-[10px] text-transparent group-hover:text-muted-foreground">{time}</span>
                  ) : (
                    <Avatar url={p?.avatar_url} nome={p?.nome} className="h-10 w-10 shrink-0" />
                  )}
                  <div className="min-w-0 flex-1">
                    {!grouped && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className={`text-sm font-bold ${roleColor(m.user_id) || "text-foreground"}`}>{p?.nome ?? "Jogador"}</span>
                        <RoleBadge role={topRole(m.user_id)} compact />
                        <span className="text-[10px] text-muted-foreground">{time}</span>
                      </div>
                    )}
                    <p className="whitespace-pre-wrap break-words text-[14px] leading-relaxed text-foreground/90">{m.content}</p>
                  </div>
                  {(mine || meIsAdmin) && (
                    <div className="absolute -top-3 right-3 hidden rounded-lg border border-white/10 bg-card shadow-lg group-hover:flex">
                      <button onClick={() => del(m.id)} className="rounded-lg p-1.5 text-muted-foreground hover:bg-destructive/20 hover:text-destructive" title="Apagar mensagem">
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
          <div ref={endRef} />
        </div>

        <div className="px-3 pb-3 sm:px-5 sm:pb-4">
          <div className="flex items-end gap-2 rounded-2xl border border-white/10 bg-black/25 px-3 py-2 transition focus-within:border-primary/50 focus-within:shadow-glow">
            <textarea value={text} rows={1}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }}
              placeholder={current ? `Conversar em #${current.name}` : "Escolha um canal"} maxLength={2000} disabled={!current}
              className="max-h-32 min-h-[24px] flex-1 resize-none bg-transparent py-1 text-sm outline-none [field-sizing:content]" />
            {text.length > 1800 && <span className="pb-1.5 text-[10px] text-warning">{2000 - text.length}</span>}
            <button onClick={send} disabled={!text.trim()} className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground transition hover:brightness-110 disabled:opacity-30" aria-label="Enviar">
              <Send className="h-4 w-4" />
            </button>
          </div>
          <p className="mt-1 hidden px-2 text-[10px] text-muted-foreground sm:block">Enter envia · Shift+Enter pula linha</p>
        </div>

        {voice && me && (
          <VoiceCall key={voice.id} room={`neutropia-voice-${voice.id}`} title={voice.name} me={me}
            docked={view === "voice"}
            onState={setVoiceState}
            onLeave={leaveVoice}
            candidates={members.on.filter((p) => p.id !== me.id).map((p) => ({ id: p.id, nome: p.nome, avatar_url: p.avatar_url }))}
            onInvite={() => { void navigator.clipboard?.writeText(window.location.href); toast.success("Link da Neutropia copiado. Mande para quem você quer chamar."); }} />
        )}
      </main>

      {/* membros */}
      {showMembers && view === "text" && (
        <aside className="hidden w-60 shrink-0 overflow-y-auto border-l border-white/5 bg-black/15 p-3 lg:block">
          <MemberGroup title={`Online — ${members.on.length}`} list={members.on} online topRole={topRole} />
          <MemberGroup title={`Offline — ${members.off.length}`} list={members.off} topRole={topRole} />
        </aside>
      )}
    </div>
  );
}

const ROLE_COLOR: Record<string, string> = {
  owner: "text-amber-300",
  admin: "text-rose-400",
  gm: "text-violet-300",
  mod: "text-sky-300",
  vip: "text-pink-300",
};

function dayLabel(d: Date) {
  const today = new Date();
  const y = new Date(); y.setDate(today.getDate() - 1);
  if (d.toDateString() === today.toDateString()) return "Hoje";
  if (d.toDateString() === y.toDateString()) return "Ontem";
  return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "long", year: d.getFullYear() === today.getFullYear() ? undefined : "numeric" });
}

function Section({ title, canAdd, onAdd, children }: { title: string; canAdd: boolean; onAdd: () => void; children: React.ReactNode }) {
  return (
    <div>
      <div className="mb-1.5 flex items-center px-2 text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
        <span className="flex-1">{title}</span>
        {canAdd && <button onClick={onAdd} className="grid h-5 w-5 place-items-center rounded-md transition hover:bg-white/10 hover:text-foreground" title="Criar canal"><Plus className="h-3.5 w-3.5" /></button>}
      </div>
      <div className="space-y-0.5">{children}</div>
    </div>
  );
}

function ChannelRow({ active, icon, name, onClick, canDelete, onDelete, extra, count, live }: {
  active: boolean; icon: React.ReactNode; name: string; onClick: () => void; canDelete: boolean; onDelete: () => void; extra?: React.ReactNode; count?: number; live?: boolean;
}) {
  return (
    <div>
      <div className={`group relative flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-sm transition ${active ? "bg-primary/15 text-foreground" : "text-muted-foreground hover:bg-white/5 hover:text-foreground"}`}>
        {active && <span className="absolute -left-2.5 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-full bg-primary" />}
        <button onClick={onClick} className="flex min-w-0 flex-1 items-center gap-2 text-left">
          <span className={live ? "text-success" : active ? "text-primary" : ""}>{icon}</span>
          <span className={`truncate ${active ? "font-semibold" : ""}`}>{name}</span>
          {!!count && <span className="ml-auto rounded-full bg-success/20 px-1.5 text-[10px] font-bold text-success">{count}</span>}
        </button>
        {canDelete && (
          <button onClick={onDelete} className="hidden rounded p-0.5 text-muted-foreground hover:text-destructive group-hover:block" title="Apagar canal">
            <Settings2 className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
      {extra}
    </div>
  );
}

function MemberGroup({ title, list, online, topRole }: { title: string; list: Profile[]; online?: boolean; topRole: ReturnType<typeof useRoles>["topRole"] }) {
  if (!list.length) return null;
  return (
    <div className="mb-5">
      <p className="mb-1.5 px-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">{title}</p>
      {list.map((p) => {
        const role = topRole(p.id);
        return (
          <div key={p.id} className={`flex items-center gap-2.5 rounded-lg px-1.5 py-1.5 transition hover:bg-white/5 ${online ? "" : "opacity-45 hover:opacity-80"}`}>
            <div className="relative">
              <Avatar url={p.avatar_url} nome={p.nome} className="h-8 w-8" />
              <span className={`absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-card ${online ? "bg-success" : "bg-muted-foreground/60"}`} />
            </div>
            <span className={`min-w-0 flex-1 truncate text-sm font-medium ${ROLE_COLOR[role ?? ""] ?? ""}`}>{p.nome}</span>
            <RoleBadge role={role} compact />
          </div>
        );
      })}
    </div>
  );
}
