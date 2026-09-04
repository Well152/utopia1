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
