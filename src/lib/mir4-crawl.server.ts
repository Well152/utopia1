/**
 * Replica do sistema de histórico do Mirkit.
 *
 * O histórico "premium" deles nada mais é do que uma base própria: eles leem o
 * ranking público de cada servidor todo dia, guardam a foto do momento
 * (nick, classe, clã, servidor e poder) e, quando um nick desaparece e outro
 * aparece com a mesma classe/clã/poder, registram que houve troca de nome.
 * Aqui fazemos exatamente o mesmo, na nossa própria base.
 */

const API = "https://mirkitapi.mir4collection.com";

const HEADERS = {
  "Content-Type": "application/json",
  Accept: "application/json",
  Origin: "https://mirkit.mir4collection.com",
  Referer: "https://mirkit.mir4collection.com/",
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36",
};

export type Mir4Server = { worldId: string; category: string; serverName: string };

export async function fetchServers(): Promise<Mir4Server[]> {
  const response = await fetch(`${API}/players/servers`, { headers: HEADERS });
  if (!response.ok) throw new Error(`Servidores indisponíveis (${response.status})`);
  const json = (await response.json()) as unknown;
  if (!Array.isArray(json)) return [];
  return json
    .map((row) => row as Partial<Mir4Server>)
    .filter((row): row is Mir4Server =>
      Boolean(row.worldId && row.category && row.serverName),
    )
    .sort((a, b) => a.serverName.localeCompare(b.serverName));
}

export type RankRow = {
  name: string;
  power: number;
  charIndex: number | null;
  clan: string | null;
  worldId: number | null;
  rank: number | null;
};

type RawRanking = {
  status: string;
  players?: Array<{
    name?: string;
    rankings?: (number | null)[];
    powerScores?: (number | null)[];
    lastTwoServers?: (number | null)[];
    lastTwoClans?: (string | null)[];
    charIndex?: number | null;
  }>;
};

function last<T>(list: (T | null | undefined)[] | undefined): T | null {
  if (!list?.length) return null;
  for (let i = list.length - 1; i >= 0; i -= 1) {
    const value = list[i];
    if (value !== null && value !== undefined) return value;
  }
  return null;
}

export async function fetchRankingPage(
  region: string,
  server: string,
  page: number,
  limit: number,
): Promise<RankRow[]> {
  const response = await fetch(`${API}/players/ranking`, {
    method: "POST",
    headers: HEADERS,
    body: JSON.stringify({ region, server, mode: "power", page, limit }),
  });
  if (!response.ok) throw new Error(`Ranking indisponível (${response.status})`);
  const json = (await response.json()) as RawRanking;
  if (json.status !== "success" || !json.players) return [];
  return json.players
    .map((row) => ({
      name: String(row.name ?? "").trim(),
      power: Number(last(row.powerScores)) || 0,
      charIndex: Number(row.charIndex) || null,
      clan: last(row.lastTwoClans),
      worldId: Number(last(row.lastTwoServers)) || null,
      rank: Number(last(row.rankings)) || null,
    }))
    .filter((row) => row.name.length > 0);
}

export async function fetchRanking(
  region: string,
  server: string,
  pages = 3,
  limit = 100,
): Promise<RankRow[]> {
  const rows: RankRow[] = [];
  for (let page = 1; page <= pages; page += 1) {
    const chunk = await fetchRankingPage(region, server, page, limit);
    rows.push(...chunk);
    if (chunk.length < limit) break;
  }
  const seen = new Set<string>();
  return rows.filter((row) => {
    const key = row.name.toLocaleLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

type PrevRow = {
  nick: string;
  nick_lower: string;
  power: number;
  char_index: number | null;
  clan: string | null;
  created_at: string;
};

type Link = {
  old_name: string;
  old_name_lower: string;
  new_name: string;
  new_name_lower: string;
  char_index: number | null;
  server: string;
  region: string;
  clan: string | null;
  power: number;
  confidence: number;
  evidence: string;
};

/** Casa nicks que sumiram com nicks que apareceram (mesma classe, clã e poder). */
export function detectRenames(
  previous: PrevRow[],
  current: RankRow[],
  server: string,
  region: string,
): Link[] {
  const currentKeys = new Set(current.map((row) => row.name.toLocaleLowerCase()));
  const previousKeys = new Set(previous.map((row) => row.nick_lower));

  const disappeared = previous.filter((row) => !currentKeys.has(row.nick_lower));
  const appeared = current.filter((row) => !previousKeys.has(row.name.toLocaleLowerCase()));

  const links: Link[] = [];
  const used = new Set<string>();

  for (const gone of disappeared) {
    let best: { row: RankRow; score: number } | null = null;
    for (const fresh of appeared) {
      const key = fresh.name.toLocaleLowerCase();
      if (used.has(key)) continue;
      if (gone.char_index && fresh.charIndex && gone.char_index !== fresh.charIndex) continue;
      const base = Math.max(gone.power, fresh.power, 1);
      const drift = Math.abs(gone.power - fresh.power) / base;
      if (drift > 0.06) continue;
      const sameClan =
        Boolean(gone.clan) && Boolean(fresh.clan) && gone.clan === fresh.clan ? 1 : 0;
      const score = (1 - drift) + sameClan * 0.5;
      if (!best || score > best.score) best = { row: fresh, score };
    }
    if (!best) continue;
    const fresh = best.row;
    const key = fresh.name.toLocaleLowerCase();
    used.add(key);
    const base = Math.max(gone.power, fresh.power, 1);
    const drift = Math.abs(gone.power - fresh.power) / base;
    const sameClan = Boolean(gone.clan) && gone.clan === fresh.clan;
    const confidence = Math.min(0.99, (sameClan ? 0.85 : 0.6) + (1 - drift) * 0.1);
    links.push({
      old_name: gone.nick,
      old_name_lower: gone.nick_lower,
      new_name: fresh.name,
      new_name_lower: key,
      char_index: fresh.charIndex ?? gone.char_index,
      server,
      region,
      clan: fresh.clan,
      power: fresh.power,
      confidence: Number(confidence.toFixed(2)),
      evidence: `mesma classe${sameClan ? " e clã" : ""}, poder ${gone.power} → ${fresh.power}`,
    });
  }
  return links;
}

export type CrawlResult = {
  server: string;
  players: number;
  renames: number;
  comparedWith: string | null;
};

/** Lê o ranking do servidor, guarda a foto do momento e detecta trocas de nick. */
export async function crawlServer(
  region: string,
  server: string,
  pages = 3,
): Promise<CrawlResult> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const rows = await fetchRanking(region, server, pages);
  if (!rows.length) return { server, players: 0, renames: 0, comparedWith: null };

  const { data: prevRaw } = await supabaseAdmin
    .from("mir4_snapshots")
    .select("nick, nick_lower, power, char_index, clan, created_at")
    .eq("server", server)
    .eq("source", "crawl")
    .order("created_at", { ascending: false })
    .limit(2000);

  const previousAll = (prevRaw ?? []) as PrevRow[];
  const latestBatch = previousAll[0]?.created_at ?? null;
  const batchKey = latestBatch ? latestBatch.slice(0, 13) : null;
  const previous = batchKey
    ? previousAll.filter((row) => row.created_at.slice(0, 13) === batchKey)
    : [];

  const links = previous.length ? detectRenames(previous, rows, server, region) : [];
  if (links.length) {
    await supabaseAdmin
      .from("mir4_name_links")
      .upsert(links, { onConflict: "old_name_lower,new_name_lower", ignoreDuplicates: true });
  }

  const { error: insertError } = await supabaseAdmin.from("mir4_snapshots").insert(
    rows.map((row) => ({
      nick: row.name,
      nick_lower: row.name.toLocaleLowerCase(),
      server,
      region,
      clan: row.clan,
      char_index: row.charIndex,
      world_id: row.worldId,
      power: row.power,
      rank: row.rank,
      source: "crawl",
    })),
  );

  if (insertError) throw new Error(`Falha ao salvar: ${insertError.message}`);
  return { server, players: rows.length, renames: links.length, comparedWith: latestBatch };
}

export type AliasHistory = {
  names: string[];
  links: Array<{
    oldName: string;
    newName: string;
    server: string | null;
    clan: string | null;
    confidence: number;
    detectedAt: string;
  }>;
  clans: string[];
  servers: string[];
  serverHistory: Array<{
    server: string;
    region: string | null;
    nicks: string[];
    clans: string[];
    power: number;
    firstSeen: string;
    lastSeen: string;
    observations: number;
  }>;
  observations: number;
};

/** Histórico próprio: nicks ligados, clãs e servidores já vistos por nós. */
export async function readAliasHistory(nick: string): Promise<AliasHistory> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const start = nick.toLocaleLowerCase();
  const names = new Set<string>([start]);
  const display = new Map<string, string>([[start, nick]]);
  const links: AliasHistory["links"] = [];

  let frontier = [start];
  for (let depth = 0; depth < 4 && frontier.length; depth += 1) {
    const { data } = await supabaseAdmin
      .from("mir4_name_links")
      .select("old_name, old_name_lower, new_name, new_name_lower, server, clan, confidence, detected_at")
      .or(
        `old_name_lower.in.(${frontier.map((n) => `"${n}"`).join(",")}),new_name_lower.in.(${frontier
          .map((n) => `"${n}"`)
          .join(",")})`,
      );
    const next: string[] = [];
    for (const row of data ?? []) {
      display.set(row.old_name_lower, row.old_name);
      display.set(row.new_name_lower, row.new_name);
      for (const key of [row.old_name_lower, row.new_name_lower]) {
        if (!names.has(key)) {
          names.add(key);
          next.push(key);
        }
      }
      links.push({
        oldName: row.old_name,
        newName: row.new_name,
        server: row.server,
        clan: row.clan,
        confidence: Number(row.confidence) || 0,
        detectedAt: row.detected_at,
      });
    }
    frontier = next;
  }

  const allNames = [...names];
  const { data: snaps } = await supabaseAdmin
    .from("mir4_snapshots")
    .select("clan, server, region, nick, nick_lower, power, created_at")
    .in("nick_lower", allNames)
    .order("created_at", { ascending: false })
    .limit(5000);

  const clans = new Set<string>();
  const servers = new Set<string>();
  const byServer = new Map<string, AliasHistory["serverHistory"][number]>();
  for (const snap of snaps ?? []) {
    if (snap.clan) clans.add(snap.clan);
    if (snap.server) servers.add(snap.server);
    const server = snap.server ?? "—";
    const at = String(snap.created_at);
    const entry = byServer.get(server);
    if (!entry) {
      byServer.set(server, {
        server,
        region: snap.region ?? null,
        nicks: snap.nick ? [snap.nick] : [],
        clans: snap.clan ? [snap.clan] : [],
        power: Number(snap.power) || 0,
        firstSeen: at,
        lastSeen: at,
        observations: 1,
      });
      continue;
    }
    entry.observations += 1;
    if (snap.nick && !entry.nicks.includes(snap.nick)) entry.nicks.push(snap.nick);
    if (snap.clan && !entry.clans.includes(snap.clan)) entry.clans.push(snap.clan);
    if (at < entry.firstSeen) entry.firstSeen = at;
    if (at > entry.lastSeen) {
      entry.lastSeen = at;
      entry.power = Number(snap.power) || entry.power;
    }
    if (!entry.region && snap.region) entry.region = snap.region;
  }

  return {
    names: allNames.map((key) => display.get(key) ?? key),
    links: links
      .filter(
        (link, index, all) =>
          index ===
          all.findIndex((other) => other.oldName === link.oldName && other.newName === link.newName),
      )
      .sort((a, b) => b.detectedAt.localeCompare(a.detectedAt)),
    clans: [...clans],
    servers: [...servers],
    serverHistory: [...byServer.values()].sort((a, b) => b.lastSeen.localeCompare(a.lastSeen)),
    observations: snaps?.length ?? 0,
  };
}
