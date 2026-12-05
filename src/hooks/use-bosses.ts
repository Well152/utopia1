import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { BOSSES, type Boss } from "@/data/bosses";

export type BossOverride = {
  boss_key: string;
  nome: string | null;
  spawns: string[] | null;
  spawns_by_region: Record<string, string[]> | null;
  hidden: boolean;
  image_url?: string | null;
};

export type CustomBossRow = {
  id: string;
  boss_key: string;
  nome: string;
  mundo: string;
  camada: string;
  level: string;
  local: string;
  spawns: string[];
  spawns_by_region: Record<string, string[]> | null;
  hidden: boolean;
};

const COLS = "boss_key,nome,spawns,spawns_by_region,hidden,image_url";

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
  const [customBosses, setCustomBosses] = useState<CustomBossRow[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let alive = true;
    function apply(rows: BossOverride[]) {
      const map: Record<string, BossOverride> = {};
      for (const r of rows) map[r.boss_key] = r;
      if (alive) setOverrides(map);
    }
    function loadCustom() {
      return supabase
        .from("custom_bosses")
        .select("id,boss_key,nome,mundo,camada,level,local,spawns,spawns_by_region,hidden")
        .order("created_at")
        .then(({ data }) => {
          if (alive) setCustomBosses((data as CustomBossRow[]) ?? []);
        });
    }
    Promise.all([
      supabase.from("boss_overrides").select(COLS).then(({ data }) => apply((data as BossOverride[]) ?? [])),
      loadCustom(),
    ]).finally(() => {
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
      .on("postgres_changes", { event: "*", schema: "public", table: "custom_bosses" }, loadCustom)
      .subscribe();
    return () => {
      alive = false;
      supabase.removeChannel(ch);
    };
  }, []);

  const allBosses = useMemo<Boss[]>(() => {
    const base = BOSSES.map((b) => {
      const o = overrides[b.key];
      if (!o) return b;
      return {
        ...b,
        nome: o.nome?.trim() ? o.nome : b.nome,
        spawns: spawnsFor(b, o, region),
        image: o.image_url ?? undefined,
      };
    });
    const custom = customBosses.map((b) => ({
      key: b.boss_key,
      nome: b.nome,
      mundo: b.mundo,
      camada: b.camada,
      level: b.level,
      local: b.local,
      spawns: region && b.spawns_by_region?.[region]?.length
        ? b.spawns_by_region[region]
        : b.spawns,
    }));
    return [...base, ...custom];
  }, [overrides, customBosses, region]);

  const bosses = useMemo(
    () => allBosses.filter((boss) => {
      const custom = customBosses.find((row) => row.boss_key === boss.key);
      return custom ? !custom.hidden : !overrides[boss.key]?.hidden;
    }),
    [allBosses, customBosses, overrides],
  );

  return { bosses, allBosses, overrides, customBosses, loaded };
}
