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

/**
 * Varredura automática: quando alguém abre um perfil, lê o top 300 do servidor dele
 * (no máximo 1x a cada 20h por servidor). Assim a base própria vai detectando
 * trocas de nick sozinha, sem depender de um admin apertar o botão.
 */
export const autoCrawlMir4Server = createServerFn({ method: "POST" })
  .inputValidator((data: { region: string; server: string }) => ({
    region: String(data?.region ?? "").trim().slice(0, 20),
    server: String(data?.server ?? "").trim().slice(0, 20),
  }))
  .handler(async ({ data }) => {
    if (!data.server) return { ran: false, why: "sem servidor" };
    if (!data.region) {
      const { fetchServers } = await import("./mir4-crawl.server");
      const sv = (await fetchServers().catch(() => [])).find((x) => x.serverName === data.server);
      data.region = sv?.category ?? "";
      if (!data.region) return { ran: false, why: "região desconhecida" };
    }
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: last } = await supabaseAdmin
      .from("mir4_snapshots")
      .select("created_at")
      .eq("server", data.server)
      .eq("source", "crawl")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    const lastAt = last ? new Date((last as { created_at: string }).created_at).getTime() : 0;
    if (Date.now() - lastAt < 20 * 3_600_000) return { ran: false, why: "já lido hoje" };
    const { crawlServer } = await import("./mir4-crawl.server");
    try {
      const result = await crawlServer(data.region, data.server, 3);
      return { ran: true, players: result.players, renames: result.renames };
    } catch (err) {
      return { ran: false, why: err instanceof Error ? err.message : String(err) };
    }
  });
