export type Boss = {
  key: string; camada: string; mundo: string; level: string;
  local: string; nome: string; spawns: string[];
  image?: string;
};
/** Horários no fuso local de cada servidor (iguais para SA, NA, EU, ASIA e INMENA). */
export const BOSSES: Boss[] = [
  {
    "key": "w1_matha",
    "camada": "Camada 3",
    "mundo": "W1",
    "level": "140 -",
    "local": "Floresta do Touro Malvado",
    "nome": "Mata",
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
    "local": "Santuario do Rei dos Touros",
    "nome": "Rei dos Touros Malvados",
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
    "key": "w1_trovejante",
    "camada": "Camada 3",
    "mundo": "W1",
    "level": "141 -",
    "local": "1F do Templo do Touro Demoniaco",
    "nome": "Touro Trovejante",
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
    "key": "w2_juhui",
    "camada": "Camada 3",
    "mundo": "W2",
    "level": "143+",
    "local": "Montanha da Lunula de Sangue",
    "nome": "Juhui",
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
    "key": "w2_ma_yuanyi",
    "camada": "Camada 3",
    "mundo": "W2",
    "level": "143+",
    "local": "Feitoria Seok Cheon",
    "nome": "Ma Yuanyi",
    "spawns": []
  },
  {
    "key": "w3_budu",
    "camada": "Camada 3",
    "mundo": "W3",
    "level": "143+",
    "local": "Tumulo de Rockcut",
    "nome": "Budu",
    "spawns": [
      "03:30 AM",
      "09:30 AM",
      "03:30 PM",
      "09:30 PM"
    ]
  },
  {
    "key": "w3_gyo_besta_do_tumulo",
    "camada": "Camada 3",
    "mundo": "W3",
    "level": "143+",
    "local": "Necrópole de Nerfariox",
    "nome": "Gyo",
    "spawns": [
      "02:30 AM",
      "08:30 AM",
      "02:30 PM",
      "08:30 PM"
    ]
  },
  {
    "key": "w3_imperador_tatu_sombrio",
    "camada": "Camada 3",
    "mundo": "W3",
    "level": "143+",
    "local": "Planicie das Viboras Mostruosas",
    "nome": "Imperador Tatu Sobrio",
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
    "key": "w3_mara",
    "camada": "Camada 3",
    "mundo": "W3",
    "level": "143+",
    "local": "Tumulo de Rockcut",
    "nome": "Mara",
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
    "key": "w4_kurilaika",
    "camada": "Camada 3",
    "mundo": "W4",
    "level": "141+",
    "local": "Circulo de Selo Suzerano",
    "nome": "Kurilaika",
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
    "local": "Deserto da Fantasia",
    "nome": "Santidade Inabalável Nerfariox",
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
    "key": "w5_assombracao_destrutora_de_historias",
    "camada": "Camada 3",
    "mundo": "W5",
    "level": "143+",
    "local": "Templo Ilusório",
    "nome": "Assombração Destruidora de História",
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
    "key": "w5_faluk",
    "camada": "Camada 3",
    "mundo": "W5",
    "level": "143+",
    "local": "Grande Muralha de Sabuk",
    "nome": "Faluk",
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
    "key": "w6_asura_de_bicheon",
    "camada": "Camada 3",
    "mundo": "W6",
    "level": "150+",
    "local": "Cidade Bicheon",
    "nome": "Asura",
    "spawns": [
      "04:30 AM",
      "10:30 AM",
      "04:30 PM",
      "10:30 PM"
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
    "key": "w6_hong_yeom_transformada",
    "camada": "Camada 3",
    "mundo": "W6",
    "level": "150+",
    "local": "Abismo da Mina Abandonada",
    "nome": "Hong Yeom Transformada",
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
    "local": "Bosque Fantasma",
    "nome": "Wuihan",
    "spawns": [
      "05:30 AM",
      "11:30 AM",
      "05:30 PM",
      "11:30 PM"
    ]
  },
  {
    "key": "w6_yeticlops_depravado",
    "camada": "Camada 3",
    "mundo": "W6",
    "level": "150+",
    "local": "Labirinto Bicheon",
    "nome": "Yeticlops",
    "spawns": [
      "12:30 AM",
      "06:30 AM",
      "12:30 PM",
      "06:30 PM"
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
    "key": "w7_yiun",
    "camada": "Camada 3",
    "mundo": "W7",
    "level": "141+",
    "local": "Construção Principal do Culto Demôniaco",
    "nome": "Yiun",
    "spawns": [
      "02:00 AM",
      "05:00 AM",
      "08:00 AM",
      "11:00 AM",
      "02:00 PM",
      "05:00 PM",
      "08:00 PM",
      "11:00 PM"
    ]
  },
  {
    "key": "w8_yeo_wihuang",
    "camada": "Camada 3",
    "mundo": "W8",
    "level": "143 -",
    "local": "Circulo de Selo dos Gigantes Brancos",
    "nome": "Ye Wihuang",
    "spawns": [
      "01:00 AM",
      "05:00 AM",
      "09:00 AM",
      "01:00 PM",
      "05:00 PM",
      "09:00 PM"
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
      "04:30 AM",
      "10:30 AM",
      "04:30 PM",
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
    "key": "w1_tatu_gigante_da_carapaca_sombria",
    "camada": "Camada 1",
    "mundo": "W1",
    "level": "155+",
    "local": "Montanha dos Sete Vales",
    "nome": "Tatu Gigante de Carapaça Sombria",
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
    "local": "Montanha dos Sete Vales",
    "nome": "Yaksha dos Olhos Noturnos",
    "spawns": [
      "03:30 AM",
      "09:30 AM",
      "03:30 PM",
      "09:30 PM"
    ]
  },
  {
    "key": "w2_do_maeongryong",
    "camada": "Camada 1",
    "mundo": "W2",
    "level": "155+",
    "local": "Prisão Subterrânia",
    "nome": "Do Maengryong",
    "spawns": [
      "12:30 AM",
      "06:30 AM",
      "12:30 PM",
      "06:30 PM"
    ]
  },
  {
    "key": "w1_gwe_mukang",
    "camada": "Camada 1",
    "mundo": "W2",
    "level": "155+",
    "local": "Campo de Gelo do Dragão Noveno",
    "nome": "Gwe Mukang",
    "spawns": [
      "05:30 AM",
      "11:30 AM",
      "05:30 PM",
      "11:30 PM"
    ]
  },
  {
    "key": "w2_molgrash",
    "camada": "Camada 1",
    "mundo": "W2",
    "level": "155+",
    "local": "Prisão Subterrânia",
    "nome": "Molgrash",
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
    "key": "w2_wi_kwangryeong",
    "camada": "Camada 1",
    "mundo": "W2",
    "level": "155+",
    "local": "Palacio do Dragão Noveno",
    "nome": "Wi Kwangryeong",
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
    "key": "w3_bargan",
    "camada": "Camada 1",
    "mundo": "W3",
    "level": "155+",
    "local": "Templo das Hidras",
    "nome": "Bargan",
    "spawns": [
      "04:30 AM",
      "10:30 AM",
      "04:30 PM",
      "10:30 PM"
    ]
  },
  {
    "key": "w3_barkas",
    "camada": "Camada 1",
    "mundo": "W3",
    "level": "155+",
    "local": "Antiga Fortaleza dos Ancestrais",
    "nome": "Barkas",
    "spawns": [
      "03:30 AM",
      "09:30 AM",
      "03:30 PM",
      "09:30 PM"
    ]
  },
  {
    "key": "w3_bordo",
    "camada": "Camada 1",
    "mundo": "W3",
    "level": "155+",
    "local": "Abisso de Hidra",
    "nome": "Bordo",
    "spawns": [
      "05:30 AM",
      "11:30 AM",
      "05:30 PM",
      "11:30 PM"
    ]
  },
  {
    "key": "w3_kelis",
    "camada": "Camada 1",
    "mundo": "W3",
    "level": "155+",
    "local": "Desfiladeiro Congelado",
    "nome": "Kelis",
    "spawns": [
      "02:30 AM",
      "08:30 AM",
      "02:30 PM",
      "08:30 PM"
    ]
  },
  {
    "key": "w3_krog",
    "camada": "Camada 1",
    "mundo": "W3",
    "level": "155+",
    "local": "Ruinas do Nerfariox Primal",
    "nome": "Krog",
    "spawns": [
      "01:30 AM",
      "07:30 AM",
      "01:30 PM",
      "07:30 PM"
    ]
  },
  {
    "key": "w3_morg",
    "camada": "Camada 1",
    "mundo": "W3",
    "level": "155+",
    "local": "Templo das Hidras",
    "nome": "Morg",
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
    "key": "w3_talasa",
    "camada": "Camada 1",
    "mundo": "W3",
    "level": "155+",
    "local": "Desfiladeiro Congelado",
    "nome": "Talasa",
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
  }
];
