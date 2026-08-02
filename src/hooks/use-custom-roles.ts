import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export type CustomRole = {
  id: string;
  name: string;
  color: string;
  icon: string;
  priority: number;
};

type Assignment = { user_id: string; role_id: string };

export function useCustomRoles() {
  const [customRoles, setCustomRoles] = useState<CustomRole[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      const [{ data: roles }, { data: asg }] = await Promise.all([
        supabase.from("custom_roles").select("id,name,color,icon,priority").order("priority"),
        supabase.from("user_role_assignments").select("user_id,role_id"),
      ]);
      if (!active) return;
      setCustomRoles((roles as CustomRole[]) ?? []);
      setAssignments((asg as Assignment[]) ?? []);
      setLoaded(true);
    }
    load();
    const ch = supabase
      .channel(`custom-roles-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "custom_roles" }, () => load())
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "user_role_assignments" },
        () => load(),
      );
    ch.subscribe();
    return () => {
      active = false;
      supabase.removeChannel(ch);
    };
  }, []);

  const rolesOf = (uid?: string | null): CustomRole[] => {
    if (!uid) return [];
    const ids = assignments.filter((a) => a.user_id === uid).map((a) => a.role_id);
    return customRoles.filter((r) => ids.includes(r.id)).sort((a, b) => a.priority - b.priority);
  };

  return { customRoles, assignments, loaded, rolesOf };
}
