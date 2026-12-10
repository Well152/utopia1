import { createServerFn } from "@tanstack/react-start";
import { fetchProfile, searchPlayers } from "./mir4.server";

export type Mir4Char = {
  name: string;
  power: number;
  className: string;
  classIcon: string | null;
  mode: "active" | "old";
};

export type Mir4PowerPoint = { power: number; at: number };

export type Mir4Log = {
  at: number;
  clanFrom: string | null;
  clanTo: string | null;
  serverFrom: string | null;
  serverTo: string | null;
  regionFrom: string | null;
  regionTo: string | null;
};

export type Mir4Profile = {
  name: string;
  className: string;
  classIcon: string | null;
  rank: number | null;
  prevRank: number | null;
  power: number;
  clan: string | null;
  server: string | null;
  region: string | null;
  powerHistory: Mir4PowerPoint[];
  logs: Mir4Log[];
  knownNames: string[];
  fullHistoryAvailable: boolean;
};

function cleanNick(value: unknown) {
  const nick = String(value ?? "").trim();
  if (nick.length < 2 || nick.length > 40) throw new Error("Nick inválido");
  return nick;
}

/** Busca por nicks atuais e por nicks antigos (personagens renomeados). */
export const searchMir4Character = createServerFn({ method: "POST" })
  .inputValidator((data: { nick: string }) => ({ nick: cleanNick(data?.nick) }))
  .handler(async ({ data }): Promise<{ active: Mir4Char[]; old: Mir4Char[] }> => {
    const [active, old] = await Promise.all([
      searchPlayers(data.nick, "active").catch(() => []),
      searchPlayers(data.nick, "old").catch(() => []),
    ]);
    return { active, old };
  });

/** Perfil + histórico (poder, clãs e transferências de servidor). */
export const getMir4Profile = createServerFn({ method: "POST" })
  .inputValidator((data: { nick: string }) => ({ nick: cleanNick(data?.nick) }))
  .handler(async ({ data }): Promise<{ profile: Mir4Profile | null }> => {
    return { profile: await fetchProfile(data.nick) };
  });

export type Mir4RankRow = { name: string; power: number; clan: string | null; rank: number | null };

/** cache curto em memória do servidor (o ranking muda pouco ao longo do dia) */
const rankCache = new Map<string, { at: number; rows: Mir4RankRow[] }>();
async function cachedRanking(key: string, load: () => Promise<Mir4RankRow[]>) {
  const hit = rankCache.get(key);
  if (hit && Date.now() - hit.at < 10 * 60_000) return hit.rows;
  const rows = await load();
  rankCache.set(key, { at: Date.now(), rows });
  if (rankCache.size > 300) rankCache.delete(rankCache.keys().next().value as string);
  return rows;
}

/** Ranking do servidor ao redor do personagem: top 5, vizinhos de posição e membros do clã no top 300. */
export const getMir4ServerContext = createServerFn({ method: "POST" })
  .inputValidator((data: { region: string; server: string; rank?: number | null; clan?: string | null }) => ({
    region: String(data?.region ?? "").trim().slice(0, 20),
    server: String(data?.server ?? "").trim().slice(0, 20),
    rank: Number(data?.rank) > 0 ? Math.floor(Number(data?.rank)) : null,
    clan: data?.clan ? String(data.clan).trim().slice(0, 60) : null,
  }))
  .handler(async ({ data }) => {
    if (!data.region || !data.server) return { top: [], around: [], clan: [] as Mir4RankRow[] };
    const { fetchRankingPage, fetchRanking } = await import("./mir4-crawl.server");
    // a API devolve a página fora de ordem e o campo "rank" não é a posição no servidor:
    // ordena por poder e numera pela posição real (página * limite + índice)
    const strip = (rows: { name: string; power: number; clan: string | null }[], start = 1) =>
      [...rows].sort((x, y) => y.power - x.power).map((r, i) => ({ name: r.name, power: r.power, clan: r.clan, rank: start + i }));
    const base = `${data.region}|${data.server}`;
    const [top, around, top300] = await Promise.all([
      cachedRanking(`${base}|top`, async () => strip(await fetchRankingPage(data.region, data.server, 1, 5))).catch(() => []),
      data.rank && data.rank > 5
        ? cachedRanking(`${base}|p${Math.ceil(data.rank / 10)}`, async () =>
            strip(await fetchRankingPage(data.region, data.server, Math.ceil(data.rank! / 10), 10), (Math.ceil(data.rank! / 10) - 1) * 10 + 1),
          ).catch(() => [])
        : Promise.resolve([] as Mir4RankRow[]),
      data.clan
        ? cachedRanking(`${base}|top300`, async () => strip(await fetchRanking(data.region, data.server, 3, 100))).catch(() => [])
        : Promise.resolve([] as Mir4RankRow[]),
    ]);
    const clan = data.clan ? top300.filter((r) => (r.clan ?? "").trim() === data.clan) : [];
    return { top, around, clan };
  });
