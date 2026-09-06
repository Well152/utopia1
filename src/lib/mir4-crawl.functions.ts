import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export type Mir4ServerOption = { worldId: string; category: string; serverName: string };

function cleanNick(value: unknown) {
  const nick = String(value ?? "").trim();
  if (nick.length < 2 || nick.length > 40) throw new Error("Nick inválido");
  return nick;
}

/** Lista de servidores do jogo (para escolher qual varrer). */
export const listMir4Servers = createServerFn({ method: "GET" }).handler(
  async (): Promise<{ servers: Mir4ServerOption[] }> => {
    const { fetchServers } = await import("./mir4-crawl.server");
    return { servers: await fetchServers().catch(() => []) };
  },
);

/** Histórico próprio de nicks/clãs/servidores montado pela nossa base. */
export const getMir4LocalHistory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { nick: string }) => ({ nick: cleanNick(data?.nick) }))
  .handler(async ({ data }) => {
    const { readAliasHistory } = await import("./mir4-crawl.server");
    return { history: await readAliasHistory(data.nick) };
  });

/** Varredura de um servidor: guarda a foto do ranking e detecta trocas de nick. */
export const crawlMir4Server = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { region: string; server: string; pages?: number }) => ({
    region: String(data?.region ?? "").trim(),
    server: String(data?.server ?? "").trim(),
    pages: Math.min(10, Math.max(1, Number(data?.pages) || 3)),
  }))
  .handler(async ({ data, context }) => {
    const { data: isAdmin } = await context.supabase.rpc("is_admin", { _user_id: context.userId });
    if (!isAdmin) throw new Error("Apenas administradores podem varrer servidores");
    if (!data.region || !data.server) throw new Error("Servidor inválido");
    const { crawlServer } = await import("./mir4-crawl.server");
    return { result: await crawlServer(data.region, data.server, data.pages) };
  });
