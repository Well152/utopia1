import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { Search, Sparkles, Trash2, Users2, Check } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { useRoles } from "@/hooks/use-roles";
import { useRegion } from "@/hooks/use-region";
import { useBossSocial, REACTION_EMOJIS } from "@/hooks/use-boss-social";
import { WEEKLY_BOSSES, WEEKLY_GROUPS } from "@/data/weekly-bosses";
import { Avatar } from "@/components/Avatar";
import { useI18n } from "@/lib/i18n";

export const Route = createFileRoute("/_app/invocacao")({
  head: () => ({
    meta: [
      { title: "Bosses de Invocação — Weekly Boss Mir4" },
      {
        name: "description",
        content:
          "Veja quem tem cada invocação de weekly boss do Mir4, reaja e organize o grupo por mundo e camada.",
      },
      { property: "og:title", content: "Bosses de Invocação — Weekly Boss Mir4" },
      {
        property: "og:description",
        content: "Marque suas invocações de weekly boss e descubra quem do grupo tem cada boss.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: InvocacaoPage,
});

type Prof = { id: string; nome: string; avatar_url: string | null };

function InvocacaoPage() {
  const { user } = useAuth();
  const { meIsAdmin } = useRoles();
  const { region } = useRegion();
  const { t } = useI18n();
  const { reactions, invocations, toggleReaction, toggleInvocation, removeInvocation } =
    useBossSocial(region);

  const [profiles, setProfiles] = useState<Record<string, Prof>>({});
  const [q, setQ] = useState("");
  const [mineOnly, setMineOnly] = useState(false);
  const [openKey, setOpenKey] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    const loadProfiles = () =>
      supabase.from("profiles").select("id,nome,avatar_url").then(({ data }) => {
        const map: Record<string, Prof> = {};
        for (const p of (data as Prof[]) ?? []) map[p.id] = p;
        if (alive) setProfiles(map);
      });
    loadProfiles();
    const channel = supabase
      .channel(`invocation-profiles-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "profiles" }, (payload) => {
        const row = payload.new as Partial<Prof>;
        if (payload.eventType === "DELETE" || !row?.id) return;
        const id = row.id;
        setProfiles((prev) => ({ ...prev, [id]: { ...prev[id], ...row, avatar_url: row.avatar_url || prev[id]?.avatar_url || null } as Prof }));
      })
      .subscribe();
    return () => {
      alive = false;
      supabase.removeChannel(channel);
    };
  }, []);

  const mineCount = useMemo(
    () => invocations.filter((i) => i.user_id === user?.id).length,
    [invocations, user],
  );

  const list = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return WEEKLY_BOSSES.filter((b) => {
      if (needle && !`${b.boss} ${b.area} ${b.grupo}`.toLowerCase().includes(needle)) return false;
      if (mineOnly && !invocations.some((i) => i.boss_key === b.key && i.user_id === user?.id))
        return false;
      return true;
    });
  }, [q, mineOnly, invocations, user]);

  const totalPlayers = new Set(invocations.map((i) => i.user_id)).size;

  return (
    <main className="mx-auto max-w-7xl px-4 py-6">
      <section className="panel relative overflow-hidden p-5">
        <div className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-primary/20 blur-3xl" />
        <div className="relative flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl gold-text">{t("invoc.title")}</h1>
            <p className="mt-1 text-sm text-muted-foreground">{t("invoc.subtitle")}</p>
          </div>
          <div className="flex gap-3">
            <div className="rounded-lg border border-border/60 bg-secondary/40 px-4 py-2 text-center">
              <div className="font-display text-xl text-primary">{mineCount}</div>
              <div className="text-[10px] uppercase tracking-wider text-muted-foreground">
                {t("invoc.mine")}
              </div>
            </div>
            <div className="rounded-lg border border-border/60 bg-secondary/40 px-4 py-2 text-center">
              <div className="font-display text-xl">{totalPlayers}</div>
              <div className="text-[10px] uppercase tracking-wider text-muted-foreground">
                {t("invoc.players")}
              </div>
            </div>
          </div>
        </div>

        <div className="relative mt-4 flex flex-wrap items-center gap-2">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={t("invoc.search")}
              className="w-full rounded-md border border-border bg-input py-2 pl-9 pr-3 text-sm outline-none focus:border-primary"
            />
          </div>
          <button
            onClick={() => setMineOnly((v) => !v)}
            className={`btn btn-sm ${mineOnly ? "btn-primary" : "btn-ghost"}`}
          >
            <Check className="h-3.5 w-3.5" />
            {t("invoc.mineOnly")}
          </button>
        </div>
      </section>

      {list.length === 0 && (
        <p className="mt-6 text-center text-sm italic text-muted-foreground">{t("invoc.empty")}</p>
      )}

      {WEEKLY_GROUPS.map((grupo) => {
        const rows = list.filter((b) => b.grupo === grupo);
        if (rows.length === 0) return null;
        return (
          <section key={grupo} className="mt-6">
            <h2 className="mb-2 flex items-center gap-2 font-display text-lg">
              <span className="h-4 w-1 rounded-full bg-primary" />
              {grupo}
            </h2>
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {rows.map((b) => {
                const invs = invocations.filter((i) => i.boss_key === b.key);
                const reacts = reactions.filter((r) => r.boss_key === b.key);
                const mine = invs.some((i) => i.user_id === user?.id);
                const open = openKey === b.key;
                return (
                  <article
                    key={b.key}
                    className={`panel p-3 transition ${mine ? "border-primary/60 shadow-glow" : ""}`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="truncate font-display text-base">{b.boss}</h3>
                        <p className="truncate text-xs text-muted-foreground">
                          {t("invoc.area")}: {b.area}
                        </p>
                      </div>
                      <button
                        onClick={() => toggleInvocation(b.key)}
                        className={`btn btn-sm shrink-0 ${mine ? "btn-primary" : ""}`}
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                        {t("invoc.iHave")}
                      </button>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-border/60 pt-3">
                      {REACTION_EMOJIS.map((emoji) => {
                        const l = reacts.filter((r) => r.emoji === emoji);
                        const active = l.some((r) => r.user_id === user?.id);
                        return (
                          <button
                            key={emoji}
                            onClick={() => toggleReaction(b.key, emoji)}
                            title={l.map((r) => profiles[r.user_id]?.nome ?? "?").join(", ")}
                            className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs transition ${
                              active
                                ? "border-primary/70 bg-primary/15 text-primary"
                                : "border-border bg-secondary/50 text-muted-foreground hover:border-primary/40"
                            }`}
                          >
                            <span>{emoji}</span>
                            {l.length > 0 && <span className="font-bold">{l.length}</span>}
                          </button>
                        );
                      })}
                      {invs.length > 0 && (
                        <button
                          onClick={() => setOpenKey(open ? null : b.key)}
                          className="ml-auto inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
                        >
                          <Users2 className="h-3.5 w-3.5" />
                          {invs.length}
                        </button>
                      )}
                    </div>

                    {open && (
                      <ul className="mt-2 space-y-1.5">
                        {invs.map((i) => {
                          const p = profiles[i.user_id];
                          return (
                            <li
                              key={i.id}
                              className="flex items-center gap-2 rounded-md bg-secondary/50 px-2 py-1.5 text-xs"
                            >
                              <Avatar
                                url={p?.avatar_url}
                                nome={p?.nome ?? "?"}
                                className="h-6 w-6"
                                textClass="text-[10px]"
                              />
                              <span className="min-w-0 flex-1 truncate font-semibold">
                                {p?.nome ?? "Jogador"}
                              </span>
                              <span className="chip !text-[10px]">{i.region}</span>
                              {(i.user_id === user?.id || meIsAdmin) && (
                                <button
                                  onClick={() => removeInvocation(i.id)}
                                  className="grid h-6 w-6 place-items-center rounded-md text-muted-foreground transition hover:bg-destructive/10 hover:text-destructive"
                                  aria-label="Remover"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </article>
                );
              })}
            </div>
          </section>
        );
      })}
    </main>
  );
}
