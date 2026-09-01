import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";

export const REACTION_EMOJIS = ["⚔️", "🔥", "💀", "👑", "🧿", "🩸"] as const;

export type Reaction = { id: string; boss_key: string; emoji: string; user_id: string };
export type Invocation = {
  id: string;
  boss_key: string;
  region: string;
  note: string | null;
  user_id: string;
  created_at: string;
};

export function useBossSocial(region: string) {
  const { user } = useAuth();
  const [reactions, setReactions] = useState<Reaction[]>([]);
  const [invocations, setInvocations] = useState<Invocation[]>([]);

  const load = useCallback(async () => {
    const [{ data: r }, { data: i }] = await Promise.all([
      supabase.from("boss_reactions").select("id,boss_key,emoji,user_id"),
      supabase
        .from("boss_invocations")
        .select("id,boss_key,region,note,user_id,created_at")
        .order("created_at", { ascending: false }),
    ]);
    setReactions((r as Reaction[]) ?? []);
    setInvocations((i as Invocation[]) ?? []);
  }, []);

  useEffect(() => {
    load();
    const ch = supabase
      .channel(`boss-social-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "boss_reactions" }, () => load())
      .on("postgres_changes", { event: "*", schema: "public", table: "boss_invocations" }, () => load());
    ch.subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [load]);

  const toggleReaction = useCallback(
    async (bossKey: string, emoji: string) => {
      if (!user) return;
      const mine = reactions.find(
        (r) => r.boss_key === bossKey && r.emoji === emoji && r.user_id === user.id,
      );
      if (mine) await supabase.from("boss_reactions").delete().eq("id", mine.id);
      else
        await supabase
          .from("boss_reactions")
          .insert({ boss_key: bossKey, emoji, user_id: user.id });
    },
    [reactions, user],
  );

  const toggleInvocation = useCallback(
    async (bossKey: string, note?: string) => {
      if (!user) return;
      const mine = invocations.find((i) => i.boss_key === bossKey && i.user_id === user.id);
      if (mine) await supabase.from("boss_invocations").delete().eq("id", mine.id);
      else
        await supabase.from("boss_invocations").insert({
          boss_key: bossKey,
          region,
          note: note?.trim() || null,
          user_id: user.id,
        });
    },
    [invocations, region, user],
  );

  const removeInvocation = useCallback(async (id: string) => {
    await supabase.from("boss_invocations").delete().eq("id", id);
  }, []);

  return { reactions, invocations, toggleReaction, toggleInvocation, removeInvocation };
}
