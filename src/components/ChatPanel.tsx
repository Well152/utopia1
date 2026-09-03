import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import {
  ArrowLeft,
  Circle,
  Clock,
  Languages,
  Loader2,
  MessageCircle,
  MessagesSquare,
  Send,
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

type Profile = {
  id: string;
  nome: string;
  avatar_url: string | null;
  classe: string | null;
  bio: string | null;
  last_seen_at: string | null;
};
type Msg = { id: string; user_id: string; content: string; created_at: string };
type Dm = {
  id: string;
  sender_id: string;
  recipient_id: string;
  content: string;
  read_at: string | null;
  created_at: string;
};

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
  const scrollRef = useRef<HTMLDivElement>(null);

  // profiles
  useEffect(() => {
    let active = true;
    async function load() {
      const { data } = await supabase.from("profiles").select("id,nome,avatar_url,classe,bio,last_seen_at");
      if (!active || !data) return;
      const map: Record<string, Profile> = {};
      for (const p of data as Profile[]) map[p.id] = p;
      setProfiles(map);
    }
    load();
    const ch = supabase
      .channel(`chat-profiles-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "profiles" }, () => load());
    ch.subscribe();
    return () => {
      active = false;
      supabase.removeChannel(ch);
    };
  }, []);

  // presence
  useEffect(() => {
    if (!user) return;
    const ch = supabase.channel("presence-guild", { config: { presence: { key: user.id } } });
    ch.on("presence", { event: "sync" }, () => {
      setOnline(Object.keys(ch.presenceState()));
    }).subscribe(async (status) => {
      if (status === "SUBSCRIBED") await ch.track({ online_at: new Date().toISOString() });
    });
    return () => {
      supabase.removeChannel(ch);
    };
  }, [user]);

  // heartbeat: registra última vez visto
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
    const id = window.setInterval(ping, 60_000);
    return () => window.clearInterval(id);
  }, [user]);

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
      scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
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
        .sort((a, b) => a.nome.localeCompare(b.nome)),
    [online, profiles],
  );

  const offlineProfiles = useMemo(() => {
    const set = new Set(online);
    return Object.values(profiles)
      .filter((p) => !set.has(p.id))
      .sort((a, b) => (a.last_seen_at ?? "") < (b.last_seen_at ?? "") ? 1 : -1);
  }, [profiles, online]);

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

  async function send() {
    const content = input.trim();
    if (!content || !user) return;
    setInput("");
    const { error } =
      tab === "dms" && dmWith
        ? await supabase
            .from("direct_messages")
            .insert({ sender_id: user.id, recipient_id: dmWith, content })
        : await supabase.from("chat_messages").insert({ user_id: user.id, content });
    if (error) {
      setInput(content);
      toast.error(error.message);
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

  function Bubble({
    id,
    userId,
    content,
    createdAt,
  }: {
    id: string;
    userId: string;
    content: string;
    createdAt: string;
  }) {
    const p = profiles[userId];
    const mine = userId === user?.id;
    const time = new Date(createdAt).toLocaleTimeString("pt-BR", {
      hour: "2-digit",
      minute: "2-digit",
    });
    return (
      <div className={`flex gap-2 ${mine ? "flex-row-reverse" : ""}`}>
        <button onClick={() => setViewProfile(userId)} title="Ver perfil">
          <Avatar
            url={p?.avatar_url}
            nome={p?.nome ?? "?"}
            className="h-7 w-7"
            textClass="text-[10px]"
          />
        </button>
        <div className={`max-w-[75%] ${mine ? "text-right" : ""}`}>
          <div
            className={`mb-0.5 flex items-center gap-1 text-[10px] text-muted-foreground ${
              mine ? "justify-end" : ""
            }`}
          >
            <button
              onClick={() => setViewProfile(userId)}
              className="font-semibold hover:text-primary hover:underline"
            >
              {p?.nome ?? "Jogador"}
            </button>
            <RoleBadge role={topRole(userId)} />
            {rolesOf(userId).map((cr) => (
              <CustomRoleBadge key={cr.id} role={cr} />
            ))}
            <span>· {time}</span>
          </div>
          <div
            className={`inline-block break-words rounded-lg px-3 py-1.5 text-sm ${
              mine ? "rounded-br-sm bg-primary text-primary-foreground" : "rounded-bl-sm bg-secondary"
            }`}
          >
            {content}
          </div>
          {translations[id] && (
            <div className="mt-1 rounded-lg border border-primary/30 bg-primary/5 px-3 py-1.5 text-xs italic text-foreground/90">
              {translations[id]}
            </div>
          )}
          <button
            onClick={() => doTranslate(id, content)}
            className={`mt-0.5 inline-flex items-center gap-1 text-[10px] font-semibold text-muted-foreground hover:text-primary ${
              mine ? "justify-end" : ""
            }`}
          >
            {translating === id ? (
              <Loader2 className="h-3 w-3 animate-spin" />
            ) : (
              <Languages className="h-3 w-3" />
            )}
            {translations[id] ? "ocultar tradução" : "traduzir"}
          </button>
        </div>
      </div>
    );
  }

  const vp = viewProfile ? profiles[viewProfile] : null;

  return (
    <>
      <button
        onClick={() => setOpen((v) => !v)}
        className="fixed bottom-5 right-5 z-50 grid h-14 w-14 place-items-center rounded-full bg-primary text-primary-foreground shadow-glow transition hover:scale-105"
        aria-label="Abrir chat"
      >
        <MessageCircle className="h-6 w-6" />
        {online.length > 0 && (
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
        <div className="panel fixed bottom-24 right-5 z-50 flex h-[70vh] max-h-[560px] w-[calc(100vw-2.5rem)] flex-col overflow-hidden shadow-2xl sm:w-96">
          <div className="flex items-center border-b border-border/60">
            {(
              [
                ["chat", "Global", MessageCircle],
                ["online", `Online (${online.length})`, Users2],
                ["offline", `Offline (${offlineProfiles.length})`, UserX],
                ["dms", "Privado", MessagesSquare],
              ] as const
            ).map(([key, label, Icon]) => (
              <button
                key={key}
                onClick={() => {
                  setTab(key);
                  if (key !== "dms") setDmWith(null);
                }}
                className={`relative flex flex-1 items-center justify-center gap-1 py-3 text-[11px] font-semibold transition ${
                  tab === key ? "border-b-2 border-primary text-primary" : "text-muted-foreground"
                }`}
              >
                <Icon className="h-4 w-4" /> {label}
                {key === "dms" && dmUnreadTotal > 0 && (
                  <span className="grid h-4 min-w-4 place-items-center rounded-full bg-destructive px-1 text-[9px] font-bold text-white">
                    {dmUnreadTotal}
                  </span>
                )}
              </button>
            ))}
            <button
              onClick={() => setOpen(false)}
              className="px-3 py-3 text-muted-foreground hover:text-foreground"
              aria-label="Fechar"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {vp && (
            <div className="border-b border-border/60 bg-secondary/40 p-3">
              <div className="flex items-start gap-3">
                <Avatar url={vp.avatar_url} nome={vp.nome} className="h-12 w-12" />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-display text-base gold-text truncate">{vp.nome}</span>
                    <RoleBadge role={topRole(vp.id)} />
                    {rolesOf(vp.id).map((cr) => (
                      <CustomRoleBadge key={cr.id} role={cr} />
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

          {tab === "online" ? (
            <div className="flex-1 overflow-y-auto p-2">
              {onlineProfiles.length === 0 && (
                <p className="py-8 text-center text-xs italic text-muted-foreground">
                  Ninguém online no momento.
                </p>
              )}
              <ul className="space-y-1">
                {onlineProfiles.map((p) => (
                  <li
                    key={p.id}
                    className="flex items-center gap-2 rounded-md px-2 py-2 hover:bg-secondary/60"
                  >
                    <button onClick={() => setViewProfile(p.id)} className="relative">
                      <Avatar url={p.avatar_url} nome={p.nome} className="h-8 w-8" />
                      <Circle className="absolute -bottom-0.5 -right-0.5 h-3 w-3 fill-emerald-500 text-emerald-500" />
                    </button>
                    <button
                      onClick={() => setViewProfile(p.id)}
                      className="flex min-w-0 flex-1 items-center gap-1.5 text-left text-sm font-semibold"
                    >
                      <span className="truncate">{p.nome}</span>
                      <RoleBadge role={topRole(p.id)} />
                      {rolesOf(p.id).map((cr) => (
                        <CustomRoleBadge key={cr.id} role={cr} />
                      ))}
                      {p.id === user?.id && (
                        <span className="text-[10px] text-muted-foreground">(você)</span>
                      )}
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
            </div>
          ) : tab === "offline" ? (
            <div className="flex-1 overflow-y-auto p-2">
              {offlineProfiles.length === 0 && (
                <p className="py-8 text-center text-xs italic text-muted-foreground">
                  Todos estão online agora.
                </p>
              )}
              <ul className="space-y-1">
                {offlineProfiles.map((p) => (
                  <li
                    key={p.id}
                    className="flex items-center gap-2 rounded-md px-2 py-2 hover:bg-secondary/60"
                  >
                    <button onClick={() => setViewProfile(p.id)} className="relative opacity-70">
                      <Avatar url={p.avatar_url} nome={p.nome} className="h-8 w-8" />
                      <Circle className="absolute -bottom-0.5 -right-0.5 h-3 w-3 fill-muted-foreground text-muted-foreground" />
                    </button>
                    <button
                      onClick={() => setViewProfile(p.id)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <span className="flex items-center gap-1.5 text-sm font-semibold">
                        <span className="truncate">{p.nome}</span>
                        <RoleBadge role={topRole(p.id)} />
                        {rolesOf(p.id).map((cr) => (
                          <CustomRoleBadge key={cr.id} role={cr} />
                        ))}
                      </span>
                      <span className="flex items-center gap-1 text-[10px] text-muted-foreground">
                        <Clock className="h-3 w-3" /> visto {lastSeenLabel(p.last_seen_at)}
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
            </div>
          ) : tab === "dms" && !dmWith ? (
            <div className="flex-1 overflow-y-auto p-2">
              {threads.length === 0 && (
                <p className="py-8 text-center text-xs italic text-muted-foreground">
                  Nenhuma conversa privada. Abra a aba Online e clique em DM.
                </p>
              )}
              <ul className="space-y-1">
                {threads.map((t) => {
                  const p = profiles[t.id];
                  return (
                    <li key={t.id}>
                      <button
                        onClick={() => setDmWith(t.id)}
                        className="flex w-full items-center gap-2 rounded-md px-2 py-2 text-left hover:bg-secondary/60"
                      >
                        <Avatar
                          url={p?.avatar_url}
                          nome={p?.nome ?? "?"}
                          className="h-8 w-8"
                        />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-semibold">
                            {p?.nome ?? "Jogador"}
                          </span>
                          <span className="block truncate text-[11px] text-muted-foreground">
                            {t.last.content}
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
              <div ref={scrollRef} className="flex-1 space-y-2 overflow-y-auto p-3">
                {(tab === "dms" ? thread.length === 0 : messages.length === 0) && (
                  <p className="py-8 text-center text-xs italic text-muted-foreground">
                    Nenhuma mensagem ainda. Diga oi!
                  </p>
                )}
                {tab === "dms"
                  ? thread.map((d) => (
                      <Bubble
                        key={d.id}
                        id={d.id}
                        userId={d.sender_id}
                        content={d.content}
                        createdAt={d.created_at}
                      />
                    ))
                  : messages.map((m) => (
                      <Bubble
                        key={m.id}
                        id={m.id}
                        userId={m.user_id}
                        content={m.content}
                        createdAt={m.created_at}
                      />
                    ))}
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  send();
                }}
                className="flex items-center gap-2 border-t border-border/60 p-2"
              >
                <input
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  maxLength={500}
                  placeholder={
                    tab === "dms" && dmWith ? "Mensagem privada..." : "Escreva uma mensagem..."
                  }
                  className="flex-1 rounded-md border border-border bg-input px-3 py-2 text-sm outline-none focus:border-primary"
                />
                <button
                  type="submit"
                  disabled={!input.trim()}
                  className="grid h-9 w-9 place-items-center rounded-md bg-primary text-primary-foreground disabled:opacity-40"
                >
                  <Send className="h-4 w-4" />
                </button>
              </form>
            </>
          )}
        </div>
      )}
    </>
  );
}
