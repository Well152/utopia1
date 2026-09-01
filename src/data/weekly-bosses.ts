/** Bosses de Invocação (weekly boss) — grade oficial por mundo/camada. */
export type WeeklyBoss = {
  key: string;
  area: string;
  boss: string;
  grupo: string;
};

function slug(s: string) {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

const RAW: [string, string, string][] = [
  ["Weekly Boss", "Phantasia Dessert", "Larvacron"],
  ["World 8", "Pakua Stone Hall", "Viper"],
  ["World 8", "Pakua Stone Hall", "Arahan"],
  ["World 8", "Abandoned Mine 3F (left)", "Etherbolt"],
  ["World 8", "Abandoned Mine 3F (right)", "Terragod"],
  ["World 8", "Abandoned Mine 3F (middle)", "Elder Crimsonaurs"],
  ["World 7", "Redmoon George 2F", "Ghost Wolf"],
  ["World 7", "Redmoon George 3F", "Gorefiend"],
  ["World 4", "Sabuk Town", "Adamant"],
  ["World 4", "Bladehaven 1F", "Thunderclap"],
  ["World 4", "Bladehaven 2F", "Divine Draconic"],
  ["World 4", "Dark Blood Monk", "Monk"],
  ["World 2", "Seochoen Trading Post", "Jangryang"],
  ["World 2", "Bullface", "Bullface"],
  ["World 2", "Redmoon Mountain", "Jangbo"],
  ["World 5", "Ethershade", "Ethershade Spider"],
  ["World 5", "Illusion Temple", "Overlord Celestial"],
  ["World 3", "Nefariox Necropolis", "Urunka"],
  ["World 3", "Viperbeast Plain", "Kaya"],
  ["World 3", "Steelbone Specter", "Steelbone"],
  ["World 6", "Bicheon Labirynth", "Hanga"],
  ["World 6", "Bicheon Labirynth", "Grand Centi"],
  ["Layer 1 World 1", "Roaring Flame Island", "Porung"],
  ["Layer 1 World 2", "Nine Dragon Ice Field", "Gang Muhyeon"],
  ["Layer 1 World 2", "Celestial Blood Valley", "Grandor"],
];

export const WEEKLY_BOSSES: WeeklyBoss[] = RAW.map(([grupo, area, boss]) => ({
  key: `wk:${slug(boss)}`,
  grupo,
  area,
  boss,
}));

export const WEEKLY_GROUPS = Array.from(new Set(WEEKLY_BOSSES.map((b) => b.grupo)));
