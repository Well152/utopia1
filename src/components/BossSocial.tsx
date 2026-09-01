import { useState } from "react";
import { Sparkles, Trash2, Users2 } from "lucide-react";
import { Avatar } from "@/components/Avatar";
import { REACTION_EMOJIS, type Invocation, type Reaction } from "@/hooks/use-boss-social";

export type SocialProfile = { id: string; nome: string; avatar_url: string | null };

type Props = {
  bossKey: string;
  meId?: string | null;
  isAdmin?: boolean;
  reactions: Reaction[];
  invocations: Invocation[];
  profiles: Record<string, SocialProfile>;
  onToggleReaction: (bossKey: string, emoji: string) => void;
  onToggleInvocation: (bossKey: string) => void;
  onRemoveInvocation: (id: string) => void;
};

export function BossSocial({
  bossKey,
  meId,
  isAdmin,
  reactions,
  invocations,
  profiles,
  onToggleReaction,
  onToggleInvocation,
  onRemoveInvocation,
}: Props) {
  const [open, setOpen] = useState(false);
  const mine = invocations.some((i) => i.user_id === meId);

  return (
    <div className="mt-3 border-t border-border/60 pt-3">
      <div className="flex flex-wrap items-center gap-1.5">
        {REACTION_EMOJIS.map((emoji) => {
          const list = reactions.filter((r) => r.emoji === emoji);
          const active = list.some((r) => r.user_id === meId);
          return (
            <button
              key={emoji}
              onClick={() => onToggleReaction(bossKey, emoji)}
              title={list.map((r) => profiles[r.user_id]?.nome ?? "Jogador").join(", ") || "Reagir"}
              className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs transition ${
                active
                  ? "border-primary/70 bg-primary/15 text-primary"
                  : "border-border bg-secondary/50 text-muted-foreground hover:border-primary/40"
              }`}
            >
              <span>{emoji}</span>
              {list.length > 0 && <span className="font-bold">{list.length}</span>}
            </button>
          );
        })}

        <button
          onClick={() => onToggleInvocation(bossKey)}
          className={`ml-auto inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-bold transition ${
            mine
              ? "border-primary bg-primary/20 text-primary shadow-glow"
              : "border-border bg-secondary/60 hover:border-primary/60 hover:text-primary"
          }`}
          title={mine ? "Cancelar sua invocação" : "Tenho a invocação deste boss"}
        >
          <Sparkles className="h-3.5 w-3.5" />
          {mine ? "Tenho invocação" : "Invocação"}
        </button>
      </div>

      {invocations.length > 0 && (
        <>
          <button
            onClick={() => setOpen((o) => !o)}
            className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
          >
            <Users2 className="h-3.5 w-3.5" />
            {invocations.length} com invocação
          </button>
          {open && (
            <ul className="mt-2 space-y-1.5">
              {invocations.map((i) => {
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
                    {(i.user_id === meId || isAdmin) && (
                      <button
                        onClick={() => onRemoveInvocation(i.id)}
                        className="grid h-6 w-6 place-items-center rounded-md text-muted-foreground transition hover:bg-destructive/10 hover:text-destructive"
                        aria-label="Remover invocação"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}
    </div>
  );
}
