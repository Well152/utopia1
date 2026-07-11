import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";

export type AppRole = "owner" | "admin" | "gm" | "mod" | "vip" | "member";

export function useRoles() {
  const { user } = useAuth();
  const [roles, setRoles] = useState<Record<string, AppRole[]>>({});
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      const { data } = await supabase.from("user_roles").select("user_id,role");
      if (!active) return;
      const map: Record<string, AppRole[]> = {};
      for (const r of (data ?? []) as { user_id: string; role: AppRole }[]) {
        (map[r.user_id] ||= []).push(r.role);
      }
      setRoles(map);
      setLoaded(true);
    }
    load();
    const ch = supabase
      .channel(`roles-live-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "user_roles" }, () => load());
    ch.subscribe();
    return () => {
      active = false;
      supabase.removeChannel(ch);
    };
  }, []);

  const isAdmin = (uid?: string | null) => {
    if (!uid) return false;
    const rs = roles[uid] ?? [];
    return rs.includes("admin") || rs.includes("owner");
  };
  const topRole = (uid?: string | null): AppRole | null => {
    if (!uid) return null;
    const order: AppRole[] = ["owner", "admin", "gm", "mod", "vip", "member"];
    const rs = roles[uid] ?? [];
    return order.find((r) => rs.includes(r)) ?? null;
  };

  return { roles, loaded, isAdmin, topRole, meIsAdmin: isAdmin(user?.id) };
}
