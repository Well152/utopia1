// Sprites da natureza gerados a partir do "Stylized Nature MegaKit" (Quaternius, licença CC0),
// renderizados no ângulo da câmera do jogo. Arquivos em /public/nature.
// w/h = tamanho de exibição; ax/ay = ponto da base (onde a árvore encosta no chão).
export type NatureSprite = { f: string; w: number; h: number; ax: number; ay: number };
export const NATURE: Record<string, NatureSprite[]> = {
 "tree": [
  {
   "f": "commontree-1.webp",
   "w": 76.0,
   "h": 135.5,
   "ax": 39.2,
   "ay": 123.5
  },
  {
   "f": "commontree-2.webp",
   "w": 82.0,
   "h": 138.5,
   "ax": 41.6,
   "ay": 126.6
  },
  {
   "f": "commontree-3.webp",
   "w": 74.5,
   "h": 174.5,
   "ax": 36.4,
   "ay": 162.8
  },
  {
   "f": "commontree-4.webp",
   "w": 70.5,
   "h": 174.0,
   "ax": 32.4,
   "ay": 162.4
  },
  {
   "f": "commontree-5.webp",
   "w": 66.5,
   "h": 135.5,
   "ax": 35.1,
   "ay": 123.9
  },
  {
   "f": "birch-1.webp",
   "w": 97.5,
   "h": 205.9,
   "ax": 47.0,
   "ay": 197.8
  },
  {
   "f": "birch-2.webp",
   "w": 102.2,
   "h": 191.9,
   "ax": 45.1,
   "ay": 182.8
  },
  {
   "f": "birch-3.webp",
   "w": 120.1,
   "h": 193.4,
   "ax": 47.6,
   "ay": 185.3
  }
 ],
 "cherry": [
  {
   "f": "cherryblossom-1.webp",
   "w": 171.7,
   "h": 211.0,
   "ax": 88.5,
   "ay": 197.4
  },
  {
   "f": "cherryblossom-2.webp",
   "w": 174.6,
   "h": 207.4,
   "ax": 36.6,
   "ay": 193.2
  },
  {
   "f": "cherryblossom-3.webp",
   "w": 234.0,
   "h": 220.3,
   "ax": 65.9,
   "ay": 207.6
  }
 ],
 "pine": [
  {
   "f": "pine-1.webp",
   "w": 97.5,
   "h": 133.0,
   "ax": 48.5,
   "ay": 125.2
  },
  {
   "f": "pine-2.webp",
   "w": 112.5,
   "h": 133.5,
   "ax": 56.8,
   "ay": 125.8
  },
  {
   "f": "pine-3.webp",
   "w": 72.0,
   "h": 134.0,
   "ax": 42.3,
   "ay": 126.5
  },
  {
   "f": "pine-4.webp",
   "w": 114.5,
   "h": 186.0,
   "ax": 57.0,
   "ay": 175.6
  },
  {
   "f": "pine-5.webp",
   "w": 125.5,
   "h": 167.5,
   "ax": 58.9,
   "ay": 156.8
  }
 ],
 "bush": [
  {
   "f": "bush-common-flowers.webp",
   "w": 38.0,
   "h": 34.0,
   "ax": 17.1,
   "ay": 27.8
  },
  {
   "f": "bush-large.webp",
   "w": 70.0,
   "h": 63.5,
   "ax": 30.4,
   "ay": 50.8
  },
  {
   "f": "bush-large-flowers.webp",
   "w": 78.0,
   "h": 63.5,
   "ax": 33.5,
   "ay": 50.8
  }
 ],
 "rock": [
  {
   "f": "rock-medium-1.webp",
   "w": 67.5,
   "h": 55.0,
   "ax": 29.7,
   "ay": 39.9
  },
  {
   "f": "rock-medium-2.webp",
   "w": 63.5,
   "h": 55.5,
   "ax": 26.8,
   "ay": 41.8
  },
  {
   "f": "rock-medium-3.webp",
   "w": 71.0,
   "h": 65.0,
   "ax": 23.9,
   "ay": 44.5
  },
  {
   "f": "rock-medium-4.webp",
   "w": 78.5,
   "h": 66.5,
   "ax": 27.4,
   "ay": 40.6
  },
  {
   "f": "rock-big-1.webp",
   "w": 106.5,
   "h": 115.0,
   "ax": 58.5,
   "ay": 94.6
  }
 ],
 "deadtree": [
  {
   "f": "deadtree-1.webp",
   "w": 125.5,
   "h": 188.5,
   "ax": 53.5,
   "ay": 175.2
  },
  {
   "f": "deadtree-2.webp",
   "w": 137.5,
   "h": 194.5,
   "ax": 48.9,
   "ay": 181.7
  },
  {
   "f": "deadtree-3.webp",
   "w": 130.5,
   "h": 246.5,
   "ax": 78.7,
   "ay": 232.2
  },
  {
   "f": "deadtree-4.webp",
   "w": 162.0,
   "h": 238.5,
   "ax": 68.7,
   "ay": 221.8
  },
  {
   "f": "deadtree-5.webp",
   "w": 170.0,
   "h": 312.5,
   "ax": 80.9,
   "ay": 295.1
  },
  {
   "f": "twistedtree-1.webp",
   "w": 181.3,
   "h": 222.9,
   "ax": 27.9,
   "ay": 209.9
  },
  {
   "f": "twistedtree-2.webp",
   "w": 141.8,
   "h": 245.0,
   "ax": 88.7,
   "ay": 233.0
  }
 ]
};
