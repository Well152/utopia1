import { useCallback, useEffect, useState } from "react";

export const BASE_TZ = "America/Sao_Paulo";

export type RegionKey = "BR" | "NA" | "EU" | "ASIA" | "SEA" | "INMENA";

export const REGIONS: { key: RegionKey; label: string; tz: string; flag: string }[] = [
  { key: "BR", label: "BR / SA", tz: "America/Sao_Paulo", flag: "🇧🇷" },
  { key: "NA", label: "NA", tz: "America/Los_Angeles", flag: "🇺🇸" },
  { key: "EU", label: "EU", tz: "Europe/Berlin", flag: "🇪🇺" },
  { key: "ASIA", label: "ASIA", tz: "Asia/Seoul", flag: "🇰🇷" },
  { key: "SEA", label: "SEA", tz: "Asia/Singapore", flag: "🇸🇬" },
  { key: "INMENA", label: "IN/MENA", tz: "Asia/Dubai", flag: "🇦🇪" },
];

function tzOffsetMinutes(tz: string, d = new Date()) {
  const dtf = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    hour12: false,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
  const p: Record<string, string> = {};
  for (const part of dtf.formatToParts(d)) p[part.type] = part.value;
  const asUTC = Date.UTC(
    Number(p["year"]),
    Number(p["month"]) - 1,
    Number(p["day"]),
    Number(p["hour"]) === 24 ? 0 : Number(p["hour"]),
    Number(p["minute"]),
    Number(p["second"]),
  );
  return Math.round((asUTC - Math.floor(d.getTime() / 1000) * 1000) / 60000);
}

/** Minutos a somar para converter um horário do fuso base para a região. */
export function regionShift(region: RegionKey) {
  const tz = REGIONS.find((r) => r.key === region)?.tz ?? BASE_TZ;
  return tzOffsetMinutes(tz) - tzOffsetMinutes(BASE_TZ);
}

export function formatMinutes(baseMinutes: number, shift: number) {
  const m = ((baseMinutes + shift) % 1440 + 1440) % 1440;
  const h24 = Math.floor(m / 60);
  const mm = String(m % 60).padStart(2, "0");
  const ampm = h24 >= 12 ? "PM" : "AM";
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${String(h12).padStart(2, "0")}:${mm} ${ampm}`;
}

const KEY = "bt-region";

export function useRegion() {
  const [region, setRegionState] = useState<RegionKey>("BR");

  useEffect(() => {
    const saved = localStorage.getItem(KEY) as RegionKey | null;
    if (saved && REGIONS.some((r) => r.key === saved)) setRegionState(saved);
  }, []);

  const setRegion = useCallback((r: RegionKey) => {
    setRegionState(r);
    localStorage.setItem(KEY, r);
  }, []);

  const shift = regionShift(region);
  return { region, setRegion, shift, regions: REGIONS };
}
