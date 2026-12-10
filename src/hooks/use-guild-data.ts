import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export type GuildKill = {
  id: string;
  boss_key: string;
  spawn_time: string;
  kill_date: string;
  user_id: string;
  created_at: string;
};

export type GuildProfile = {
  id: string;
  nome: string;
  avatar_url: string | null;
  classe: string | null;
  last_seen_at: string | null;
  created_at: string;
};

/** Todas as marcações e perfis da guilda, com atualização ao vivo. */
export function useGuildData() {
  const [kills, setKills] = useState<GuildKill[]>([]);
  const [profiles, setProfiles] = useState<Record<string, GuildProfile>>({});
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let alive = true;
    Promise.all([
      supabase.from("boss_kills").select("id,boss_key,spawn_time,kill_date,user_id,created_at"),
      supabase.from("profiles").select("id,nome,avatar_url,classe,last_seen_at,created_at"),
    ]).then(([k, p]) => {
      if (!alive) return;
      setKills((k.data as GuildKill[]) ?? []);
      const map: Record<string, GuildProfile> = {};
      for (const row of (p.data as GuildProfile[]) ?? []) map[row.id] = row;
      setProfiles(map);
      setLoaded(true);
    });
    const ch = supabase
      .channel(`guild-data-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "boss_kills" }, (payload) => {
        setKills((prev) => {
          if (payload.eventType === "INSERT") return [...prev, payload.new as GuildKill];
          if (payload.eventType === "DELETE") return prev.filter((x) => x.id !== (payload.old as GuildKill).id);
          return prev;
        });
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "profiles" }, (payload) => {
        const row = payload.new as GuildProfile;
        if (row?.id) setProfiles((prev) => ({ ...prev, [row.id]: { ...prev[row.id], ...row, avatar_url: row.avatar_url || prev[row.id]?.avatar_url || null } }));
      })
      .subscribe();
    return () => {
      alive = false;
      supabase.removeChannel(ch);
    };
  }, []);

  return { kills, profiles, loaded };
}
