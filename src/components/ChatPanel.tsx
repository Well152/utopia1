import { useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { MessageCircle, Users2, X, Send, Circle } from "lucide-react";
import { UserBadge } from "@/components/RoleBadge";

type Profile = { id: string; nome: string; avatar_url: string | null };
type Msg = { id: string; user_id: string; content: string; created_at: string };

export function ChatPanel() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<"online" | "chat">("chat");
  const [online, setOnline] = useState<string[]>([]);
  const [profiles, setProfiles] = useState<Record<string, Profile>>({});
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [unread, setUnread] = useState(0);
  const scrollRef = useRef<HTMLDivElement>(null);

  // profiles
  useEffect(() => {
    supabase
      .from("profiles")
      .select("id,nome,avatar_url")
      .then(({ data }) => {
        if (!data) return;
        const map: Record<string, Profile> = {};
        for (const p of data as Profile[]) map[p.id] = p;
        setProfiles(map);
      });
  }, []);

  // presence
  useEffect(() => {
    if (!user) return;
    const ch = supabase.channel("presence-guild", {
      config: { presence: { key: user.id } },
    });
    ch.on("presence", { event: "sync" }, () => {
      const state = ch.presenceState();
      setOnline(Object.keys(state));
    }).subscribe(async (status) => {
      if (status === "SUBSCRIBED") await ch.track({ online_at: new Date().toISOString() });
    });
    return () => {
      supabase.removeChannel(ch);
    };
  }, [user]);

  // messages + realtime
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
          const m = payload.new as Msg;
          setMessages((prev) => [...prev, m]);
          setUnread((u) => (open && tab === "chat" ? 0 : u + 1));
        },
      )
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (open && tab === "chat") {
      setUnread(0);
      requestAnimationFrame(() => {
        scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
      });
    }
  }, [open, tab, messages]);

  const onlineProfiles = useMemo(
    () =>
      online
        .map((id) => profiles[id] ?? { id, nome: "Jogador", avatar_url: null })
        .sort((a, b) => a.nome.localeCompare(b.nome)),
    [online, profiles],
  );

  async function send() {
    const content = input.trim();
    if (!content || !user) return;
    setInput("");
    const { error } = await supabase
      .from("chat_messages")
      .insert({ user_id: user.id, content });
    if (error) setInput(content);
  }

  return (
    <>
      <button
        onClick={() => setOpen((v) => !v)}
        className="fixed bottom-5 right-5 z-50 grid place-items-center h-14 w-14 rounded-full bg-primary text-primary-foreground shadow-glow hover:scale-105 transition"
        aria-label="Abrir chat"
      >
        <MessageCircle className="h-6 w-6" />
        {online.length > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[22px] h-[22px] px-1 rounded-full bg-emerald-500 text-white text-[10px] font-bold grid place-items-center border-2 border-background">
            {online.length}
          </span>
        )}
        {!open && unread > 0 && (
          <span className="absolute -bottom-1 -left-1 min-w-[22px] h-[22px] px-1 rounded-full bg-destructive text-white text-[10px] font-bold grid place-items-center border-2 border-background">
            {unread}
          </span>
        )}
      </button>

      {open && (
        <div className="fixed bottom-24 right-5 z-50 w-[calc(100vw-2.5rem)] sm:w-96 h-[70vh] max-h-[560px] panel flex flex-col overflow-hidden shadow-2xl">
          <div className="flex items-center border-b border-border/60">
            <button
              onClick={() => setTab("chat")}
              className={`flex-1 flex items-center justify-center gap-2 py-3 text-sm font-semibold transition ${
                tab === "chat" ? "text-primary border-b-2 border-primary" : "text-muted-foreground"
              }`}
            >
              <MessageCircle className="h-4 w-4" /> Chat
            </button>
            <button
              onClick={() => setTab("online")}
              className={`flex-1 flex items-center justify-center gap-2 py-3 text-sm font-semibold transition ${
                tab === "online"
                  ? "text-primary border-b-2 border-primary"
                  : "text-muted-foreground"
              }`}
            >
              <Users2 className="h-4 w-4" /> Online ({online.length})
            </button>
            <button
              onClick={() => setOpen(false)}
              className="px-3 py-3 text-muted-foreground hover:text-foreground"
              aria-label="Fechar"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {tab === "chat" ? (
            <>
              <div ref={scrollRef} className="flex-1 overflow-y-auto p-3 space-y-2">
                {messages.length === 0 && (
                  <p className="text-center text-xs text-muted-foreground italic py-8">
                    Nenhuma mensagem ainda. Diga oi!
                  </p>
                )}
                {messages.map((m) => {
                  const p = profiles[m.user_id];
                  const mine = m.user_id === user?.id;
                  const initials = (p?.nome ?? "?").slice(0, 2).toUpperCase();
                  const time = new Date(m.created_at).toLocaleTimeString("pt-BR", {
                    hour: "2-digit",
                    minute: "2-digit",
                  });
                  return (
                    <div
                      key={m.id}
                      className={`flex gap-2 ${mine ? "flex-row-reverse" : ""}`}
                    >
                      {p?.avatar_url ? (
                        <img
                          src={p.avatar_url}
                          alt=""
                          className="h-7 w-7 rounded-full object-cover shrink-0"
                        />
                      ) : (
                        <span className="grid place-items-center h-7 w-7 rounded-full bg-primary text-primary-foreground text-[10px] font-bold shrink-0">
                          {initials}
                        </span>
                      )}
                      <div className={`max-w-[75%] ${mine ? "text-right" : ""}`}>
                        <div className={`text-[10px] text-muted-foreground mb-0.5 flex items-center gap-1 ${mine ? "justify-end" : ""}`}>
                          <UserBadge userId={m.user_id} />
                          <span>{p?.nome ?? "Jogador"} · {time}</span>
                        </div>
                        <div
                          className={`inline-block px-3 py-1.5 rounded-lg text-sm break-words ${
                            mine
                              ? "bg-primary text-primary-foreground rounded-br-sm"
                              : "bg-secondary rounded-bl-sm"
                          }`}
                        >
                          {m.content}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  send();
                }}
                className="border-t border-border/60 p-2 flex items-center gap-2"
              >
                <input
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  maxLength={500}
                  placeholder="Escreva uma mensagem..."
                  className="flex-1 rounded-md border border-border bg-input px-3 py-2 text-sm outline-none focus:border-primary"
                />
                <button
                  type="submit"
                  disabled={!input.trim()}
                  className="grid place-items-center h-9 w-9 rounded-md bg-primary text-primary-foreground disabled:opacity-40"
                >
                  <Send className="h-4 w-4" />
                </button>
              </form>
            </>
          ) : (
            <div className="flex-1 overflow-y-auto p-2">
              {onlineProfiles.length === 0 && (
                <p className="text-center text-xs text-muted-foreground italic py-8">
                  Ninguém online no momento.
                </p>
              )}
              <ul className="space-y-1">
                {onlineProfiles.map((p) => {
                  const initials = (p.nome ?? "?").slice(0, 2).toUpperCase();
                  return (
                    <li
                      key={p.id}
                      className="flex items-center gap-2 rounded-md px-2 py-2 hover:bg-secondary/60"
                    >
                      <div className="relative">
                        {p.avatar_url ? (
                          <img
                            src={p.avatar_url}
                            alt={p.nome}
                            className="h-8 w-8 rounded-full object-cover"
                          />
                        ) : (
                          <span className="grid place-items-center h-8 w-8 rounded-full bg-primary text-primary-foreground text-xs font-bold">
                            {initials}
                          </span>
                        )}
                        <Circle className="absolute -bottom-0.5 -right-0.5 h-3 w-3 fill-emerald-500 text-emerald-500" />
                      </div>
                      <span className="text-sm font-semibold flex-1 truncate flex items-center gap-1.5">
                        <UserBadge userId={p.id} />
                        <span className="truncate">{p.nome}</span>
                        {p.id === user?.id && (
                          <span className="text-[10px] text-muted-foreground">(você)</span>
                        )}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </div>
      )}
    </>
  );
}
