import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { BOSSES, type Boss } from "@/data/bosses";

export type BossOverride = {
  boss_key: string;
  nome: string | null;
  spawns: string[] | null;
  spawns_by_region: Record<string, string[]> | null;
  hidden: boolean;
};

const COLS = "boss_key,nome,spawns,spawns_by_region,hidden";

/** Horários efetivos de um boss para um fuso: por fuso → geral → base. */
export function spawnsFor(b: Boss, o: BossOverride | undefined, region?: string): string[] {
  const byRegion = region ? o?.spawns_by_region?.[region] : undefined;
  if (byRegion && byRegion.length > 0) return byRegion;
  if (o?.spawns && o.spawns.length > 0) return o.spawns;
  return b.spawns;
}

/** Bosses do arquivo base + ajustes feitos pelos admins (nome, horários por fuso, oculto). */
export function useBosses(region?: string) {
  const [overrides, setOverrides] = useState<Record<string, BossOverride>>({});
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let alive = true;
    function apply(rows: BossOverride[]) {
      const map: Record<string, BossOverride> = {};
      for (const r of rows) map[r.boss_key] = r;
      if (alive) setOverrides(map);
    }
    supabase
      .from("boss_overrides")
      .select(COLS)
      .then(({ data }) => {
        apply((data as BossOverride[]) ?? []);
        if (alive) setLoaded(true);
      });

    const ch = supabase
      .channel(`boss-overrides-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "boss_overrides" }, () => {
        supabase
          .from("boss_overrides")
          .select(COLS)
          .then(({ data }) => apply((data as BossOverride[]) ?? []));
      })
      .subscribe();
    return () => {
      alive = false;
      supabase.removeChannel(ch);
    };
  }, []);

  const bosses = useMemo<Boss[]>(() => {
    return BOSSES.filter((b) => !overrides[b.key]?.hidden).map((b) => {
      const o = overrides[b.key];
      if (!o) return b;
      return {
        ...b,
        nome: o.nome?.trim() ? o.nome : b.nome,
        spawns: spawnsFor(b, o, region),
      };
    });
  }, [overrides, region]);

  return { bosses, overrides, loaded };
}
