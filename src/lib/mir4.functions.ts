import { createServerFn } from "@tanstack/react-start";
import { fetchMir4Characters } from "./mir4.server";

export type Mir4Char = {
  rank: number;
  name: string;
  clan: string | null;
  server: string | null;
  power: number;
  classIcon: string | null;
  className: string;
};
/** Busca personagem por nick no ranking oficial do Mir4 (todos os servidores, busca exata). */
export const searchMir4Character = createServerFn({ method: "POST" })
  .inputValidator((data: { nick: string }) => {
    const nick = String(data?.nick ?? "").trim();
    if (nick.length < 2 || nick.length > 40) throw new Error("Nick inválido");
    return { nick };
  })
  .handler(async ({ data }): Promise<{ results: Mir4Char[] }> => {
    return { results: await fetchMir4Characters(data.nick) };
  });

