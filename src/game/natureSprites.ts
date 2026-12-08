// Sprites da natureza gerados a partir do "Stylized Nature MegaKit" (Quaternius, licença CC0),
// renderizados no ângulo da câmera do jogo. Arquivos em /public/nature.
// w/h = tamanho de exibição; ax/ay = ponto da base (onde a árvore encosta no chão).
export type NatureSprite = { f: string; w: number; h: number; ax: number; ay: number };
export const NATURE: Record<string, NatureSprite[]> = {
 "tree": [
  {
   "f": "commontree-1.webp",
   "w": 76.5,
   "h": 135.5,
   "ax": 39.0,
   "ay": 124.5
  },
  {
   "f": "commontree-2.webp",
   "w": 81.5,
   "h": 138.5,
   "ax": 41.2,
   "ay": 127.3
  },
  {
   "f": "commontree-3.webp",
   "w": 73.0,
   "h": 174.5,
   "ax": 35.5,
   "ay": 163.7
  },
  {
   "f": "commontree-4.webp",
   "w": 69.0,
   "h": 174.0,
   "ax": 31.7,
   "ay": 163.2
  },
  {
   "f": "commontree-5.webp",
   "w": 65.5,
   "h": 135.5,
   "ax": 34.5,
   "ay": 124.7
  },
  {
   "f": "birch-1.webp",
   "w": 96.5,
   "h": 206.0,
   "ax": 46.7,
   "ay": 198.2
  },
  {
   "f": "birch-2.webp",
   "w": 102.0,
   "h": 192.0,
   "ax": 44.7,
   "ay": 183.6
  },
  {
   "f": "birch-3.webp",
   "w": 120.0,
   "h": 193.5,
   "ax": 47.0,
   "ay": 185.7
  }
 ],
 "cherry": [
  {
   "f": "cherryblossom-1.webp",
   "w": 171.5,
   "h": 211.0,
   "ax": 88.4,
   "ay": 197.9
  },
  {
   "f": "cherryblossom-2.webp",
   "w": 174.0,
   "h": 207.5,
   "ax": 35.9,
   "ay": 193.8
  },
  {
   "f": "cherryblossom-3.webp",
   "w": 234.0,
   "h": 220.5,
   "ax": 65.4,
   "ay": 208.2
  }
 ],
 "pine": [
  {
   "f": "pine-1.webp",
   "w": 97.5,
   "h": 133.0,
   "ax": 48.4,
   "ay": 126.3
  },
  {
   "f": "pine-2.webp",
   "w": 113.0,
   "h": 133.5,
   "ax": 57.0,
   "ay": 126.6
  },
  {
   "f": "pine-3.webp",
   "w": 71.0,
   "h": 134.0,
   "ax": 41.7,
   "ay": 127.3
  },
  {
   "f": "pine-4.webp",
   "w": 114.0,
   "h": 186.0,
   "ax": 56.4,
   "ay": 176.6
  },
  {
   "f": "pine-5.webp",
   "w": 126.0,
   "h": 167.5,
   "ax": 58.6,
   "ay": 157.9
  }
 ],
 "bush": [
  {
   "f": "bush-common-flowers.webp",
   "w": 38.0,
   "h": 34.0,
   "ax": 17.0,
   "ay": 27.8
  },
  {
   "f": "bush-large.webp",
   "w": 71.0,
   "h": 63.5,
   "ax": 30.5,
   "ay": 51.6
  },
  {
   "f": "bush-large-flowers.webp",
   "w": 78.5,
   "h": 63.5,
   "ax": 33.5,
   "ay": 51.6
  }
 ],
 "rock": [
  {
   "f": "rock-medium-1.webp",
   "w": 68.0,
   "h": 55.0,
   "ax": 29.8,
   "ay": 40.3
  },
  {
   "f": "rock-medium-2.webp",
   "w": 64.5,
   "h": 55.5,
   "ax": 26.9,
   "ay": 42.4
  },
  {
   "f": "rock-medium-3.webp",
   "w": 71.0,
   "h": 65.0,
   "ax": 23.3,
   "ay": 44.8
  },
  {
   "f": "rock-medium-4.webp",
   "w": 79.0,
   "h": 66.5,
   "ax": 27.3,
   "ay": 40.7
  },
  {
   "f": "rock-big-1.webp",
   "w": 106.0,
   "h": 115.0,
   "ax": 58.1,
   "ay": 95.2
  }
 ],
 "deadtree": [
  {
   "f": "deadtree-1.webp",
   "w": 125.0,
   "h": 188.5,
   "ax": 53.0,
   "ay": 175.9
  },
  {
   "f": "deadtree-2.webp",
   "w": 136.0,
   "h": 194.5,
   "ax": 47.9,
   "ay": 182.2
  },
  {
   "f": "deadtree-3.webp",
   "w": 129.5,
   "h": 246.5,
   "ax": 78.1,
   "ay": 233.3
  },
  {
   "f": "deadtree-4.webp",
   "w": 161.5,
   "h": 238.5,
   "ax": 68.0,
   "ay": 222.8
  },
  {
   "f": "deadtree-5.webp",
   "w": 169.0,
   "h": 312.5,
   "ax": 80.2,
   "ay": 296.2
  },
  {
   "f": "twistedtree-1.webp",
   "w": 181.5,
   "h": 223.0,
   "ax": 27.3,
   "ay": 210.4
  },
  {
   "f": "twistedtree-2.webp",
   "w": 141.5,
   "h": 245.0,
   "ax": 88.5,
   "ay": 233.6
  }
 ]
};
