import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import {
  ArrowLeft,
  Circle,
  Clock,
  Hash,
  Languages,
  Loader2,
  MessageCircle,
  MessagesSquare,
  Paperclip,
  Search,
  Send,
  Smile,
  UserX,
  Users2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { useServerFn } from "@tanstack/react-start";
import { Avatar } from "@/components/Avatar";
import { useRoles } from "@/hooks/use-roles";
import { RoleBadge } from "@/components/RoleBadge";
import { useCustomRoles } from "@/hooks/use-custom-roles";
import { CustomRoleBadge } from "@/components/CustomRoleBadge";
import { translateMessage } from "@/lib/translate.functions";
import { useI18n } from "@/lib/i18n";
import { ChatAttachment } from "@/components/ChatAttachment";
import { carregarPerfis, juntarPerfil, type Perfil } from "@/lib/perfis";
import { useConsumo } from "@/hooks/use-consumo";

type Profile = {
  id: string;
  nome: string;
  avatar_url: string | null;
  classe: string | null;
  bio: string | null;
  last_seen_at: string | null;
};
type Attachment = {
  attachment_path: string | null;
  attachment_name: string | null;
  attachment_type: string | null;
  attachment_size: number | null;
};
type Msg = { id: string; user_id: string; content: string | null; created_at: string } & Attachment;
type Dm = {
  id: string;
  sender_id: string;
  recipient_id: string;
  content: string | null;
  read_at: string | null;
  created_at: string;
} & Attachment;

const EMOJIS = [
  "😀","😂","😍","😎","🥳","😭","😡","👍","👎","🙏","👏","🔥","💀","🎉","⚔️","🛡️","🏆","💎","💰","🐉","👑","❤️","✨","⏰",
];

function lastSeenLabel(iso: string | null) {
  if (!iso) return "nunca entrou";
  const diff = Date.now() - new Date(iso).getTime();
  const min = Math.floor(diff / 60000);
  if (min < 2) return "agora mesmo";
  if (min < 60) return `há ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `há ${h}h`;
  const d = Math.floor(h / 24);
  if (d < 30) return `há ${d}d`;
  return new Date(iso).toLocaleDateString("pt-BR");
}

function dayLabel(iso: string) {
  const d = new Date(iso);
  const today = new Date();
  const yest = new Date(today.getTime() - 86400000);
  const same = (a: Date, b: Date) => a.toDateString() === b.toDateString();
  if (same(d, today)) return "Hoje";
  if (same(d, yest)) return "Ontem";
  return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "long" });
}

export function ChatPanel() {
  const { user } = useAuth();
  const { topRole } = useRoles();
  const { rolesOf } = useCustomRoles();
  const { lang } = useI18n();
  const translate = useServerFn(translateMessage);

  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<"chat" | "online" | "offline" | "dms">("chat");
  const [online, setOnline] = useState<string[]>([]);
  const [profiles, setProfiles] = useState<Record<string, Profile>>({});
  const [messages, setMessages] = useState<Msg[]>([]);
  const [dms, setDms] = useState<Dm[]>([]);
  const [dmWith, setDmWith] = useState<string | null>(null);
  const [viewProfile, setViewProfile] = useState<string | null>(null);
  const [input, setInput] = useState("");
  const [unread, setUnread] = useState(0);
  const [translations, setTranslations] = useState<Record<string, string>>({});
  const [translating, setTranslating] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [typing, setTyping] = useState<Record<string, number>>({});
  const [now, setNow] = useState(() => Date.now());
  const scrollRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const typingChannel = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const lastTypingSent = useRef(0);
  const { online_min: onlineMin } = useConsumo();

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 2000);
    return () => window.clearInterval(id);
  }, []);

  // profiles
  useEffect(() => {
    let active = true;
    async function load() {
      const lista = await carregarPerfis();
      if (!active || !lista.length) return;
      const map: Record<string, Profile> = {};
      for (const p of lista) map[p.id] = p;
      setProfiles(map);
    }
    load();
    const ch = supabase
      .channel(`chat-profiles-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "profiles" }, async (payload) => {
        // só a pessoa que mudou; baixar todo mundo aqui estourava o tráfego do banco
        const row = payload.new as Partial<Profile>;
        if (!row?.id) return;
        const id = row.id;
        const pronto = await juntarPerfil<Profile>(undefined, row);
        if (active)
          setProfiles((prev) => ({
            ...prev,
            [id]: { ...prev[id], ...pronto, avatar_url: pronto.avatar_url ?? ((row as Partial<Perfil>).avatar_hash === null ? null : (prev[id]?.avatar_url ?? null)) },
          }));
      });
    ch.subscribe();
    return () => {
      active = false;
      supabase.removeChannel(ch);
    };
  }, []);

  // presence + typing
  useEffect(() => {
    if (!user) return;
    const ch = supabase.channel("presence-guild", { config: { presence: { key: user.id } } });
    ch.on("presence", { event: "sync" }, () => {
      setOnline(Object.keys(ch.presenceState()));
    })
      .on("broadcast", { event: "typing" }, ({ payload }) => {
        const id = (payload as { id?: string }).id;
        if (!id || id === user.id) return;
        setTyping((t) => ({ ...t, [id]: Date.now() }));
      })
      .subscribe(async (status) => {
        if (status === "SUBSCRIBED") await ch.track({ online_at: new Date().toISOString() });
      });
    typingChannel.current = ch;
    return () => {
      typingChannel.current = null;
      supabase.removeChannel(ch);
    };
  }, [user]);

  // heartbeat
  useEffect(() => {
    if (!user) return;
    const ping = () => {
      supabase
        .from("profiles")
        .update({ last_seen_at: new Date().toISOString() })
        .eq("id", user.id)
        .then(() => undefined);
    };
    ping();
    const id = window.setInterval(ping, onlineMin * 60_000);
    return () => window.clearInterval(id);
  }, [user, onlineMin]);

  // global messages
  useEffect(() => {
    supabase
      .from("chat_messages")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(100)
      .then(({ data }) => data && setMessages((data as Msg[]).reverse()));

    const ch = supabase
      .channel("chat-live")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "chat_messages" },
        (payload) => {
          setMessages((prev) => [...prev, payload.new as Msg]);
          setUnread((u) => u + 1);
        },
      )
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, []);

  // direct messages
  const loadDms = useCallback(async () => {
    if (!user) return;
    const { data } = await supabase
      .from("direct_messages")
      .select("*")
      .order("created_at", { ascending: true })
      .limit(500);
    setDms((data as Dm[]) ?? []);
  }, [user]);

  useEffect(() => {
    if (!user) return;
    loadDms();
    const ch = supabase
      .channel(`dm-live-${user.id}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "direct_messages" }, () =>
        loadDms(),
      );
    ch.subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [user, loadDms]);

  useEffect(() => {
    if (!open) return;
    if (tab === "chat") setUnread(0);
    requestAnimationFrame(() => {
      scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
    });
  }, [open, tab, messages, dms, dmWith]);

  const onlineProfiles = useMemo(
    () =>
      online
        .map(
          (id) =>
            profiles[id] ?? {
              id,
              nome: "Jogador",
              avatar_url: null,
              classe: null,
              bio: null,
              last_seen_at: null,
            },
        )
        .filter((p) => p.nome.toLowerCase().includes(search.toLowerCase()))
        .sort((a, b) => a.nome.localeCompare(b.nome)),
    [online, profiles, search],
  );

  const offlineProfiles = useMemo(() => {
    const set = new Set(online);
    return Object.values(profiles)
      .filter((p) => !set.has(p.id))
      .filter((p) => p.nome.toLowerCase().includes(search.toLowerCase()))
      .sort((a, b) => ((a.last_seen_at ?? "") < (b.last_seen_at ?? "") ? 1 : -1));
  }, [profiles, online, search]);

  const threads = useMemo(() => {
    if (!user) return [] as { id: string; last: Dm; unread: number }[];
    const map = new Map<string, { id: string; last: Dm; unread: number }>();
    for (const d of dms) {
      const other = d.sender_id === user.id ? d.recipient_id : d.sender_id;
      const cur = map.get(other) ?? { id: other, last: d, unread: 0 };
      cur.last = d;
      if (d.recipient_id === user.id && !d.read_at) cur.unread += 1;
      map.set(other, cur);
    }
    return [...map.values()].sort((a, b) => (a.last.created_at < b.last.created_at ? 1 : -1));
  }, [dms, user]);

  const dmUnreadTotal = threads.reduce((n, t) => n + t.unread, 0);

  const thread = useMemo(
    () =>
      !user || !dmWith
        ? []
        : dms.filter(
            (d) =>
              (d.sender_id === user.id && d.recipient_id === dmWith) ||
              (d.sender_id === dmWith && d.recipient_id === user.id),
          ),
    [dms, dmWith, user],
  );

  // mark thread read
  useEffect(() => {
    if (!user || !dmWith) return;
    const ids = thread.filter((d) => d.recipient_id === user.id && !d.read_at).map((d) => d.id);
    if (ids.length === 0) return;
    supabase
      .from("direct_messages")
      .update({ read_at: new Date().toISOString() })
      .in("id", ids)
      .then(() => loadDms());
  }, [dmWith, thread, user, loadDms]);

  const typingNames = useMemo(() => {
    return Object.entries(typing)
      .filter(([id, ts]) => now - ts < 4000 && (tab !== "dms" || id === dmWith))
      .map(([id]) => profiles[id]?.nome ?? "Alguém");
  }, [typing, now, profiles, tab, dmWith]);

  function notifyTyping() {
    const ch = typingChannel.current;
    if (!ch || !user) return;
    if (Date.now() - lastTypingSent.current < 1500) return;
    lastTypingSent.current = Date.now();
    ch.send({ type: "broadcast", event: "typing", payload: { id: user.id } });
  }

  async function uploadFile(f: File): Promise<Attachment | null> {
    if (!user) return null;
    if (f.size > 15 * 1024 * 1024) {
      toast.error("Arquivo maior que 15 MB");
      return null;
    }
    const clean = f.name.replace(/[^\w.\-]+/g, "_");
    const path = `${user.id}/${Date.now()}-${clean}`;
    const { error } = await supabase.storage.from("chat-uploads").upload(path, f, {
      contentType: f.type || "application/octet-stream",
      upsert: false,
    });
    if (error) {
      toast.error(error.message);
      return null;
    }
    return {
      attachment_path: path,
      attachment_name: f.name,
      attachment_type: f.type || null,
      attachment_size: f.size,
    };
  }

  async function send() {
    const content = input.trim();
    if ((!content && !file) || !user) return;
    setUploading(true);
    try {
      let att: Attachment | null = null;
      if (file) {
        att = await uploadFile(file);
        if (!att) return;
      }
      setInput("");
      setFile(null);
      const payloadBase = { content: content || null, ...(att ?? {}) };
      const { error } =
        tab === "dms" && dmWith
          ? await supabase
              .from("direct_messages")
              .insert({ sender_id: user.id, recipient_id: dmWith, ...payloadBase })
          : await supabase.from("chat_messages").insert({ user_id: user.id, ...payloadBase });
      if (error) {
        setInput(content);
        toast.error(error.message);
      }
    } finally {
      setUploading(false);
    }
  }

  async function doTranslate(id: string, text: string) {
    if (translations[id]) {
      setTranslations((t) => {
        const next = { ...t };
        delete next[id];
        return next;
      });
      return;
    }
    setTranslating(id);
    try {
      const res = await translate({ data: { text, target: lang } });
      setTranslations((t) => ({ ...t, [id]: res.translated }));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Falha ao traduzir");
    } finally {
      setTranslating(null);
    }
  }

  /** Uma mensagem em balão: as minhas à direita, as dos outros à esquerda com foto e nome. */
  function mensagem({
    id,
    userId,
    content,
    createdAt,
    attachment,
    primeira,
    ultima,
  }: {
    id: string;
    userId: string;
    content: string | null;
    createdAt: string;
    attachment: Attachment;
    primeira: boolean;
    ultima: boolean;
  }) {
    const p = profiles[userId];
    const mine = userId === user?.id;
    const time = new Date(createdAt).toLocaleTimeString("pt-BR", {
      hour: "2-digit",
      minute: "2-digit",
    });
    return (
      <div className={`group flex items-end gap-2 px-2 ${mine ? "justify-end" : ""} ${primeira ? "mt-3" : "mt-[3px]"}`}>
        {!mine && (
          <div className="w-8 shrink-0">
            {ultima && (
              <button onClick={() => setViewProfile(userId)} title="Ver perfil" className="block">
                <Avatar url={p?.avatar_url} nome={p?.nome ?? "?"} className="h-8 w-8" textClass="text-[10px]" />
              </button>
            )}
          </div>
        )}
        <div className={`flex min-w-0 max-w-[78%] flex-col ${mine ? "items-end" : "items-start"}`}>
          {primeira && !mine && (
            <div className="mb-1 flex max-w-full items-center gap-1.5 pl-1">
              <button
                onClick={() => setViewProfile(userId)}
                className="truncate text-xs font-semibold text-foreground/80 hover:text-foreground hover:underline"
              >
                {p?.nome ?? "Jogador"}
              </button>
              <RoleBadge role={topRole(userId)} compact />
              {rolesOf(userId).map((cr) => (
                <CustomRoleBadge key={cr.id} role={cr} compact />
              ))}
            </div>
          )}
          <div className={`flex max-w-full items-center gap-1 ${mine ? "flex-row-reverse" : ""}`}>
            <div
              className={`chat-balao ${mine ? "chat-balao-meu" : "chat-balao-outro"} ${ultima ? "chat-balao-ponta" : ""}`}
            >
              {attachment.attachment_path && (
                <ChatAttachment
                  path={attachment.attachment_path}
                  name={attachment.attachment_name}
                  type={attachment.attachment_type}
                  size={attachment.attachment_size}
                />
              )}
              {content && <span className="whitespace-pre-wrap break-words">{content}</span>}
              {translations[id] && (
                <span className="mt-1.5 block border-t border-current/20 pt-1.5 text-[13px] italic opacity-90">
                  {translations[id]}
                </span>
              )}
              <time className="chat-hora">{time}</time>
            </div>
            {content && !mine && (
              <button
                onClick={() => doTranslate(id, content)}
                title={translations[id] ? "Ocultar tradução" : "Traduzir"}
                aria-label={translations[id] ? "Ocultar tradução" : "Traduzir"}
                className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-muted-foreground transition hover:bg-secondary hover:text-primary focus-visible:opacity-100 group-hover:opacity-100 ${translations[id] ? "text-primary" : "lg:opacity-0"}`}
              >
                {translating === id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Languages className="h-3.5 w-3.5" />}
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  const vp = viewProfile ? profiles[viewProfile] : null;

  const list: {
    id: string;
    userId: string;
    content: string | null;
    createdAt: string;
    attachment: Attachment;
  }[] =
    tab === "dms"
      ? thread.map((d) => ({
          id: d.id,
          userId: d.sender_id,
          content: d.content,
          createdAt: d.created_at,
          attachment: d,
        }))
      : messages.map((m) => ({
          id: m.id,
          userId: m.user_id,
          content: m.content,
          createdAt: m.created_at,
          attachment: m,
        }));

  return (
    <>
      <button
        onClick={() => setOpen((v) => !v)}
        className="fixed bottom-24 right-4 z-50 grid h-14 w-14 place-items-center rounded-2xl bg-primary lg:bottom-5 lg:right-5 text-primary-foreground shadow-glow transition hover:scale-105 active:scale-95"
        aria-label="Abrir chat"
      >
        {open ? <X className="h-6 w-6" /> : <MessageCircle className="h-6 w-6" />}
        {online.length > 0 && !open && (
          <span className="absolute -right-1 -top-1 grid h-[22px] min-w-[22px] place-items-center rounded-full border-2 border-background bg-emerald-500 px-1 text-[10px] font-bold text-white">
            {online.length}
          </span>
        )}
        {!open && unread + dmUnreadTotal > 0 && (
          <span className="absolute -bottom-1 -left-1 grid h-[22px] min-w-[22px] place-items-center rounded-full border-2 border-background bg-destructive px-1 text-[10px] font-bold text-white">
            {unread + dmUnreadTotal}
          </span>
        )}
      </button>

      {open && (
        <div className="panel fixed bottom-40 right-4 z-50 flex h-[70vh] lg:bottom-24 lg:right-5 lg:h-[78vh] max-h-[640px] w-[calc(100vw-2.5rem)] flex-col overflow-hidden rounded-2xl border border-border/70 shadow-2xl backdrop-blur-md sm:w-[26rem]">
          {/* header */}
          <div className="flex items-center gap-2 border-b border-border/60 bg-gradient-to-r from-primary/15 via-transparent to-transparent px-3 py-2.5">
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-primary/20 text-primary">
              <Hash className="h-4 w-4" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate font-display text-sm gold-text">
                {tab === "dms" && dmWith
                  ? profiles[dmWith]?.nome ?? "Privado"
                  : tab === "dms"
                    ? "Mensagens privadas"
                    : "Chat da Guilda"}
              </p>
              <p className="flex items-center gap-1 text-[10px] text-muted-foreground">
                <Circle className="h-2 w-2 fill-emerald-500 text-emerald-500" />
                {online.length} online
              </p>
            </div>
            <button
              onClick={() => setOpen(false)}
              className="grid h-8 w-8 place-items-center rounded-lg text-muted-foreground hover:bg-secondary hover:text-foreground"
              aria-label="Fechar"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* tabs */}
          <div className="flex items-center gap-1 border-b border-border/60 px-2 py-1.5">
            {(
              [
                ["chat", "Global", MessageCircle],
                ["online", `Online ${online.length}`, Users2],
                ["offline", `Fora ${offlineProfiles.length}`, UserX],
                ["dms", "Privado", MessagesSquare],
              ] as const
            ).map(([key, label, Icon]) => (
              <button
                key={key}
                onClick={() => {
                  setTab(key);
                  if (key !== "dms") setDmWith(null);
                }}
                className={`relative flex flex-1 items-center justify-center gap-1 rounded-lg py-2 text-[11px] font-bold transition ${
                  tab === key
                    ? "bg-primary/15 text-primary"
                    : "text-muted-foreground hover:bg-secondary/60 hover:text-foreground"
                }`}
              >
                <Icon className="h-3.5 w-3.5" /> {label}
                {key === "dms" && dmUnreadTotal > 0 && (
                  <span className="grid h-4 min-w-4 place-items-center rounded-full bg-destructive px-1 text-[9px] font-bold text-white">
                    {dmUnreadTotal}
                  </span>
                )}
              </button>
            ))}
          </div>

          {vp && (
            <div className="border-b border-border/60 bg-secondary/40 p-3">
              <div className="flex items-start gap-3">
                <Avatar url={vp.avatar_url} nome={vp.nome} className="h-12 w-12" />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="truncate font-display text-base gold-text">{vp.nome}</span>
                    <RoleBadge role={topRole(vp.id)} compact />
                    {rolesOf(vp.id).map((cr) => (
                      <CustomRoleBadge key={cr.id} role={cr} compact />
                    ))}
                  </div>
                  {vp.classe && <div className="text-xs text-muted-foreground">{vp.classe}</div>}
                  {vp.bio && <p className="mt-1 text-xs text-foreground/80">{vp.bio}</p>}
                  <div className="mt-2 flex gap-2">
                    {vp.id !== user?.id && (
                      <button
                        onClick={() => {
                          setTab("dms");
                          setDmWith(vp.id);
                          setViewProfile(null);
                        }}
                        className="rounded-md bg-primary px-2.5 py-1 text-[11px] font-bold text-primary-foreground"
                      >
                        Conversar
                      </button>
                    )}
                    <button
                      onClick={() => setViewProfile(null)}
                      className="rounded-md border border-border px-2.5 py-1 text-[11px] font-semibold text-muted-foreground hover:text-foreground"
                    >
                      Fechar
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {tab === "online" || tab === "offline" ? (
            <>
              <div className="flex items-center gap-2 border-b border-border/60 px-3 py-2">
                <Search className="h-3.5 w-3.5 text-muted-foreground" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Buscar membro..."
                  className="flex-1 bg-transparent text-xs outline-none placeholder:text-muted-foreground"
                />
              </div>
              <div className="flex-1 overflow-y-auto p-2">
                <ul className="space-y-1">
                  {(tab === "online" ? onlineProfiles : offlineProfiles).map((p) => (
                    <li
                      key={p.id}
                      className="flex items-center gap-2 rounded-lg px-2 py-2 hover:bg-secondary/60"
                    >
                      <button
                        onClick={() => setViewProfile(p.id)}
                        className={`relative ${tab === "offline" ? "opacity-70" : ""}`}
                      >
                        <Avatar url={p.avatar_url} nome={p.nome} className="h-9 w-9" />
                        <Circle
                          className={`absolute -bottom-0.5 -right-0.5 h-3 w-3 ${
                            tab === "online"
                              ? "fill-emerald-500 text-emerald-500"
                              : "fill-muted-foreground text-muted-foreground"
                          }`}
                        />
                      </button>
                      <button
                        onClick={() => setViewProfile(p.id)}
                        className="min-w-0 flex-1 text-left"
                      >
                        <span className="flex items-center gap-1.5 text-sm font-semibold">
                          <span className="truncate">{p.nome}</span>
                          <RoleBadge role={topRole(p.id)} compact />
                          {rolesOf(p.id).map((cr) => (
                            <CustomRoleBadge key={cr.id} role={cr} compact />
                          ))}
                          {p.id === user?.id && (
                            <span className="text-[10px] text-muted-foreground">(você)</span>
                          )}
                        </span>
                        <span className="flex items-center gap-1 text-[10px] text-muted-foreground">
                          {tab === "online" ? (
                            p.classe ?? "Online agora"
                          ) : (
                            <>
                              <Clock className="h-3 w-3" /> visto {lastSeenLabel(p.last_seen_at)}
                            </>
                          )}
                        </span>
                      </button>
                      {p.id !== user?.id && (
                        <button
                          onClick={() => {
                            setTab("dms");
                            setDmWith(p.id);
                          }}
                          className="rounded-md border border-border px-2 py-1 text-[10px] font-bold hover:border-primary/60 hover:text-primary"
                        >
                          DM
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
                {(tab === "online" ? onlineProfiles : offlineProfiles).length === 0 && (
                  <p className="py-8 text-center text-xs italic text-muted-foreground">
                    Nenhum membro encontrado.
                  </p>
                )}
              </div>
            </>
          ) : tab === "dms" && !dmWith ? (
            <div className="flex-1 overflow-y-auto p-2">
              {threads.length === 0 && (
                <p className="py-8 text-center text-xs italic text-muted-foreground">
                  Nenhuma conversa privada. Abra a aba de membros e clique em DM.
                </p>
              )}
              <ul className="space-y-1">
                {threads.map((t) => {
                  const p = profiles[t.id];
                  return (
                    <li key={t.id}>
                      <button
                        onClick={() => setDmWith(t.id)}
                        className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left hover:bg-secondary/60"
                      >
                        <Avatar url={p?.avatar_url} nome={p?.nome ?? "?"} className="h-9 w-9" />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-semibold">
                            {p?.nome ?? "Jogador"}
                          </span>
                          <span className="block truncate text-[11px] text-muted-foreground">
                            {t.last.content ?? "📎 anexo"}
                          </span>
                        </span>
                        {t.unread > 0 && (
                          <span className="grid h-5 min-w-5 place-items-center rounded-full bg-destructive px-1 text-[10px] font-bold text-white">
                            {t.unread}
                          </span>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ) : (
            <>
              {tab === "dms" && dmWith && (
                <div className="flex items-center gap-2 border-b border-border/60 bg-secondary/30 px-2 py-2">
                  <button
                    onClick={() => setDmWith(null)}
                    className="grid h-7 w-7 place-items-center rounded-md text-muted-foreground hover:text-foreground"
                    aria-label="Voltar"
                  >
                    <ArrowLeft className="h-4 w-4" />
                  </button>
                  <Avatar
                    url={profiles[dmWith]?.avatar_url}
                    nome={profiles[dmWith]?.nome ?? "?"}
                    className="h-6 w-6"
                    textClass="text-[10px]"
                  />
                  <span className="truncate text-sm font-semibold">
                    {profiles[dmWith]?.nome ?? "Jogador"}
                  </span>
                </div>
              )}
              <div
                ref={scrollRef}
                onLoadCapture={() => {
                  // imagem que carrega depois empurra a conversa: volta para o fim se já estava perto dele
                  const el = scrollRef.current;
                  if (el && el.scrollHeight - el.scrollTop - el.clientHeight < 400) el.scrollTop = el.scrollHeight;
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOver(true);
                }}
                onDragLeave={() => setDragOver(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragOver(false);
                  const f = e.dataTransfer.files?.[0];
                  if (f) setFile(f);
                }}
                className={`relative flex-1 overflow-y-auto px-1 py-3 ${
                  dragOver ? "ring-2 ring-inset ring-primary/70" : ""
                }`}
              >
                {list.length === 0 && (
                  <p className="py-10 text-center text-xs italic text-muted-foreground">
                    Nenhuma mensagem ainda. Diga oi!
                  </p>
                )}
                {list.map((m, i) => {
                  const junto = (x: typeof m | undefined, y: typeof m | undefined) =>
                    !!x &&
                    !!y &&
                    x.userId === y.userId &&
                    dayLabel(x.createdAt) === dayLabel(y.createdAt) &&
                    new Date(y.createdAt).getTime() - new Date(x.createdAt).getTime() < 5 * 60_000;
                  const prev = list[i - 1];
                  return (
                    <div key={m.id}>
                      {(!prev || dayLabel(prev.createdAt) !== dayLabel(m.createdAt)) && (
                        <div className="mb-1 mt-4 flex justify-center">
                          <span className="rounded-full bg-secondary px-3 py-1 text-[11px] font-medium text-muted-foreground">
                            {dayLabel(m.createdAt)}
                          </span>
                        </div>
                      )}
                      {mensagem({ ...m, primeira: !junto(prev, m), ultima: !junto(m, list[i + 1]) })}
                    </div>
                  );
                })}
                {dragOver && (
                  <div className="pointer-events-none absolute inset-0 grid place-items-center bg-background/70 text-xs font-bold text-primary">
                    Solte o arquivo para anexar
                  </div>
                )}
              </div>

              {typingNames.length > 0 && (
                <div className="px-3 pb-1 text-[10px] italic text-muted-foreground">
                  {typingNames.slice(0, 3).join(", ")} está digitando...
                </div>
              )}

              {file && (
                <div className="mx-2 mb-1 flex items-center gap-2 rounded-lg border border-border/60 bg-secondary/50 px-2 py-1.5">
                  {file.type.startsWith("image/") ? (
                    <img
                      src={URL.createObjectURL(file)}
                      alt=""
                      className="h-9 w-9 rounded-md object-cover"
                    />
                  ) : (
                    <Paperclip className="h-4 w-4 text-primary" />
                  )}
                  <span className="min-w-0 flex-1 truncate text-[11px] font-semibold">
                    {file.name}
                  </span>
                  <button
                    onClick={() => setFile(null)}
                    className="text-muted-foreground hover:text-destructive"
                    aria-label="Remover anexo"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  send();
                }}
                className="relative m-3 flex items-end gap-1 rounded-3xl border border-border/70 bg-input/70 px-2 py-1.5 focus-within:border-primary/70"
              >
                <input
                  ref={fileRef}
                  type="file"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) setFile(f);
                    e.target.value = "";
                  }}
                />
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-muted-foreground hover:bg-secondary hover:text-primary"
                  title="Anexar arquivo"
                >
                  <Paperclip className="h-4 w-4" />
                </button>
                <textarea
                  value={input}
                  rows={1}
                  onChange={(e) => {
                    setInput(e.target.value);
                    notifyTyping();
                  }}
                  onPaste={(e) => {
                    const f = e.clipboardData.files?.[0];
                    if (f) {
                      e.preventDefault();
                      setFile(f);
                    }
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      send();
                    }
                  }}
                  maxLength={1000}
                  placeholder={
                    tab === "dms" && dmWith ? "Mensagem privada..." : "Escreva uma mensagem..."
                  }
                  className="max-h-24 min-h-8 flex-1 resize-none bg-transparent py-1.5 text-sm outline-none placeholder:text-muted-foreground"
                />
                <button
                  type="button"
                  onClick={() => setEmojiOpen((v) => !v)}
                  className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-muted-foreground hover:bg-secondary hover:text-primary"
                  title="Emojis"
                >
                  <Smile className="h-4 w-4" />
                </button>
                <button
                  type="submit"
                  disabled={(!input.trim() && !file) || uploading}
                  className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground transition hover:brightness-110 disabled:opacity-40"
                >
                  {uploading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                </button>

                {emojiOpen && (
                  <div className="absolute bottom-12 right-0 z-10 grid w-56 grid-cols-8 gap-1 rounded-xl border border-border/70 bg-popover p-2 shadow-2xl">
                    {EMOJIS.map((e) => (
                      <button
                        key={e}
                        type="button"
                        onClick={() => {
                          setInput((v) => v + e);
                          setEmojiOpen(false);
                        }}
                        className="grid h-6 place-items-center rounded hover:bg-secondary"
                      >
                        {e}
                      </button>
                    ))}
                  </div>
                )}
              </form>
            </>
          )}
        </div>
      )}
    </>
  );
}
