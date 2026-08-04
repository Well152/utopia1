import { createServerFn } from "@tanstack/react-start";

export type Mir4Char = {
  rank: number;
  name: string;
  clan: string | null;
  power: number;
  classIcon: string | null;
  className: string;
};

const CLASS_BY_ICON: Record<string, string> = {
  char_1: "Warrior",
  char_2: "Sorcerer",
  char_3: "Taoist",
  char_4: "Arbalist",
  char_5: "Lancer",
  char_6: "Darkist",
};

function decode(html: string) {
  return html
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, " ")
    .trim();
}

/** Busca personagem por nick no ranking oficial do Mir4 (busca exata, igual ao site oficial). */
export const searchMir4Character = createServerFn({ method: "POST" })
  .inputValidator((data: { nick: string }) => {
    const nick = String(data?.nick ?? "").trim();
    if (nick.length < 2 || nick.length > 40) throw new Error("Nick inválido");
    return { nick };
  })
  .handler(async ({ data }): Promise<{ results: Mir4Char[] }> => {
    const url =
      "https://forum.mir4global.com/rank?ranktype=1&worldgroupid=1&worldid=30&classtype=" +
      `&searchname=${encodeURIComponent(data.nick)}&liststyle=ol&page=1`;

    const res = await fetch(url, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36",
        Referer: "https://forum.mir4global.com/rank",
        "Accept-Language": "en",
      },
    });
    if (!res.ok) throw new Error(`Ranking Mir4 respondeu ${res.status}`);
    const html = await res.text();

    const results: Mir4Char[] = [];
    for (const row of html.split(/<tr[^>]*>/i).slice(1)) {
      const name = row.match(/class="user_name"[^>]*>([^<]+)</i)?.[1];
      if (!name) continue;
      const rank = Number(row.match(/class="num"[^>]*>\s*([\d,]+)/i)?.[1]?.replace(/,/g, "") ?? 0);
      const icon = row.match(/temp\/(char_\d+)\.png/i)?.[1] ?? null;
      const cells = [...row.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map((m) =>
        decode(m[1].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ")),
      );
      const last = cells[cells.length - 1] ?? "";
      const power = Number(last.replace(/[^\d]/g, "") || 0);
      const clanCell = cells.length >= 4 ? cells[cells.length - 2] : "";
      const clan = !clanCell || clanCell === "-" ? null : clanCell;
      results.push({
        rank,
        name: decode(name),
        clan,
        power,
        classIcon: icon
          ? `https://mir4-live-hp.wemade.com/mir4-forum/img/desktop/temp/${icon}.png`
          : null,
        className: (icon && CLASS_BY_ICON[icon]) || "—",
      });
    }
    return { results };
  });
