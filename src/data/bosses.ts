export type Boss = {
  key: string; camada: string; mundo: string; level: string;
  local: string; nome: string; spawns: string[];
};
export const BOSSES: Boss[] = [
  {
    "key": "w1_matha",
    "camada": "Camada 3",
    "mundo": "W1",
    "level": "140 -",
    "local": "Floresta de Touro Malvada",
    "nome": "Matha",
    "spawns": [
      "01:00 AM",
      "03:00 AM",
      "05:00 AM",
      "07:00 AM",
      "09:00 AM",
      "11:00 AM",
      "01:00 PM",
      "03:00 PM",
      "05:00 PM",
      "07:00 PM",
      "09:00 PM",
      "11:00 PM"
    ]
  },
  {
    "key": "w1_trovejante",
    "camada": "Camada 3",
    "mundo": "W1",
    "level": "141 -",
    "local": "Templo de Touro 1f",
    "nome": "Trovejante",
    "spawns": [
      "12:00 AM",
      "02:00 AM",
      "04:00 AM",
      "06:00 AM",
      "08:00 AM",
      "10:00 AM",
      "12:00 PM",
      "02:00 PM",
      "04:00 PM",
      "06:00 PM",
      "08:00 PM",
      "10:00 PM"
    ]
  },
  {
    "key": "w1_rei_dos_touros",
    "camada": "Camada 3",
    "mundo": "W1",
    "level": "142 -",
    "local": "Santuário do Reis dos Touros Malvados",
    "nome": "Rei dos Touros",
    "spawns": [
      "01:00 AM",
      "04:00 AM",
      "07:00 AM",
      "10:00 AM",
      "01:00 PM",
      "04:00 PM",
      "07:00 PM",
      "10:00 PM"
    ]
  },
  {
    "key": "w8_yeo_wihuang",
    "camada": "Camada 3",
    "mundo": "W8",
    "level": "143 -",
    "local": "Círculo de Selo dos Gigantes Brancos",
    "nome": "Yeo Wihuang",
    "spawns": [
      "02:00 AM",
      "06:00 AM",
      "10:00 AM",
      "02:00 PM",
      "06:00 PM",
      "10:00 PM"
    ]
  },
  {
    "key": "w7_taehyul",
    "camada": "Camada 3",
    "mundo": "W7",
    "level": "141+",
    "local": "Jardim de Taehyul",
    "nome": "Taehyul",
    "spawns": [
      "12:00 AM",
      "02:00 AM",
      "04:00 AM",
      "06:00 AM",
      "08:00 AM",
      "10:00 AM",
      "12:00 PM",
      "02:00 PM",
      "04:00 PM",
      "06:00 PM",
      "08:00 PM",
      "10:00 PM"
    ]
  },
  {
    "key": "w7_yiun",
    "camada": "Camada 3",
    "mundo": "W7",
    "level": "141+",
    "local": "Construção Principal do Culto Demoníaco",
    "nome": "Yiun",
    "spawns": [
      "12:00 AM",
      "03:00 AM",
      "06:00 AM",
      "09:00 AM",
      "12:00 PM",
      "03:00 PM",
      "06:00 PM",
      "09:00 PM"
    ]
  },
  {
    "key": "w4_santidade_inabalavel_nefariox",
    "camada": "Camada 3",
    "mundo": "W4",
    "level": "141+",
    "local": "Deserto de Phantasia",
    "nome": "Santidade Inabalável Nefariox",
    "spawns": [
      "01:00 AM",
      "03:00 AM",
      "05:00 AM",
      "07:00 AM",
      "09:00 AM",
      "11:00 AM",
      "01:00 PM",
      "03:00 PM",
      "05:00 PM",
      "07:00 PM",
      "09:00 PM",
      "11:00 PM"
    ]
  },
  {
    "key": "w4_kurilaika",
    "camada": "Camada 3",
    "mundo": "W4",
    "level": "141+",
    "local": "Círculo de Selo do Suserano",
    "nome": "Kurilaika",
    "spawns": [
      "01:00 AM",
      "04:00 AM",
      "07:00 AM",
      "10:00 AM",
      "01:00 PM",
      "04:00 PM",
      "07:00 PM",
      "10:00 PM"
    ]
  },
  {
    "key": "w2_ma_yuanyi",
    "camada": "Camada 3",
    "mundo": "W2",
    "level": "143+",
    "local": "Feitoria Seok Cheon",
    "nome": "Ma Yuanyi",
    "spawns": []
  },
  {
    "key": "w2_juhui",
    "camada": "Camada 3",
    "mundo": "W2",
    "level": "143+",
    "local": "Montanha da Lúnula de Sangue",
    "nome": "Juhui",
    "spawns": [
      "12:30 AM",
      "03:30 AM",
      "06:30 AM",
      "09:30 AM",
      "12:30 PM",
      "03:30 PM",
      "06:30 PM",
      "09:30 PM"
    ]
  },
  {
    "key": "w5_sonho_ilusorio",
    "camada": "Camada 3",
    "mundo": "W5",
    "level": "143+",
    "local": "Campo de Gelo do Dragão Noveno",
    "nome": "Sonho Ilusório",
    "spawns": []
  },
  {
    "key": "w5_faluk",
    "camada": "Camada 3",
    "mundo": "W5",
    "level": "143+",
    "local": "Grande Muralha de Sabuk",
    "nome": "Faluk",
    "spawns": [
      "01:30 AM",
      "04:30 AM",
      "07:30 AM",
      "10:30 AM",
      "01:30 PM",
      "04:30 PM",
      "07:30 PM",
      "10:30 PM"
    ]
  },
  {
    "key": "w5_assombracao_destrutora_de_historias",
    "camada": "Camada 3",
    "mundo": "W5",
    "level": "143+",
    "local": "Templo Ilusório",
    "nome": "Assombração Destrutora de Histórias",
    "spawns": [
      "02:30 AM",
      "05:30 AM",
      "08:30 AM",
      "11:30 AM",
      "02:30 PM",
      "05:30 PM",
      "08:30 PM",
      "11:30 PM"
    ]
  },
  {
    "key": "w3_gyo_besta_do_tumulo",
    "camada": "Camada 3",
    "mundo": "W3",
    "level": "143+",
    "local": "Necrópole de Nefarox",
    "nome": "Gyo Besta do Túmulo",
    "spawns": [
      "03:30 AM",
      "09:30 AM",
      "03:30 PM",
      "09:30 PM"
    ]
  },
  {
    "key": "w3_imperador_tatu_sombrio",
    "camada": "Camada 3",
    "mundo": "W3",
    "level": "143+",
    "local": "Planície das Víboras Monstruosas",
    "nome": "Imperador Tatu Sombrio",
    "spawns": [
      "12:30 AM",
      "02:30 AM",
      "04:30 AM",
      "06:30 AM",
      "08:30 AM",
      "10:30 AM",
      "12:30 PM",
      "02:30 PM",
      "04:30 PM",
      "06:30 PM",
      "08:30 PM",
      "10:30 PM"
    ]
  },
  {
    "key": "w3_budu",
    "camada": "Camada 3",
    "mundo": "W3",
    "level": "143+",
    "local": "Túmulo de Rockcut",
    "nome": "Budu",
    "spawns": [
      "04:30 AM",
      "10:30 AM",
      "04:30 PM",
      "10:30 PM"
    ]
  },
  {
    "key": "w3_mara",
    "camada": "Camada 3",
    "mundo": "W3",
    "level": "143+",
    "local": "Túmulo de Rockcut",
    "nome": "Mara",
    "spawns": [
      "12:30 AM",
      "03:30 AM",
      "06:30 AM",
      "09:30 AM",
      "12:30 PM",
      "03:30 PM",
      "06:30 PM",
      "09:30 PM"
    ]
  },
  {
    "key": "w6_asura_de_bicheon",
    "camada": "Camada 3",
    "mundo": "W6",
    "level": "150+",
    "local": "Cidade Bicheon",
    "nome": "Asura de Bicheon",
    "spawns": [
      "05:30 AM",
      "11:30 AM",
      "05:30 PM",
      "11:30 PM"
    ]
  },
  {
    "key": "w6_cheol_mokgang",
    "camada": "Camada 3",
    "mundo": "W6",
    "level": "150+",
    "local": "Cidade Bicheon",
    "nome": "Cheol Mokgang",
    "spawns": [
      "01:30 AM",
      "03:30 AM",
      "05:30 AM",
      "07:30 AM",
      "09:30 AM",
      "11:30 AM",
      "01:30 PM",
      "03:30 PM",
      "05:30 PM",
      "07:30 PM",
      "09:30 PM",
      "11:30 PM"
    ]
  },
  {
    "key": "w6_wuihan",
    "camada": "Camada 3",
    "mundo": "W6",
    "level": "150+",
    "local": "Bosques Fantasmas",
    "nome": "Wuihan",
    "spawns": [
      "12:30 AM",
      "06:30 AM",
      "12:30 PM",
      "06:30 PM"
    ]
  },
  {
    "key": "w6_yeticlops_depravado",
    "camada": "Camada 3",
    "mundo": "W6",
    "level": "150+",
    "local": "Labirinto de Bicheon",
    "nome": "Yeticlops Depravado",
    "spawns": [
      "01:30 AM",
      "07:30 AM",
      "01:30 PM",
      "07:30 PM"
    ]
  },
  {
    "key": "w6_hong_yeom_transformada",
    "camada": "Camada 3",
    "mundo": "W6",
    "level": "150+",
    "local": "Abisso da Mina Demoníaca",
    "nome": "Hong Yeom Transformada",
    "spawns": [
      "12:30 AM",
      "02:30 AM",
      "04:30 AM",
      "06:30 AM",
      "08:30 AM",
      "10:30 AM",
      "12:30 PM",
      "02:30 PM",
      "04:30 PM",
      "06:30 PM",
      "08:30 PM",
      "10:30 PM"
    ]
  },
  {
    "key": "w1_jihwa",
    "camada": "Camada 1",
    "mundo": "W1",
    "level": "155+",
    "local": "Cidade Unseo",
    "nome": "Jihwa",
    "spawns": [
      "12:30 AM",
      "03:30 AM",
      "06:30 AM",
      "09:30 AM",
      "12:30 PM",
      "03:30 PM",
      "06:30 PM",
      "09:30 PM"
    ]
  },
  {
    "key": "w1_yaksha_dos_olhos_noturnos",
    "camada": "Camada 1",
    "mundo": "W1",
    "level": "155+",
    "local": "Montanha dos Setes Vales",
    "nome": "Yaksha dos Olhos Noturnos",
    "spawns": [
      "04:30 AM",
      "10:30 AM",
      "04:30 PM",
      "10:30 PM"
    ]
  },
  {
    "key": "w1_tatu_gigante_da_carapaca_sombria",
    "camada": "Camada 1",
    "mundo": "W1",
    "level": "155+",
    "local": "Montanha dos Setes Vales",
    "nome": "Tatu Gigante da Carapaça Sombria",
    "spawns": [
      "01:30 AM",
      "04:30 AM",
      "07:30 AM",
      "10:30 AM",
      "01:30 PM",
      "04:30 PM",
      "07:30 PM",
      "10:30 PM"
    ]
  },
  {
    "key": "w1_bulhu",
    "camada": "Camada 1",
    "mundo": "W1",
    "level": "155+",
    "local": "Ilha do Fogo Ardente",
    "nome": "Bulhu",
    "spawns": [
      "05:30 AM",
      "11:30 AM",
      "05:30 PM",
      "11:30 PM"
    ]
  },
  {
    "key": "w1_gwe_mukang",
    "camada": "Camada 1",
    "mundo": "W1",
    "level": "155+",
    "local": "Campo de Gelo do Dragão Noveno",
    "nome": "Gwe Mukang",
    "spawns": [
      "12:30 AM",
      "06:30 AM",
      "12:30 PM",
      "06:30 PM"
    ]
  },
  {
    "key": "w2_do_maeongryong",
    "camada": "Camada 1",
    "mundo": "W2",
    "level": "155+",
    "local": "Prisão Subterrânea",
    "nome": "Do Maeongryong",
    "spawns": [
      "01:30 AM",
      "07:30 AM",
      "01:30 PM",
      "07:30 PM"
    ]
  },
  {
    "key": "w2_molgrash",
    "camada": "Camada 1",
    "mundo": "W2",
    "level": "155+",
    "local": "Prisão Subterrânea",
    "nome": "Molgrash",
    "spawns": [
      "02:30 AM",
      "05:30 AM",
      "08:30 AM",
      "11:30 AM",
      "02:30 PM",
      "05:30 PM",
      "08:30 PM",
      "11:30 PM"
    ]
  },
  {
    "key": "w2_wi_kwangryeong",
    "camada": "Camada 1",
    "mundo": "W2",
    "level": "155+",
    "local": "Palácio do Dragão Noveno",
    "nome": "Wi Kwangryeong",
    "spawns": [
      "12:30 AM",
      "03:30 AM",
      "06:30 AM",
      "09:30 AM",
      "12:30 PM",
      "03:30 PM",
      "06:30 PM",
      "09:30 PM"
    ]
  }
];
