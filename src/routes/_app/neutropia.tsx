import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { Hash, Volume2, Plus, Trash2, Send, Users, Settings2, PhoneOff, MicOff, Signal, Loader2 } from "lucide-react";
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

  return (
    <div className="panel flex h-[calc(100vh-11rem)] min-h-[520px] overflow-hidden rounded-2xl border border-border/70">
      {/* Server rail */}
      <div className="hidden w-[72px] flex-col items-center gap-2 border-r border-border/60 bg-background/70 py-3 sm:flex">
        <div className="grid h-12 w-12 place-items-center rounded-2xl bg-primary font-display text-lg font-bold text-primary-foreground shadow-glow">N</div>
        <div className="h-0.5 w-8 rounded bg-border" />
      </div>

      {/* Channel list */}
      <aside className="flex w-56 shrink-0 flex-col border-r border-border/60 bg-secondary/20">
        <div className="border-b border-border/60 px-4 py-3">
          <p className="font-display text-base font-bold gold-text">Neutropia</p>
          <p className="text-[11px] text-muted-foreground">Servidor da guilda Utopia</p>
        </div>
        <div className="flex-1 space-y-4 overflow-y-auto p-2">
          <Section title="Canais de texto" canAdd={meIsAdmin} onAdd={() => setCreating("text")}>
            {textChannels.map((c) => (
              <ChannelRow key={c.id} active={view === "text" && c.id === active} icon={<Hash className="h-4 w-4" />} name={c.name}
                onClick={() => { setActive(c.id); setView("text"); }} canDelete={meIsAdmin} onDelete={() => removeChannel(c)} />
            ))}
          </Section>
          <Section title="Canais de voz" canAdd={meIsAdmin} onAdd={() => setCreating("voice")}>
            {channelsLoading && <Loader2 aria-label="Carregando canais" className="h-4 w-4 animate-spin text-muted-foreground" />}
            {!channelsLoading && channelsError && <div className="space-y-2 p-2 text-xs text-muted-foreground"><p>Não foi possível carregar os canais.</p><Button variant="outline" size="sm" onClick={loadChannels}>Tentar novamente</Button></div>}
            {!channelsLoading && !channelsError && !channels.length && <p className="p-2 text-xs text-muted-foreground">Nenhum canal disponível para sua conta. Peça à administração para verificar sua aprovação na guilda.</p>}
            {channels.length > 0 && lobbyStatus !== "SUBSCRIBED" && <p role="status" className="p-2 text-xs text-warning">{lobbyStatus === "CONNECTING" ? "Conectando às chamadas…" : "Reconectando às chamadas…"}</p>}
            {voiceChannels.map((c) => {
              const people = inVoice(c.id);
              return (
                <ChannelRow key={c.id} active={view === "voice" && voice?.id === c.id}
                  icon={<Volume2 className={`h-4 w-4 ${people.length ? "text-success" : ""}`} />} name={c.name}
                  count={people.length}
                  onClick={() => openVoice(c)} canDelete={meIsAdmin} onDelete={() => removeChannel(c)}
                  extra={people.length ? (
                    <div className="ml-6 mt-0.5 space-y-0.5 border-l border-border/50 pl-2">
                      {people.map((u) => (
                        <button key={u.id} type="button" onClick={() => openVoice(c)}
                          className="flex w-full items-center gap-1.5 rounded px-1 py-0.5 text-left text-xs text-muted-foreground hover:bg-secondary/50 hover:text-foreground">
                          <Avatar url={u.avatar_url} nome={u.nome} className="h-5 w-5" />
                          <span className={`min-w-0 flex-1 truncate ${u.id === user?.id ? "font-semibold text-foreground" : ""}`}>{u.nome}</span>
                          {u.muted && <MicOff className="h-3 w-3 text-destructive" />}
                          {u.sharing && <span className="rounded bg-destructive px-1 text-[9px] font-bold uppercase text-destructive-foreground">Ao vivo</span>}
                        </button>
                      ))}
                    </div>
                  ) : null} />
              );
            })}
          </Section>
          {creating && (
            <div className="space-y-2 rounded-lg border border-border/60 bg-card p-2">
              <p className="text-[11px] font-bold uppercase text-muted-foreground">Novo canal de {creating === "text" ? "texto" : "voz"}</p>
              <input autoFocus value={newName} onChange={(e) => setNewName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && createChannel()}
                placeholder={creating === "text" ? "ex.: estratégias" : "ex.: Call PvP"} maxLength={40}
                className="w-full rounded-md border border-border bg-input px-2 py-1 text-sm" />
              <div className="flex gap-1">
                <button onClick={createChannel} className="btn btn-sm btn-primary flex-1">Criar</button>
                <button onClick={() => { setCreating(null); setNewName(""); }} className="btn btn-sm flex-1">Cancelar</button>
              </div>
            </div>
          )}
        </div>
        {voice && (
          <div className="flex items-center gap-2 border-t border-border/60 bg-success/10 px-2 py-2">
            <Signal className="h-4 w-4 text-success" />
            <button type="button" onClick={() => setView("voice")} className="min-w-0 flex-1 text-left">
              <p className="text-xs font-bold text-success">Voz conectada</p>
              <p className="truncate text-[10px] text-muted-foreground">{voice.name} / Neutropia</p>
            </button>
            <button onClick={leaveVoice} className="grid h-8 w-8 place-items-center rounded-lg text-destructive hover:bg-destructive/15" title="Desconectar" aria-label="Desconectar">
              <PhoneOff className="h-4 w-4" />
            </button>
          </div>
        )}
        {me && (
          <div className="flex items-center gap-2 border-t border-border/60 bg-background/60 px-2 py-2">
            <Avatar url={me.avatar_url} nome={me.nome} className="h-8 w-8" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-bold">{me.nome}</p>
              <p className="text-[10px] text-success">● Online</p>
            </div>
            {voice && voiceState.muted && <MicOff className="h-4 w-4 text-destructive" />}
          </div>
        )}
      </aside>

      {/* Messages / voice stage */}
      <main className="relative flex min-w-0 flex-1 flex-col">
        <header className="flex items-center gap-2 border-b border-border/60 px-4 py-3">
          <Hash className="h-5 w-5 text-muted-foreground" />
          <span className="font-bold">{current?.name ?? "—"}</span>
          {current?.topic && <span className="hidden truncate border-l border-border/60 pl-2 text-xs text-muted-foreground md:inline">{current.topic}</span>}
          <span className="flex-1" />
          <button onClick={() => setShowMembers((v) => !v)} className={`grid h-8 w-8 place-items-center rounded-lg ${showMembers ? "bg-secondary" : "hover:bg-secondary"}`} title="Membros">
            <Users className="h-4 w-4" />
          </button>
        </header>
        <div className="flex-1 overflow-y-auto px-4 py-3">
          {current && (
            <div className="mb-4 border-b border-border/40 pb-4">
              <div className="grid h-14 w-14 place-items-center rounded-full bg-secondary"><Hash className="h-7 w-7" /></div>
              <p className="mt-2 font-display text-xl font-bold">Bem-vindo a #{current.name}!</p>
              <p className="text-sm text-muted-foreground">Este é o começo do canal #{current.name}.</p>
            </div>
          )}
          {msgs.map((m, i) => {
            const p = profiles[m.user_id];
            const prev = msgs[i - 1];
            const grouped = prev && prev.user_id === m.user_id && new Date(m.created_at).getTime() - new Date(prev.created_at).getTime() < 5 * 60_000;
            const time = new Date(m.created_at).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
            return (
              <div key={m.id} className={`group relative flex gap-3 rounded-md px-2 hover:bg-secondary/30 ${grouped ? "py-0.5" : "mt-3 py-1"}`}>
                {grouped ? <span className="w-10 shrink-0" /> : <Avatar url={p?.avatar_url} nome={p?.nome} className="h-10 w-10 shrink-0" />}
                <div className="min-w-0 flex-1">
                  {!grouped && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-sm font-bold">{p?.nome ?? "Jogador"}</span>
                      <RoleBadge role={topRole(m.user_id)} />
                      <span className="text-[10px] text-muted-foreground">{time}</span>
                    </div>
                  )}
                  <p className="whitespace-pre-wrap break-words text-sm">{m.content}</p>
                </div>
                {(m.user_id === user?.id || meIsAdmin) && (
                  <button onClick={() => del(m.id)} className="absolute right-2 top-1 hidden rounded p-1 text-muted-foreground hover:bg-destructive/20 hover:text-destructive group-hover:block" title="Apagar">
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            );
          })}
          <div ref={endRef} />
        </div>
        <div className="p-3">
          <div className="flex items-center gap-2 rounded-xl bg-secondary/50 px-3 py-2">
            <input value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && send()}
              placeholder={current ? `Conversar em #${current.name}` : "Escolha um canal"} maxLength={2000} disabled={!current}
              className="flex-1 bg-transparent text-sm outline-none" />
            <button onClick={send} disabled={!text.trim()} className="grid h-8 w-8 place-items-center rounded-lg bg-primary text-primary-foreground disabled:opacity-40" aria-label="Enviar">
              <Send className="h-4 w-4" />
            </button>
          </div>
        </div>

        {voice && me && (
          <VoiceCall key={voice.id} room={`neutropia-voice-${voice.id}`} title={voice.name} me={me}
            docked={view === "voice"}
            onState={setVoiceState}
            onLeave={leaveVoice}
            candidates={members.on.filter((p) => p.id !== me.id).map((p) => ({ id: p.id, nome: p.nome, avatar_url: p.avatar_url }))}
            onInvite={() => toast.info("Mande o link desta página para chamar a pessoa.")} />
        )}
      </main>

      {/* Members */}
      {showMembers && view === "text" && (
        <aside className="hidden w-56 shrink-0 overflow-y-auto border-l border-border/60 bg-secondary/20 p-3 lg:block">
          <MemberGroup title={`Online — ${members.on.length}`} list={members.on} online topRole={topRole} />
          <MemberGroup title={`Offline — ${members.off.length}`} list={members.off} topRole={topRole} />
        </aside>
      )}
    </div>
  );
}

function Section({ title, canAdd, onAdd, children }: { title: string; canAdd: boolean; onAdd: () => void; children: React.ReactNode }) {
  return (
    <div>
      <div className="mb-1 flex items-center px-1 text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
        <span className="flex-1">{title}</span>
        {canAdd && <button onClick={onAdd} className="rounded p-0.5 hover:text-foreground" title="Criar canal"><Plus className="h-4 w-4" /></button>}
      </div>
      <div className="space-y-0.5">{children}</div>
    </div>
  );
}

function ChannelRow({ active, icon, name, onClick, canDelete, onDelete, extra, count }: {
  active: boolean; icon: React.ReactNode; name: string; onClick: () => void; canDelete: boolean; onDelete: () => void; extra?: React.ReactNode; count?: number;
}) {
  return (
    <div>
      <div className={`group flex items-center gap-1.5 rounded-md px-2 py-1.5 text-sm ${active ? "bg-secondary text-foreground" : "text-muted-foreground hover:bg-secondary/50 hover:text-foreground"}`}>
        <button onClick={onClick} className="flex min-w-0 flex-1 items-center gap-1.5 text-left">
          {icon}<span className="truncate">{name}</span>
          {!!count && <span className="ml-auto rounded-full bg-success/20 px-1.5 text-[10px] font-bold text-success">{count}</span>}
        </button>
        {canDelete && (
          <button onClick={onDelete} className="hidden rounded p-0.5 hover:text-destructive group-hover:block" title="Apagar canal">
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
    <div className="mb-4">
      <p className="mb-1 text-[11px] font-bold uppercase text-muted-foreground">{title}</p>
      {list.map((p) => (
        <div key={p.id} className={`flex items-center gap-2 rounded-md px-1.5 py-1 hover:bg-secondary/50 ${online ? "" : "opacity-50"}`}>
          <div className="relative">
            <Avatar url={p.avatar_url} nome={p.nome} className="h-8 w-8" />
            <span className={`absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-card ${online ? "bg-success" : "bg-muted-foreground"}`} />
          </div>
          <span className="min-w-0 flex-1 truncate text-sm">{p.nome}</span>
          <RoleBadge role={topRole(p.id)} />
        </div>
      ))}
    </div>
  );
}
