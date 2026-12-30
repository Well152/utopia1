import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

/** Fuso base dos horários cadastrados (servidor SA / Brasília = UTC-3). */
export const BASE_OFFSET = -3;

export type RegionKey = string;

export type Region = { key: RegionKey; label: string; offset: number; flag: string };

export const REGIONS: Region[] = [
  { key: "SA", label: "SA (UTC-3)", offset: -3, flag: "🇧🇷" },
  { key: "NA", label: "NA (UTC-4)", offset: -4, flag: "🇺🇸" },
  { key: "EU", label: "EU (UTC+2)", offset: 2, flag: "🇪🇺" },
  { key: "ASIA", label: "ASIA (UTC+8)", offset: 8, flag: "🇰🇷" },
  { key: "INMENA", label: "INMENA (UTC+6)", offset: 6, flag: "🇦🇪" },
];

/** Offsets vivos (podem ser ajustados pelos admins no banco). */
const OFFSETS: Record<string, number> = Object.fromEntries(
  REGIONS.map((r) => [r.key, r.offset]),
);

export function setRegionOffsets(list: Region[]) {
  for (const r of list) OFFSETS[r.key] = r.offset;
}

export function regionOffset(region: RegionKey) {
  return OFFSETS[region] ?? BASE_OFFSET;
}

/** Minutos a somar para converter um horário do fuso base para a região. */
export function regionShift(region: RegionKey) {
  return (regionOffset(region) - BASE_OFFSET) * 60;
}


/** Minutos desde a meia-noite no fuso da região (baseado em UTC + offset fixo). */
export function nowMinutesInRegion(region: RegionKey) {
  const d = new Date();
  const utc = d.getUTCHours() * 60 + d.getUTCMinutes();
  return ((utc + regionOffset(region) * 60) % 1440 + 1440) % 1440;
}

/** Segundos desde a meia-noite no fuso da região — usado no relógio do servidor. */
export function nowSecondsInRegion(region: RegionKey) {
  const d = new Date();
  const utc = d.getUTCHours() * 3600 + d.getUTCMinutes() * 60 + d.getUTCSeconds();
  return ((utc + regionOffset(region) * 3600) % 86400 + 86400) % 86400;
}

export function formatClock(totalSeconds: number) {
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = totalSeconds % 60;
  return [h, m, s].map((n) => String(n).padStart(2, "0")).join(":");
}

/** Formata um horário base (minutos) no fuso destino: "10:30". */
export function formatMinutes24(baseMinutes: number, shift: number) {
  const m = ((baseMinutes + shift) % 1440 + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
}

/** Mantido por compatibilidade — formato 12h. */
export function formatMinutes(baseMinutes: number, shift: number) {
  const m = ((baseMinutes + shift) % 1440 + 1440) % 1440;
  const h24 = Math.floor(m / 60);
  const mm = String(m % 60).padStart(2, "0");
  const ampm = h24 >= 12 ? "PM" : "AM";
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${String(h12).padStart(2, "0")}:${mm} ${ampm}`;
}

/** "00h 14m" */
export function formatCountdown(minutes: number) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${String(h).padStart(2, "0")}h ${String(m).padStart(2, "0")}m`;
}

const KEY = "bt-region";

export function useRegion() {
  const [region, setRegionState] = useState<RegionKey>("SA");
  const [regions, setRegions] = useState<Region[]>(REGIONS);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const saved = localStorage.getItem(KEY);
    if (saved) setRegionState(saved);
  }, []);

  useEffect(() => {
    let alive = true;
    function load() {
      supabase
        .from("region_settings")
        .select("key,label,utc_offset,flag,sort,enabled")
        .order("sort")
        .then(({ data }) => {
          if (!alive || !data || data.length === 0) return;
          const list: Region[] = data
            .filter((r) => r.enabled)
            .map((r) => ({ key: r.key, label: r.label, offset: r.utc_offset, flag: r.flag }));
          setRegionOffsets(
            data.map((r) => ({ key: r.key, label: r.label, offset: r.utc_offset, flag: r.flag })),
          );
          setRegions(list);
          setTick((t) => t + 1);
        });
    }
    load();
    const ch = supabase
      .channel(`regions-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "region_settings" }, load)
      .subscribe();
    // garantia extra: ao voltar para a aba, relê os fusos (caso o realtime tenha caído)
    const onVis = () => { if (document.visibilityState === "visible") load(); };
    document.addEventListener("visibilitychange", onVis);
    const every = setInterval(load, 30 * 60_000);
    return () => {
      alive = false;
      document.removeEventListener("visibilitychange", onVis);
      clearInterval(every);
      supabase.removeChannel(ch);
    };
  }, []);

  const setRegion = useCallback((r: RegionKey) => {
    setRegionState(r);
    localStorage.setItem(KEY, r);
  }, []);

  const shift = regionShift(region);
  return { region, setRegion, shift, regions, tick };
}

