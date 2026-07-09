import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";

export type AppRole = "owner" | "admin" | "gm" | "mod" | "vip" | "member";

export const ROLE_META: Record<
  AppRole,
  { label: string; short: string; className: string; rank: number }
> = {
  owner: {
    label: "Dono",
    short: "OWNER",
    className:
      "bg-gradient-to-r from-amber-400 to-yellow-600 text-black border-amber-300 shadow-[0_0_8px_rgba(251,191,36,0.5)]",
    rank: 100,
  },
  admin: {
    label: "Admin",
    short: "ADMIN",
    className: "bg-red-600 text-white border-red-400",
    rank: 90,
  },
  gm: {
    label: "Game Master",
    short: "GM",
    className: "bg-fuchsia-600 text-white border-fuchsia-400",
    rank: 80,
  },
  mod: {
    label: "Moderador",
    short: "MOD",
    className: "bg-sky-600 text-white border-sky-400",
    rank: 70,
  },
  vip: {
    label: "VIP",
    short: "VIP",
    className:
      "bg-gradient-to-r from-emerald-500 to-teal-500 text-white border-emerald-300",
    rank: 60,
  },
  member: {
    label: "Membro",
    short: "MEMBRO",
    className: "bg-secondary text-secondary-foreground border-border",
    rank: 10,
  },
};

export const ALL_ROLES: AppRole[] = ["owner", "admin", "gm", "mod", "vip", "member"];

export function topRole(roles: AppRole[] | undefined): AppRole | null {
  if (!roles || roles.length === 0) return null;
  return [...roles].sort((a, b) => ROLE_META[b].rank - ROLE_META[a].rank)[0];
}

type RolesMap = Record<string, AppRole[]>;

let cache: RolesMap | null = null;
const listeners = new Set<(m: RolesMap) => void>();

async function loadAll() {
  const { data } = await supabase.from("user_roles" as never).select("user_id,role");
  const map: RolesMap = {};
  for (const r of (data ?? []) as { user_id: string; role: AppRole }[]) {
    (map[r.user_id] ||= []).push(r.role);
  }
  cache = map;
  listeners.forEach((fn) => fn(map));
}

export function useAllRoles() {
  const [map, setMap] = useState<RolesMap>(cache ?? {});
  useEffect(() => {
    listeners.add(setMap);
    if (!cache) loadAll();
    const ch = supabase
      .channel("roles-live")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "user_roles" },
        () => loadAll(),
      )
      .subscribe();
    return () => {
      listeners.delete(setMap);
      supabase.removeChannel(ch);
    };
  }, []);
  return map;
}

export function useMyRoles() {
  const { user } = useAuth();
  const map = useAllRoles();
  return user ? map[user.id] ?? [] : [];
}

export function useIsAdmin() {
  const roles = useMyRoles();
  return roles.includes("owner") || roles.includes("admin");
}

export function useIsOwner() {
  const roles = useMyRoles();
  return roles.includes("owner");
}
