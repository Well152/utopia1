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

type RawNameHistory = {
  status: string;
  message?: string;
  players?: Array<{
    characterName?: string;
    name?: string;
  }>;
};

function text(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const clean = value.trim();
  return clean && clean !== "-" ? clean : null;
}

function mapLog(log: NonNullable<NonNullable<RawProfile["player"]>["logs"]>[number]) {
  return {
    at: (Number(log.date) || 0) * 1000,
    clanFrom: text(log.clan?.from),
    clanTo: text(log.clan?.to),
    serverFrom: text(log.server?.from?.name),
    serverTo: text(log.server?.to?.name),
    regionFrom: text(log.server?.from?.category),
    regionTo: text(log.server?.to?.category),
  };
}

async function requestProfile(name: string): Promise<RawProfile["player"] | null> {
  const response = await fetch(`${API}/players/profile/`, {
    method: "POST",
    headers: HEADERS,
    body: JSON.stringify({ name }),
  });
  if (!response.ok) throw new Error(`Perfil indisponível (${response.status})`);
  const json = (await response.json()) as RawProfile;
  return json.status === "success" && json.player ? json.player : null;
}

async function requestKnownNames(name: string): Promise<{ names: string[]; available: boolean }> {
  const response = await fetch(`${API}/players/name-history`, {
    method: "POST",
    headers: HEADERS,
    body: JSON.stringify({ name }),
  });
  if (!response.ok) return { names: [], available: false };
  const json = (await response.json()) as RawNameHistory;
  if (json.status !== "success" || !json.players) return { names: [], available: false };
  const names = json.players
    .map((player) => text(player.characterName) ?? text(player.name))
    .filter((playerName): playerName is string => Boolean(playerName));
  return { names, available: true };
}

/** Perfil completo com histórico de poder, trocas de clã e transferências de servidor. */
export async function fetchProfile(name: string): Promise<Mir4Profile | null> {
  const p = await requestProfile(name);
  if (!p) return null;
  const nameHistory = await requestKnownNames(p.name).catch(() => ({ names: [], available: false }));
  const knownNames = [...new Set([p.name, ...nameHistory.names])];
  const oldProfiles = nameHistory.available
    ? await Promise.all(
        knownNames
          .filter((knownName) => knownName.toLocaleLowerCase() !== p.name.toLocaleLowerCase())
          .map((knownName) => requestProfile(knownName).catch(() => null)),
      )
    : [];
  const relatedProfiles = [
    p,
    ...oldProfiles.filter(
      (profile): profile is NonNullable<RawProfile["player"]> => profile !== null,
    ),
  ];

  const scores = p.powerScores ?? [];
  const stamps = p.updatedAts ?? [];
  const powerHistory = scores.map((value, index) => ({
    power: Number(value) || 0,
    at: (stamps[index] ?? 0) * 1000,
  }));

  const logs = relatedProfiles
    .flatMap((profile) => (profile.logs ?? []).map(mapLog))
    .filter(
      (log, index, all) =>
        index ===
        all.findIndex(
          (other) =>
            other.at === log.at &&
            other.clanFrom === log.clanFrom &&
            other.clanTo === log.clanTo &&
            other.serverFrom === log.serverFrom &&
            other.serverTo === log.serverTo,
        ),
    )
    .sort((a, b) => a.at - b.at);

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
    knownNames,
    fullHistoryAvailable: nameHistory.available,
  };
}
