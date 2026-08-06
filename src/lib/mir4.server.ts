import type { Mir4Char } from "./mir4.functions";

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

function text(html: string) {
  return decode(html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " "));
}

export async function fetchMir4Characters(nick: string): Promise<Mir4Char[]> {
  const params = new URLSearchParams({
    ranktype: "1",
    worldgroupid: "0",
    worldid: "999",
    classtype: "",
    searchname: nick,
    liststyle: "ol",
    page: "1",
  });
  const response = await fetch(`https://forum.mir4global.com/rank?${params}`, {
    headers: {
      "User-Agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36",
      Referer: "https://forum.mir4global.com/rank",
      "Accept-Language": "en-US,en;q=0.9",
      Accept: "text/html, */*; q=0.01",
      "X-Requested-With": "XMLHttpRequest",
    },
  });
  if (!response.ok) throw new Error(`Ranking Mir4 indisponível (${response.status})`);

  const html = await response.text();
  const results: Mir4Char[] = [];
  for (const row of html.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)) {
    const rowHtml = row[1];
    const nameHtml = rowHtml.match(/class=["']user_name["'][^>]*>([\s\S]*?)<\//i)?.[1];
    if (!nameHtml) continue;

    const cells = [...rowHtml.matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/gi)].map((cell) =>
      text(cell[1]),
    );
    if (cells.length < 5) continue;

    const icon = rowHtml.match(/temp\/(char_\d+)\.png/i)?.[1] ?? null;
    const clean = (value: string) => (!value || value === "-" ? null : value);
    results.push({
      rank: Number(cells[0].replace(/[^\d]/g, "")) || 0,
      name: text(nameHtml),
      server: clean(cells[2]),
      clan: clean(cells[3]),
      power: Number(cells[4].replace(/[^\d]/g, "")) || 0,
      classIcon: icon
        ? `https://mir4-live-hp.wemade.com/mir4-forum/img/desktop/temp/${icon}.png`
        : null,
      className: (icon && CLASS_BY_ICON[icon]) || "—",
    });
  }

  return results.filter((character) => character.name.toLocaleLowerCase() === nick.toLocaleLowerCase());
}