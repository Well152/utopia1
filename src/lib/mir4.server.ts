import type { Mir4Char, Mir4Profile } from "./mir4.functions";

const API = "https://mirkitapi.mir4collection.com";

const CLASS_BY_INDEX: Record<number, string> = {
  1: "warrior",
  2: "sorcerer",
  3: "taoist",
  4: "arbalist",
  5: "lancer",
  6: "darkist",
  7: "lionheart",
};

function classSlug(index: number) {
  return CLASS_BY_INDEX[index] ?? "unknown";
}

function classLabel(index: number) {
  const slug = classSlug(index);
  return slug === "unknown" ? "—" : slug.charAt(0).toUpperCase() + slug.slice(1);
}

function classIcon(index: number) {
  const slug = classSlug(index);
  if (slug === "unknown") return null;
  return `https://file.mir4global.com/xdraco/img/common/ranking/ico_klass_${slug}.webp`;
}

const HEADERS = {
  "Content-Type": "application/json",
  Accept: "application/json",
  Origin: "https://mirkit.mir4collection.com",
  Referer: "https://mirkit.mir4collection.com/",
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36",
};

type RawSearch = {
  status: string;
  players?: { name: string; char_index: number; power_score: number }[];
};

/** Busca nicks atuais ("active") ou antigos/renomeados ("old"). */
export async function searchPlayers(term: string, mode: "active" | "old"): Promise<Mir4Char[]> {
  const url = `${API}/players/search/${mode}/${encodeURIComponent(term)}/all`;
  const response = await fetch(url, { headers: HEADERS });
  if (!response.ok) throw new Error(`Busca indisponível (${response.status})`);
  const json = (await response.json()) as RawSearch;
  if (json.status !== "success" || !json.players) return [];
  return json.players.map((p) => ({
    name: p.name,
    power: Number(p.power_score) || 0,
    className: classLabel(p.char_index),
    classIcon: classIcon(p.char_index),
    mode,
  }));
}

type RawProfile = {
  status: string;
  message?: string;
  player?: {
    name: string;
    charIndex: number;
    ranking: number | null;
    prevDayRanking: number | null;
    powerScore: number;
    clan: string | null;
    serverName: string | null;
    serverCategory: string | null;
    powerScores?: number[];
    updatedAts?: number[];
    logs?: {
      date: number;
      clan?: { from?: string; to?: string };
      server?: {
        from?: { category?: string; name?: string };
        to?: { category?: string; name?: string };
      };
    }[];
  };
};

/** Perfil completo com histórico de poder, trocas de clã e transferências de servidor. */
export async function fetchProfile(name: string): Promise<Mir4Profile | null> {
  const response = await fetch(`${API}/players/profile/`, {
    method: "POST",
    headers: HEADERS,
    body: JSON.stringify({ name }),
  });
  if (!response.ok) throw new Error(`Perfil indisponível (${response.status})`);
  const json = (await response.json()) as RawProfile;
  if (json.status !== "success" || !json.player) return null;
  const p = json.player;

  const scores = p.powerScores ?? [];
  const stamps = p.updatedAts ?? [];
  const powerHistory = scores.map((value, index) => ({
    power: Number(value) || 0,
    at: (stamps[index] ?? 0) * 1000,
  }));

  const logs = (p.logs ?? []).map((log) => ({
    at: (log.date ?? 0) * 1000,
    clanFrom: log.clan?.from || null,
    clanTo: log.clan?.to || null,
    serverFrom: log.server?.from?.name || null,
    serverTo: log.server?.to?.name || null,
    regionFrom: log.server?.from?.category || null,
    regionTo: log.server?.to?.category || null,
  }));

  return {
    name: p.name,
    className: classLabel(p.charIndex),
    classIcon: classIcon(p.charIndex),
    rank: p.ranking ?? null,
    prevRank: p.prevDayRanking ?? null,
    power: Number(p.powerScore) || 0,
    clan: p.clan || null,
    server: p.serverName || null,
    region: p.serverCategory || null,
    powerHistory,
    logs,
  };
}
