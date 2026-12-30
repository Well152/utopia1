import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { Hash, Volume2, Plus, Trash2, Send, Users, Settings2, PhoneOff, MicOff, Mic, Headphones, HeadphoneOff, MonitorUp, MonitorX, ChevronDown, LogIn, Signal, Loader2, Menu, Radio, Sparkles, Search, Smile, AtSign, Copy, X, Pencil, ChevronUp, Bell } from "lucide-react";
import { renderMessage, mentionsMe, EMOJIS } from "@/lib/neutropia-format";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { janelaOnline, useConsumo } from "@/hooks/use-consumo";
import { carregarPerfis } from "@/lib/perfis";
import { voiceOccupants, presenceKey, TAB_ID, type VoicePresence } from "@/lib/voice-presence";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import { useRoles } from "@/hooks/use-roles";
import { Avatar } from "@/components/Avatar";
import { RoleBadge } from "@/components/RoleBadge";
import { VoiceCall, type VoiceCallHandle, type VoiceState } from "@/components/VoiceCall";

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
type Profile = { id: string; nome: string; avatar_url: string | null; last_seen_at: string | null; classe?: string | null };
const PAGE = 50;
const READ_KEY = "neutropia-lastread";
function readMarks(): Record<string, string> { try { return JSON.parse(localStorage.getItem(READ_KEY) ?? "{}"); } catch { return {}; } }
type VoiceUser = { id: string; voice: string | null; nome: string; avatar_url: string | null; muted: boolean; sharing: boolean; deafened?: boolean };

function Neutropia() {
  const { user } = useAuth();
  const { meIsAdmin, topRole } = useRoles();
  const consumo = useConsumo();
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
  const IDLE: VoiceState = { muted: false, deafened: false, sharing: false, status: "mic", count: 1, live: [] };
  const [voiceState, setVoiceState] = useState<VoiceState>(IDLE);
  const callRef = useRef<VoiceCallHandle>(null);
  const [closed, setClosed] = useState<Record<string, boolean>>({});
  const [lobby, setLobby] = useState<VoiceUser[]>([]);
  const lobbyRef = useRef<RealtimeChannel | null>(null);
  const lobbyReady = useRef(false);
  const [unread, setUnread] = useState<Record<string, number>>({});
  const [mentioned, setMentioned] = useState<Record<string, boolean>>({});
  const [typing, setTyping] = useState<Record<string, { channel: string; nome: string; at: number }>>({});
  const [search, setSearch] = useState<string | null>(null);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [card, setCard] = useState<Profile | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [editTopic, setEditTopic] = useState<string | null>(null);
  const activeRef = useRef<string | null>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const lastTyping = useRef(0);
  const stickBottom = useRef(true);
  const scrollRef = useRef<HTMLDivElement>(null);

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
    carregarPerfis().then((lista) => {
      setProfiles(Object.fromEntries(lista.map((p) => [p.id, p])));
    });
    const ch = supabase
      .channel(`neutropia-channels-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "neutropia_channels" }, () => loadChannels())
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [user?.id]);

  // mensagens do canal aberto (50 por vez; "carregar anteriores" busca mais)
  useEffect(() => {
    activeRef.current = active;
    if (!active) return;
    let alive = true;
    setMsgs([]);
    setSearch(null);
    stickBottom.current = true;
    supabase.from("neutropia_messages").select("*").eq("channel_id", active).order("created_at", { ascending: false }).limit(PAGE)
      .then(({ data }) => {
        if (!alive) return;
        const list = ((data as Msg[]) ?? []).reverse();
        setMsgs(list);
        setHasMore(list.length === PAGE);
      });
    markRead(active);
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);

  function markRead(cid: string) {
    const marks = readMarks();
    marks[cid] = new Date().toISOString();
    try { localStorage.setItem(READ_KEY, JSON.stringify(marks)); } catch { /* */ }
    setUnread((u) => ({ ...u, [cid]: 0 }));
    setMentioned((m) => ({ ...m, [cid]: false }));
  }

  async function loadOlder() {
    if (!active || !msgs.length || loadingOlder) return;
    setLoadingOlder(true);
    stickBottom.current = false;
    const el = scrollRef.current;
    const before = el ? el.scrollHeight - el.scrollTop : 0;
    const { data } = await supabase.from("neutropia_messages").select("*").eq("channel_id", active)
      .lt("created_at", msgs[0].created_at).order("created_at", { ascending: false }).limit(PAGE);
    const older = ((data as Msg[]) ?? []).reverse();
    setMsgs((l) => [...older, ...l]);
    setHasMore(older.length === PAGE);
    setLoadingOlder(false);
    requestAnimationFrame(() => { if (el) el.scrollTop = el.scrollHeight - before; });
  }

  // não lidas por canal (desde a última vez que a pessoa abriu cada um)
  useEffect(() => {
    if (!user || !channels.length) return;
    const marks = readMarks();
    const text = channels.filter((c) => c.kind === "text" && c.id !== activeRef.current);
    void Promise.all(text.map(async (c) => {
      const since = marks[c.id] ?? new Date(Date.now() - 3 * 86_400_000).toISOString();
      const { count } = await supabase.from("neutropia_messages").select("id", { count: "exact", head: true })
        .eq("channel_id", c.id).gt("created_at", since).neq("user_id", user.id);
      return [c.id, count ?? 0] as const;
    })).then((rows) => setUnread((u) => ({ ...u, ...Object.fromEntries(rows) })));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, channels.length]);

  // tempo real de todas as mensagens (o canal aberto recebe; os outros ganham contador)
  useEffect(() => {
    if (!user) return;
    const ch = supabase
      .channel(`neutropia-msgs-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "neutropia_messages" }, ({ new: row }) => {
        const m = row as Msg;
        setTyping((t) => { const n = { ...t }; delete n[m.user_id]; return n; });
        if (m.channel_id === activeRef.current) {
          setMsgs((l) => (l.some((x) => x.id === m.id) ? l : [...l, m]));
          markRead(m.channel_id);
        } else if (m.user_id !== user.id) {
          setUnread((u) => ({ ...u, [m.channel_id]: (u[m.channel_id] ?? 0) + 1 }));
        }
        const myName = profilesRef.current[user.id]?.nome;
        if (m.user_id !== user.id && mentionsMe(m.content, myName) && (m.channel_id !== activeRef.current || document.hidden)) {
          setMentioned((x) => ({ ...x, [m.channel_id]: true }));
          const who = profilesRef.current[m.user_id]?.nome ?? "Alguém";
          toast(`${who} mencionou você`, { description: m.content.slice(0, 120), icon: "🔔" });
        }
      })
      .on("postgres_changes", { event: "DELETE", schema: "public", table: "neutropia_messages" },
        ({ old }) => setMsgs((l) => l.filter((x) => x.id !== (old as Msg).id)))
      .subscribe();
    return () => { supabase.removeChannel(ch); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  // rola para o fim quando chega mensagem (se a pessoa já estava no fim)
  useEffect(() => { if (stickBottom.current) endRef.current?.scrollIntoView({ block: "end" }); }, [msgs.length, active]);

  // contador de menções/não lidas no título da aba
  useEffect(() => {
    const total = Object.values(unread).reduce((a, b) => a + b, 0);
    const base = "Neutropia — Canais da Guilda Utopia";
    document.title = total ? `(${total}) ${base}` : base;
  }, [unread]);

  // "fulano está digitando…" some sozinho depois de 4s
  useEffect(() => {
    const t = window.setInterval(() => setTyping((x) => {
      const now = Date.now();
      const keep = Object.entries(x).filter(([, v]) => now - v.at < 4000);
      return keep.length === Object.keys(x).length ? x : Object.fromEntries(keep);
    }), 1500);
    return () => window.clearInterval(t);
  }, []);

  const current = channels.find((c) => c.id === active);
  const textChannels = channels.filter((c) => c.kind === "text");
  const voiceChannels = channels.filter((c) => c.kind === "voice");
  const now = Date.now();
  const profilesRef = useRef(profiles);
  profilesRef.current = profiles;
  const here = useMemo(() => new Set(lobby.map((u) => u.id)), [lobby]);
  const members = useMemo(() => {
    const list = Object.values(profiles).sort((a, b) => a.nome.localeCompare(b.nome));
    const janela = janelaOnline(consumo);
    const isOn = (p: Profile) => here.has(p.id) || (!!p.last_seen_at && now - new Date(p.last_seen_at).getTime() < janela);
    return { on: list.filter(isOn), off: list.filter((p) => !isOn(p)) };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profiles, here, consumo]);
  const names = useMemo(() => Object.values(profiles).map((p) => p.nome).filter(Boolean), [profiles]);
  const typingHere = Object.entries(typing).filter(([uid, v]) => v.channel === active && uid !== user?.id).map(([, v]) => v.nome);
  // autocompletar @menção
  const mentionQuery = /(?:^|\s)@([^\s@]{0,20})$/.exec(text)?.[1] ?? null;
  const mentionList = mentionQuery === null ? [] : [
    ...(("todos".startsWith(mentionQuery.toLowerCase())) ? [{ id: "@todos", nome: "todos", avatar_url: null, last_seen_at: null } as Profile] : []),
    ...Object.values(profiles).filter((p) => p.nome?.toLowerCase().includes(mentionQuery.toLowerCase())),
  ].slice(0, 6);
  const shown = search ? msgs.filter((m) => m.content.toLowerCase().includes(search.toLowerCase()) || (profiles[m.user_id]?.nome ?? "").toLowerCase().includes(search.toLowerCase())) : msgs;

  function onType(v: string) {
    setText(v);
    if (!user || !active || !lobbyReady.current) return;
    if (Date.now() - lastTyping.current < 2500) return;
    lastTyping.current = Date.now();
    void lobbyRef.current?.send({ type: "broadcast", event: "typing", payload: { uid: user.id, channel: active, nome: me?.nome ?? "Jogador" } });
  }
  function insertMention(nome: string) {
    setText((t) => t.replace(/@([^\s@]{0,20})$/, `@${nome} `));
    inputRef.current?.focus();
  }
  function addEmoji(e: string) {
    setText((t) => t + e);
    setEmojiOpen(false);
    inputRef.current?.focus();
  }
  async function saveTopic() {
    if (!current || editTopic === null) return;
    const topic = editTopic.trim().slice(0, 120) || null;
    setEditTopic(null);
    const { error } = await supabase.from("neutropia_channels").update({ topic }).eq("id", current.id);
    if (error) toast.error("Não consegui salvar o tópico.");
  }

  async function send() {
    const content = text.trim();
    if (!content || !user || !active) return;
    stickBottom.current = true;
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
    const ch = supabase.channel("neutropia-voice-lobby", { config: { presence: { key: presenceKey(user.id) } } });
    lobbyRef.current = ch;
    ch.on("presence", { event: "sync" }, () => {
      setLobby(voiceOccupants(ch.presenceState<VoicePresence>()));
    });
    // entrou na call por outra aba/aparelho: esta aba sai (como no Discord)
    ch.on("broadcast", { event: "voice-claim" }, ({ payload }) => {
      const p = payload as { uid: string; tab: string };
      if (p?.uid === user.id && p.tab !== TAB_ID && voiceRef.current) {
        setVoice(null); setView("text"); setVoiceState(IDLE);
        toast("Você entrou na call por outra aba ou aparelho, então esta foi desconectada.", { icon: "🔁" });
      }
    });
    ch.on("broadcast", { event: "typing" }, ({ payload }) => {
      const p = payload as { uid: string; channel: string; nome: string };
      if (p?.uid && p.uid !== user.id) setTyping((t) => ({ ...t, [p.uid]: { channel: p.channel, nome: p.nome, at: Date.now() } }));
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
  const lobbyPayload = useRef<Omit<VoiceUser, "id">>({ voice: null, nome: "", avatar_url: null, muted: false, sharing: false, deafened: false });
  function publishLobby() {
    if (lobbyReady.current) lobbyRef.current?.track(lobbyPayload.current);
  }
  useEffect(() => {
    if (!me) return;
    lobbyPayload.current = { voice: voice?.id ?? null, nome: me.nome, avatar_url: me.avatar_url, muted: voiceState.muted, sharing: voiceState.sharing, deafened: voiceState.deafened, at: Date.now() } as Omit<VoiceUser, "id">;
    publishLobby();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [voice?.id, me?.nome, me?.avatar_url, voiceState.muted, voiceState.sharing, voiceState.deafened]);

  const inVoice = (cid: string) => lobby.filter((u) => u.voice === cid);
  const voiceRef = useRef<Channel | null>(null);
  voiceRef.current = voice;
  function openVoice(c: Channel) {
    if (voice?.id !== c.id) {
      if (voice) toast(`Você mudou para ${c.name}`, { icon: "🔊" });
      setVoiceState(IDLE);
      setVoice(c);
      if (user) void lobbyRef.current?.send({ type: "broadcast", event: "voice-claim", payload: { uid: user.id, tab: TAB_ID } });
    }
    setView("voice");
  }
  function leaveVoice() {
    if (voice) toast(`Você saiu de ${voice.name}`, { icon: "👋" });
    setVoice(null); setView("text"); setVoiceState(IDLE);
    // avisa a lista na hora, sem esperar o próximo ciclo
    lobbyPayload.current = { ...lobbyPayload.current, voice: null, muted: false, sharing: false, deafened: false, at: Date.now() } as Omit<VoiceUser, "id">;
    publishLobby();
  }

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
        <Section title="Canais de texto" canAdd={meIsAdmin} onAdd={() => setCreating("text")} closed={!!closed.text} onToggle={() => setClosed((x) => ({ ...x, text: !x.text }))}>
          {textChannels.map((c) => (
            <ChannelRow key={c.id} active={view === "text" && c.id === active} icon={<Hash className="h-4 w-4" />} name={c.name}
              unread={c.id === active ? 0 : unread[c.id] ?? 0} mention={!!mentioned[c.id]}
              onClick={pick(() => { setActive(c.id); setView("text"); })} canDelete={meIsAdmin} onDelete={() => removeChannel(c)} />
          ))}
        </Section>
        <Section title="Canais de voz" canAdd={meIsAdmin} onAdd={() => setCreating("voice")} closed={!!closed.voice} onToggle={() => setClosed((x) => ({ ...x, voice: !x.voice }))}>
          {channelsLoading && <Loader2 aria-label="Carregando canais" className="m-2 h-4 w-4 animate-spin text-muted-foreground" />}
          {!channelsLoading && channelsError && <div className="space-y-2 p-2 text-xs text-muted-foreground"><p>Não foi possível carregar os canais.</p><Button variant="outline" size="sm" onClick={loadChannels}>Tentar novamente</Button></div>}
          {!channelsLoading && !channelsError && !channels.length && <p className="p-2 text-xs text-muted-foreground">Nenhum canal ainda.</p>}
          {channels.length > 0 && lobbyStatus !== "SUBSCRIBED" && <p role="status" className="px-2 py-1 text-[11px] text-warning">{lobbyStatus === "CONNECTING" ? "Conectando às chamadas…" : "Reconectando às chamadas…"}</p>}
          {voiceChannels.map((c) => {
            const people = inVoice(c.id);
            const mine = voice?.id === c.id;
            const streaming = people.some((u) => u.sharing);
            return (
              <div key={c.id} className={`group/v rounded-xl border transition ${mine ? "border-success/40 bg-success/[0.08]" : people.length ? "border-white/10 bg-white/[0.03]" : "border-transparent hover:border-white/10 hover:bg-white/[0.03]"}`}>
                <div className="flex items-center gap-2 px-2.5 py-2">
                  <button type="button" onClick={pick(() => openVoice(c))} className="flex min-w-0 flex-1 items-center gap-2 text-left">
                    <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-lg ${people.length ? "bg-success/20 text-success" : "bg-white/5 text-muted-foreground"}`}>
                      <Volume2 className="h-3.5 w-3.5" />
                    </span>
                    <span className="min-w-0">
                      <span className={`block truncate text-sm ${mine || people.length ? "font-semibold text-foreground" : "text-muted-foreground"}`}>{c.name}</span>
                      <span className="flex items-center gap-1 text-[10px] text-muted-foreground">
                        {people.length ? `${people.length} na call` : "vazio"}
                        {streaming && <span className="rounded bg-destructive px-1 text-[8px] font-bold uppercase text-destructive-foreground">Ao vivo</span>}
                      </span>
                    </span>
                  </button>
                  {mine ? (
                    <button type="button" onClick={leaveVoice} title="Sair" className="grid h-7 w-7 place-items-center rounded-lg text-destructive hover:bg-destructive/15"><PhoneOff className="h-3.5 w-3.5" /></button>
                  ) : (
                    <button type="button" onClick={pick(() => openVoice(c))} className="hidden items-center gap-1 rounded-lg bg-success px-2 py-1 text-[10px] font-bold text-success-foreground group-hover/v:inline-flex sm:inline-flex sm:opacity-0 sm:group-hover/v:opacity-100">
                      <LogIn className="h-3 w-3" /> Entrar
                    </button>
                  )}
                  {meIsAdmin && <button onClick={() => removeChannel(c)} className="hidden rounded p-0.5 text-muted-foreground hover:text-destructive group-hover/v:block" title="Apagar canal"><Settings2 className="h-3.5 w-3.5" /></button>}
                </div>
                {people.length > 0 && (
                  <div className="space-y-0.5 px-2 pb-2">
                    {people.map((u) => (
                      <div key={u.id} className="flex items-center gap-1">
                      <button type="button" onClick={() => { const p = profiles[u.id]; if (p) setCard(p); }}
                        className="flex w-full items-center gap-2 rounded-lg px-1.5 py-1 text-left text-xs text-muted-foreground transition hover:bg-white/5 hover:text-foreground">
                        <Avatar url={u.avatar_url} nome={u.nome} className="h-6 w-6 ring-2 ring-success/40" />
                        <span className={`min-w-0 flex-1 truncate ${u.id === user?.id ? "font-semibold text-foreground" : ""}`}>{u.nome}</span>
                        {u.deafened ? <HeadphoneOff className="h-3 w-3 text-destructive" /> : u.muted && <MicOff className="h-3 w-3 text-destructive" />}
                      </button>
                      {u.sharing && (
                        <button type="button" onClick={pick(() => openVoice(c))} title="Assistir a transmissão"
                          className="flex shrink-0 items-center gap-1 rounded-md bg-destructive px-1.5 py-0.5 text-[9px] font-bold uppercase text-destructive-foreground hover:brightness-110">
                          <MonitorUp className="h-3 w-3" /> {mine ? "Ver" : "Assistir"}
                        </button>
                      )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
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
        <div className="mx-2 mb-2 overflow-hidden rounded-xl border border-success/30 bg-success/[0.08]">
          <div className="flex items-center gap-2 px-2.5 pt-2">
            <Signal className={`h-4 w-4 ${voiceState.status === "live" ? "text-success" : "animate-pulse text-warning"}`} />
            <button type="button" onClick={pick(() => setView("voice"))} className="min-w-0 flex-1 text-left">
              <p className={`text-xs font-bold ${voiceState.status === "live" ? "text-success" : "text-warning"}`}>
                {voiceState.status === "live" ? (voiceState.noMic ? "Conectado · só ouvindo" : "Voz conectada") : voiceState.status === "error" ? "Sem conexão" : "Conectando…"}
              </p>
              <p className="truncate text-[10px] text-muted-foreground">{voice.name} · {voiceState.count} na call</p>
            </button>
            <button onClick={leaveVoice} className="grid h-8 w-8 place-items-center rounded-lg text-destructive transition hover:bg-destructive/15" title="Desconectar" aria-label="Desconectar">
              <PhoneOff className="h-4 w-4" />
            </button>
          </div>
          <div className="grid grid-cols-3 gap-1 p-2">
            <button type="button" onClick={() => callRef.current?.toggleMute()}
              className={`grid h-8 place-items-center rounded-lg transition ${voiceState.muted ? "bg-destructive/25 text-destructive" : "bg-white/5 hover:bg-white/10"}`} title={voiceState.muted ? "Ativar microfone" : "Silenciar"}>
              {voiceState.muted ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
            </button>
            <button type="button" onClick={() => callRef.current?.toggleDeafen()}
              className={`grid h-8 place-items-center rounded-lg transition ${voiceState.deafened ? "bg-destructive/25 text-destructive" : "bg-white/5 hover:bg-white/10"}`} title={voiceState.deafened ? "Voltar a ouvir" : "Desligar o som"}>
              {voiceState.deafened ? <HeadphoneOff className="h-4 w-4" /> : <Headphones className="h-4 w-4" />}
            </button>
            <button type="button" onClick={() => { callRef.current?.toggleShare(); setView("voice"); }}
              className={`grid h-8 place-items-center rounded-lg transition ${voiceState.sharing ? "bg-primary/30 text-primary" : "bg-white/5 hover:bg-white/10"}`} title={voiceState.sharing ? "Parar de transmitir" : "Transmitir tela"}>
              {voiceState.sharing ? <MonitorX className="h-4 w-4" /> : <MonitorUp className="h-4 w-4" />}
            </button>
          </div>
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
            <p className="text-[10px] text-muted-foreground">{voice ? (voiceState.deafened ? "Na call · sem som" : voiceState.muted ? "Na call · mudo" : "Na call") : "Online"}</p>
          </div>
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
            {editTopic !== null ? (
              <input autoFocus value={editTopic} onChange={(e) => setEditTopic(e.target.value)} onBlur={saveTopic}
                onKeyDown={(e) => { if (e.key === "Enter") saveTopic(); if (e.key === "Escape") setEditTopic(null); }}
                maxLength={120} placeholder="Tópico do canal" className="w-64 rounded border border-primary/40 bg-background/60 px-1.5 text-[11px] outline-none" />
            ) : (
              <button type="button" disabled={!meIsAdmin} onClick={() => setEditTopic(current?.topic ?? "")}
                className={`group/t flex max-w-full items-center gap-1 truncate text-left text-[11px] text-muted-foreground ${meIsAdmin ? "hover:text-foreground" : ""}`}>
                <span className="truncate">{current?.topic || (meIsAdmin ? "Adicionar um tópico" : "")}</span>
                {meIsAdmin && <Pencil className="h-2.5 w-2.5 shrink-0 opacity-0 group-hover/t:opacity-100" />}
              </button>
            )}
          </div>
          <span className="flex-1" />
          {search === null ? (
            <button type="button" onClick={() => setSearch("")} className="grid h-9 w-9 place-items-center rounded-xl text-muted-foreground transition hover:bg-white/5 hover:text-foreground" title="Buscar mensagens">
              <Search className="h-4 w-4" />
            </button>
          ) : (
            <div className="flex items-center gap-1.5 rounded-xl border border-primary/40 bg-black/30 px-2.5 py-1">
              <Search className="h-3.5 w-3.5 text-muted-foreground" />
              <input autoFocus value={search} onChange={(e) => setSearch(e.target.value)} onKeyDown={(e) => e.key === "Escape" && setSearch(null)}
                placeholder="Buscar neste canal" className="w-28 bg-transparent text-xs outline-none sm:w-44" />
              {search && <span className="text-[10px] text-muted-foreground">{shown.length}</span>}
              <button type="button" onClick={() => setSearch(null)} className="text-muted-foreground hover:text-foreground"><X className="h-3.5 w-3.5" /></button>
            </div>
          )}
          {voice && view === "text" && (
            <button type="button" onClick={() => setView("voice")} className="hidden items-center gap-1.5 rounded-full bg-success/15 px-3 py-1 text-xs font-semibold text-success hover:bg-success/25 sm:inline-flex">
              <Radio className="h-3.5 w-3.5" /> Voltar à call
            </button>
          )}
          <button onClick={() => setShowMembers((v) => !v)} className={`grid h-9 w-9 place-items-center rounded-xl transition ${showMembers ? "bg-primary/15 text-primary" : "text-muted-foreground hover:bg-white/5"}`} title="Membros">
            <Users className="h-4 w-4" />
          </button>
        </header>

        {voice && view === "text" && voiceState.live.length > 0 && (
          <button type="button" onClick={() => setView("voice")}
            className="mx-3 mt-3 flex items-center gap-3 rounded-2xl border border-destructive/40 bg-gradient-to-r from-destructive/20 to-transparent px-4 py-2.5 text-left transition hover:from-destructive/30 sm:mx-5">
            <span className="relative flex h-3 w-3"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-destructive opacity-70" /><span className="relative inline-flex h-3 w-3 rounded-full bg-destructive" /></span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-bold">{voiceState.live.join(", ")} {voiceState.live.length > 1 ? "estão" : "está"} ao vivo</span>
              <span className="block text-[11px] text-muted-foreground">em {voice.name} · clique para assistir</span>
            </span>
            <span className="rounded-lg bg-destructive px-3 py-1.5 text-xs font-bold text-destructive-foreground">Assistir</span>
          </button>
        )}
        <div ref={scrollRef} onScroll={(e) => { const el = e.currentTarget; stickBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80; }}
          className="flex-1 overflow-y-auto px-3 py-4 sm:px-5">
          {hasMore && !search && (
            <div className="mb-3 flex justify-center">
              <button type="button" onClick={loadOlder} disabled={loadingOlder} className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-[11px] font-semibold text-muted-foreground hover:text-foreground">
                {loadingOlder ? <Loader2 className="h-3 w-3 animate-spin" /> : <ChevronUp className="h-3 w-3" />} Carregar mensagens anteriores
              </button>
            </div>
          )}
          {current && !hasMore && !search && (
            <div className="mb-6 rounded-2xl border border-white/5 bg-gradient-to-br from-primary/10 to-transparent p-5">
              <div className="grid h-14 w-14 place-items-center rounded-2xl bg-primary/20 text-primary"><Hash className="h-7 w-7" /></div>
              <p className="mt-3 font-display text-2xl font-bold">Bem-vindo a #{current.name}!</p>
              <p className="mt-1 text-sm text-muted-foreground">{current.topic ?? `Este é o começo do canal #${current.name}.`}</p>
            </div>
          )}
          {msgs.length === 0 && current && <p className="py-6 text-center text-sm text-muted-foreground">Nenhuma mensagem ainda. Diga oi! 👋</p>}
          {search && !shown.length && <p className="py-6 text-center text-sm text-muted-foreground">Nada encontrado para “{search}”.</p>}
          {shown.map((m, i) => {
            const p = profiles[m.user_id];
            const prev = shown[i - 1];
            const at = new Date(m.created_at);
            const newDay = !prev || new Date(prev.created_at).toDateString() !== at.toDateString();
            const grouped = !newDay && prev && prev.user_id === m.user_id && at.getTime() - new Date(prev.created_at).getTime() < 5 * 60_000;
            const time = at.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
            const mine = m.user_id === user?.id;
            const hitMe = !mine && mentionsMe(m.content, me?.nome);
            return (
              <div key={m.id}>
                {newDay && (
                  <div className="my-4 flex items-center gap-3 text-[11px] font-semibold text-muted-foreground">
                    <span className="h-px flex-1 bg-white/10" />{dayLabel(at)}<span className="h-px flex-1 bg-white/10" />
                  </div>
                )}
                <div className={`group relative flex gap-3 rounded-xl px-2 transition ${hitMe ? "border-l-2 border-amber-400 bg-amber-400/[0.07] hover:bg-amber-400/10" : "hover:bg-white/[0.04]"} ${grouped ? "py-0.5" : "mt-2 py-1.5"}`}>
                  {grouped ? (
                    <span className="w-10 shrink-0 pt-0.5 text-right text-[10px] text-transparent group-hover:text-muted-foreground">{time}</span>
                  ) : (
                    <button type="button" onClick={() => p && setCard(p)} className="shrink-0 self-start transition hover:opacity-80"><Avatar url={p?.avatar_url} nome={p?.nome} className="h-10 w-10" /></button>
                  )}
                  <div className="min-w-0 flex-1">
                    {!grouped && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button type="button" onClick={() => p && setCard(p)} className={`text-sm font-bold hover:underline ${roleColor(m.user_id) || "text-foreground"}`}>{p?.nome ?? "Jogador"}</button>
                        <RoleBadge role={topRole(m.user_id)} compact />
                        <span className="text-[10px] text-muted-foreground">{time}</span>
                      </div>
                    )}
                    <div className="text-[14px] leading-relaxed text-foreground/90">{renderMessage(m.content, names, me?.nome)}</div>
                  </div>
                  <div className="absolute -top-3 right-3 hidden overflow-hidden rounded-lg border border-white/10 bg-card shadow-lg group-hover:flex">
                    <button onClick={() => { setText((t) => `${t}@${p?.nome ?? ""} `); inputRef.current?.focus(); }} className="p-1.5 text-muted-foreground hover:bg-white/10 hover:text-foreground" title="Mencionar">
                      <AtSign className="h-3.5 w-3.5" />
                    </button>
                    <button onClick={() => { void navigator.clipboard?.writeText(m.content); toast.success("Mensagem copiada"); }} className="p-1.5 text-muted-foreground hover:bg-white/10 hover:text-foreground" title="Copiar texto">
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                    {(mine || meIsAdmin) && (
                      <button onClick={() => del(m.id)} className="p-1.5 text-muted-foreground hover:bg-destructive/20 hover:text-destructive" title="Apagar mensagem">
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
          <div ref={endRef} />
        </div>

        <div className="relative px-3 pb-3 sm:px-5 sm:pb-4">
          {mentionList.length > 0 && (
            <div className="absolute bottom-full left-3 right-3 mb-1 overflow-hidden rounded-xl border border-white/10 bg-card/95 shadow-2xl backdrop-blur sm:left-5 sm:right-auto sm:w-72">
              <p className="border-b border-white/5 px-3 py-1.5 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Membros</p>
              {mentionList.map((p) => (
                <button key={p.id} type="button" onMouseDown={(e) => { e.preventDefault(); insertMention(p.nome); }}
                  className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-sm hover:bg-primary/15">
                  {p.id === "@todos" ? <span className="grid h-6 w-6 place-items-center rounded-full bg-amber-400/20 text-amber-300"><Bell className="h-3.5 w-3.5" /></span> : <Avatar url={p.avatar_url} nome={p.nome} className="h-6 w-6" />}
                  <span className={`truncate ${ROLE_COLOR[topRole(p.id) ?? ""] ?? ""}`}>{p.nome}</span>
                  {p.id === "@todos" && <span className="ml-auto text-[10px] text-muted-foreground">avisa todo mundo</span>}
                </button>
              ))}
            </div>
          )}
          {emojiOpen && (
            <div className="absolute bottom-full right-3 mb-1 grid w-72 grid-cols-8 gap-0.5 rounded-xl border border-white/10 bg-card/95 p-2 shadow-2xl backdrop-blur sm:right-5">
              {EMOJIS.map((e) => (
                <button key={e} type="button" onClick={() => addEmoji(e)} className="grid h-8 w-8 place-items-center rounded-lg text-lg transition hover:scale-110 hover:bg-white/10">{e}</button>
              ))}
            </div>
          )}
          <div className="flex items-end gap-2 rounded-2xl border border-white/10 bg-black/25 px-3 py-2 transition focus-within:border-primary/50 focus-within:shadow-glow">
            <textarea ref={inputRef} value={text} rows={1}
              onChange={(e) => onType(e.target.value)}
              onKeyDown={(e) => {
                if (mentionList.length && (e.key === "Tab" || e.key === "Enter")) { e.preventDefault(); insertMention(mentionList[0].nome); return; }
                if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); }
                if (e.key === "Escape") setEmojiOpen(false);
              }}
              placeholder={current ? `Conversar em #${current.name}` : "Escolha um canal"} maxLength={2000} disabled={!current}
              className="max-h-40 min-h-[24px] flex-1 resize-none bg-transparent py-1 text-sm outline-none [field-sizing:content]" />
            {text.length > 1800 && <span className="pb-1.5 text-[10px] text-warning">{2000 - text.length}</span>}
            <button type="button" onClick={() => setEmojiOpen((v) => !v)} className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl transition ${emojiOpen ? "bg-white/10 text-foreground" : "text-muted-foreground hover:text-foreground"}`} aria-label="Emojis">
              <Smile className="h-5 w-5" />
            </button>
            <button onClick={send} disabled={!text.trim()} className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground transition hover:brightness-110 disabled:opacity-30" aria-label="Enviar">
              <Send className="h-4 w-4" />
            </button>
          </div>
          <div className="mt-1 flex h-4 items-center gap-2 px-2 text-[10px] text-muted-foreground">
            {typingHere.length > 0 ? (
              <span className="flex items-center gap-1.5 font-medium text-foreground/80">
                <span className="flex gap-0.5">{[0, 1, 2].map((d) => <span key={d} className="h-1 w-1 animate-bounce rounded-full bg-foreground/70" style={{ animationDelay: `${d * 120}ms` }} />)}</span>
                {typingHere.length > 2 ? "Várias pessoas estão digitando…" : `${typingHere.join(" e ")} ${typingHere.length > 1 ? "estão" : "está"} digitando…`}
              </span>
            ) : (
              <span className="hidden sm:inline">Enter envia · Shift+Enter pula linha · <b>**negrito**</b> · <i>*itálico*</i> · `código` · @ menciona</span>
            )}
          </div>
        </div>

        {voice && me && (
          <VoiceCall ref={callRef} key={voice.id} room={`neutropia-voice-${voice.id}`} title={voice.name} me={{ ...me, id: presenceKey(me.id) }}
            docked={view === "voice"}
            onState={setVoiceState}
            onLeave={leaveVoice}
            onInvite={() => { void navigator.clipboard?.writeText(window.location.href); toast.success("Link da Neutropia copiado. Mande para quem você quer chamar."); }} />
        )}
      </main>

      {/* membros */}
      {showMembers && view === "text" && (
        <aside className="hidden w-60 shrink-0 overflow-y-auto border-l border-white/5 bg-black/15 p-3 lg:block">
          <MemberGroup title={`Online — ${members.on.length}`} list={members.on} online topRole={topRole} onOpen={setCard} here={here} />
          <MemberGroup title={`Offline — ${members.off.length}`} list={members.off} topRole={topRole} onOpen={setCard} here={here} />
        </aside>
      )}

      {card && (
        <div className="absolute inset-0 z-40 grid place-items-center bg-black/50 p-4 backdrop-blur-sm" onClick={() => setCard(null)}>
          <div onClick={(e) => e.stopPropagation()} className="w-full max-w-xs overflow-hidden rounded-2xl border border-white/10 bg-card shadow-2xl">
            <div className="h-20 bg-gradient-to-br from-primary/70 via-primary/30 to-transparent" />
            <div className="-mt-10 px-4 pb-4">
              <div className="relative w-fit">
                <Avatar url={card.avatar_url} nome={card.nome} className="h-20 w-20 rounded-full! border-4 border-card" textClass="text-xl" />
                <span className={`absolute bottom-1 right-1 h-4 w-4 rounded-full border-[3px] border-card ${members.on.some((p) => p.id === card.id) ? "bg-success" : "bg-muted-foreground/60"}`} />
              </div>
              <p className={`mt-2 font-display text-lg font-bold ${roleColor(card.id)}`}>{card.nome}</p>
              <div className="mt-1 flex flex-wrap items-center gap-1.5">
                <RoleBadge role={topRole(card.id)} />
                {card.classe && <span className="rounded-full bg-white/5 px-2 py-0.5 text-[11px] text-muted-foreground">{card.classe}</span>}
              </div>
              <div className="mt-3 space-y-1 rounded-xl bg-black/25 p-3 text-xs">
                <p className="flex justify-between"><span className="text-muted-foreground">Status</span><b>{here.has(card.id) ? "Na Neutropia agora" : members.on.some((p) => p.id === card.id) ? "Online no site" : "Offline"}</b></p>
                {lobby.find((u) => u.id === card.id && u.voice) && <p className="flex justify-between"><span className="text-muted-foreground">Em call</span><b className="text-success">{channels.find((c) => c.id === lobby.find((u) => u.id === card.id)?.voice)?.name}</b></p>}
                {card.last_seen_at && !here.has(card.id) && <p className="flex justify-between"><span className="text-muted-foreground">Visto</span><b>{new Date(card.last_seen_at).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}</b></p>}
              </div>
              {card.id !== user?.id && (
                <button type="button" onClick={() => { setText((t) => `${t}@${card.nome} `); setCard(null); setView("text"); inputRef.current?.focus(); }}
                  className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl bg-primary py-2 text-sm font-bold text-primary-foreground hover:brightness-110">
                  <AtSign className="h-4 w-4" /> Mencionar
                </button>
              )}
            </div>
          </div>
        </div>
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

function Section({ title, canAdd, onAdd, children, closed, onToggle }: { title: string; canAdd: boolean; onAdd: () => void; children: React.ReactNode; closed?: boolean; onToggle?: () => void }) {
  return (
    <div>
      <div className="mb-1.5 flex items-center px-1 text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
        <button type="button" onClick={onToggle} className="flex flex-1 items-center gap-1 text-left hover:text-foreground">
          <ChevronDown className={`h-3 w-3 transition ${closed ? "-rotate-90" : ""}`} />{title}
        </button>
        {canAdd && <button onClick={onAdd} className="grid h-5 w-5 place-items-center rounded-md transition hover:bg-white/10 hover:text-foreground" title="Criar canal"><Plus className="h-3.5 w-3.5" /></button>}
      </div>
      {!closed && <div className="space-y-1">{children}</div>}
    </div>
  );
}

function ChannelRow({ active, icon, name, onClick, canDelete, onDelete, extra, count, live, unread = 0, mention = false }: {
  active: boolean; icon: React.ReactNode; name: string; onClick: () => void; canDelete: boolean; onDelete: () => void; extra?: React.ReactNode; count?: number; live?: boolean; unread?: number; mention?: boolean;
}) {
  return (
    <div>
      <div className={`group relative flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-sm transition ${active ? "bg-primary/15 text-foreground" : "text-muted-foreground hover:bg-white/5 hover:text-foreground"}`}>
        {active && <span className="absolute -left-2.5 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-full bg-primary" />}
        {!active && unread > 0 && <span className="absolute -left-2.5 top-1/2 h-2 w-1 -translate-y-1/2 rounded-r-full bg-foreground" />}
        <button onClick={onClick} className="flex min-w-0 flex-1 items-center gap-2 text-left">
          <span className={live ? "text-success" : active ? "text-primary" : ""}>{icon}</span>
          <span className={`truncate ${active || unread ? "font-semibold text-foreground" : ""}`}>{name}</span>
          {unread > 0 && !active && (
            <span className={`ml-auto min-w-[18px] rounded-full px-1.5 text-center text-[10px] font-bold ${mention ? "bg-destructive text-destructive-foreground" : "bg-white/15 text-foreground"}`}>{mention ? "@" : ""}{unread > 99 ? "99+" : unread}</span>
          )}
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

function MemberGroup({ title, list, online, topRole, onOpen, here }: { title: string; list: Profile[]; online?: boolean; topRole: ReturnType<typeof useRoles>["topRole"]; onOpen: (p: Profile) => void; here: Set<string> }) {
  if (!list.length) return null;
  return (
    <div className="mb-5">
      <p className="mb-1.5 px-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">{title}</p>
      {list.map((p) => {
        const role = topRole(p.id);
        return (
          <button type="button" onClick={() => onOpen(p)} key={p.id} className={`flex w-full items-center gap-2.5 rounded-lg px-1.5 py-1.5 text-left transition hover:bg-white/5 ${online ? "" : "opacity-45 hover:opacity-80"}`}>
            <div className="relative">
              <Avatar url={p.avatar_url} nome={p.nome} className="h-8 w-8" />
              <span className={`absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-card ${online ? "bg-success" : "bg-muted-foreground/60"}`} />
            </div>
            <span className="min-w-0 flex-1">
              <span className={`block truncate text-sm font-medium ${ROLE_COLOR[role ?? ""] ?? ""}`}>{p.nome}</span>
              {here.has(p.id) && <span className="block text-[10px] text-success">na Neutropia</span>}
            </span>
            <RoleBadge role={role} compact />
          </button>
        );
      })}
    </div>
  );
}
