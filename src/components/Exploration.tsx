import { useState } from "react";

type Lugar = {
  id: string;
  nome: string;
  x: number;
  y: number;
  lado?: "esq" | "dir";
  linha: string;
  texto: string;
};

const LUGARES: Lugar[] = [
  {
    id: "geladas",
    nome: "Montanhas Congeladas",
    x: 12,
    y: 18,
    lado: "esq",
    linha: "Neve e cachoeira",
    texto: "O canto mais alto do mapa. A água desce gelada da serra até a vila.",
  },
  {
    id: "floresta",
    nome: "Floresta Mística",
    x: 30,
    y: 26,
    linha: "Mata fechada",
    texto: "Árvores altas entre as montanhas e o castelo. O caminho some no verde.",
  },
  {
    id: "capital",
    nome: "Capital Utopia",
    x: 50,
    y: 14,
    linha: "O coração do mapa",
    texto: "Castelo de telhado escuro, praça de cerejeiras e o portão violeta. A rua de baixo é do Mercador e do Ferreiro.",
  },
  {
    id: "sombrias",
    nome: "Terras Sombrias",
    x: 86,
    y: 16,
    lado: "dir",
    linha: "Castelo negro",
    texto: "Torres escuras e cristais roxos, do outro lado da capital.",
  },
  {
    id: "vila",
    nome: "Vila Agrícola",
    x: 14,
    y: 48,
    lado: "esq",
    linha: "Moinho e plantação",
    texto: "Casas de telhado vermelho, o moinho e os campos amarelos, antes do porto.",
  },
  {
    id: "porto",
    nome: "Porto Real",
    x: 17,
    y: 80,
    lado: "esq",
    linha: "Farol e navio",
    texto: "O cais de madeira, o farol listrado e o navio ancorado na baía.",
  },
  {
    id: "minas",
    nome: "Minas Profundas",
    x: 48,
    y: 67,
    linha: "A boca da caverna",
    texto: "Pedra aberta no centro do mapa, com luz lá dentro e uma queda d'água na frente.",
  },
  {
    id: "deserto",
    nome: "Deserto Ardente",
    x: 86,
    y: 50,
    lado: "dir",
    linha: "Areia e portal",
    texto: "Cactos, colunas secas e o portal laranja na borda do mapa.",
  },
  {
    id: "ruinas",
    nome: "Ruínas Antigas",
    x: 78,
    y: 74,
    linha: "Cristal azul",
    texto: "Colunas quebradas e o obelisco azul no canto de baixo.",
  },
];

const RUA = [
  {
    id: "mercador",
    nome: "Mercador",
    texto: "As barracas ficam à esquerda da praça, na sombra das cerejeiras.",
  },
  {
    id: "ferreiro",
    nome: "Ferreiro",
    texto: "A forja fica do outro lado da ponte, perto das bandeiras roxas.",
  },
] as const;

export function Exploration() {
  const [id, setId] = useState("capital");
  const [rua, setRua] = useState<(typeof RUA)[number]["id"] | null>(null);
  const lugar = LUGARES.find((l) => l.id === id) ?? LUGARES[2];
  const detalhe = lugar.id === "capital" ? RUA.find((r) => r.id === rua) : null;

  function escolher(proximo: string) {
    setId(proximo);
    setRua(null);
  }

  return (
    <section className="xm">
      <style>{CSS}</style>
      <div className="xm-mapa">
        <img src="/exploracao/mundo.jpg" alt="Mapa de Utopia" />
        {LUGARES.map((l) => (
          <button
            key={l.id}
            type="button"
            className={`xm-pin${l.lado ? ` ${l.lado}` : ""}${l.id === lugar.id ? " on" : ""}`}
            style={{ left: `${l.x}%`, top: `${l.y}%` }}
            onClick={() => escolher(l.id)}
          >
            <i />
            <span>{l.nome}</span>
          </button>
        ))}
        <div className="xm-liss" style={{ left: `${lugar.x}%`, top: `${lugar.y}%` }} aria-hidden>
          <svg viewBox="0 0 32 44" width="32" height="44">
            <ellipse cx="16" cy="41" rx="8" ry="2.4" fill="rgba(168,85,247,.7)" />
            <path d="M11 24h10l-1 8-4 5-4-5z" fill="#24182f" />
            <path d="M7 23l5 1M25 23l-5 1" stroke="#d8b4fe" strokeWidth="1.6" strokeLinecap="round" />
            <path d="M8 16c0-7 16-7 16 0 0 5-2 7-4 8v1H12v-1c-2-1-4-3-4-8z" fill="#f7b6d2" />
          </svg>
        </div>
      </div>

      <aside className="xm-ficha">
        <p className="xm-olho">Mapa de Utopia</p>
        <h1>{lugar.nome}</h1>
        <p className="xm-linha">{lugar.linha}</p>
        <p className="xm-texto">{detalhe ? detalhe.texto : lugar.texto}</p>

        {lugar.id === "capital" ? (
          <div className="xm-capital">
            <img src="/exploracao/capital.jpg" alt="Praça da Capital Utopia, com o castelo e as cerejeiras" />
            <div className="xm-rua">
              {RUA.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  className={rua === r.id ? "on" : ""}
                  onClick={() => setRua(rua === r.id ? null : r.id)}
                >
                  {r.nome}
                </button>
              ))}
            </div>
          </div>
        ) : null}

        <ul className="xm-lista">
          {LUGARES.map((l) => (
            <li key={l.id}>
              <button type="button" className={l.id === lugar.id ? "on" : ""} onClick={() => escolher(l.id)}>
                <strong>{l.nome}</strong>
                <span>{l.linha}</span>
              </button>
            </li>
          ))}
        </ul>
      </aside>
    </section>
  );
}

const CSS = `
.xm { display: grid; grid-template-columns: minmax(0, 1.7fr) minmax(260px, .8fr); gap: 1rem; align-items: start; }
.xm-mapa { position: relative; border-radius: 18px; overflow: hidden; background: #120c1c; box-shadow: 0 18px 40px rgba(0,0,0,.28); }
.xm-mapa > img { display: block; width: 100%; height: auto; }
.xm-pin {
  position: absolute; z-index: 2; transform: translate(-50%, -8px);
  display: flex; flex-direction: column; align-items: center; gap: 2px;
  background: none; border: 0; padding: 0; cursor: pointer; color: #fff;
}
.xm-pin.esq { align-items: flex-start; transform: translate(0, -8px); }
.xm-pin.dir { align-items: flex-end; transform: translate(-100%, -8px); }
.xm-pin i {
  width: 12px; height: 12px; border-radius: 50%;
  background: #f4e7ff; border: 2px solid #6d28d9;
  box-shadow: 0 0 0 4px rgba(109,40,217,.28);
}
.xm-pin span {
  font-size: 11px; line-height: 1.15; font-weight: 700; letter-spacing: .01em;
  padding: 2px 6px; border-radius: 999px;
  background: rgba(18,10,28,.78); text-shadow: 0 1px 2px #000;
  white-space: nowrap;
}
.xm-pin.on i { background: #e9d5ff; box-shadow: 0 0 0 6px rgba(192,132,252,.45); }
.xm-pin.on span { background: #6d28d9; }
.xm-liss { position: absolute; z-index: 3; transform: translate(-50%, -115%); transition: left .55s ease, top .55s ease; pointer-events: none; filter: drop-shadow(0 4px 3px rgba(0,0,0,.45)); }
.xm-ficha {
  background: rgba(18,12,28,.92); color: #f6f0ff; border: 1px solid rgba(196,160,255,.22);
  border-radius: 18px; padding: 1rem 1rem 1.1rem;
  display: flex; flex-direction: column; max-height: calc(100vh - 6.5rem);
}
.xm-olho { margin: 0; font-size: 12px; letter-spacing: .14em; text-transform: uppercase; color: #c4b5fd; }
.xm-ficha h1 { margin: .25rem 0 0; font-size: 1.55rem; line-height: 1.15; }
.xm-linha { margin: .35rem 0 0; color: #ddd6fe; font-size: .92rem; }
.xm-texto { margin: .55rem 0 0; color: #efe8fb; line-height: 1.45; }
.xm-capital { margin-top: .9rem; }
.xm-capital img { display: block; width: 100%; height: auto; border-radius: 12px; }
.xm-rua { display: flex; gap: .5rem; margin-top: .55rem; }
.xm-rua button, .xm-lista button {
  font: inherit; cursor: pointer; color: #f6f0ff;
  background: rgba(255,255,255,.06); border: 1px solid rgba(196,160,255,.28); border-radius: 999px;
}
.xm-rua button { padding: .4rem .8rem; }
.xm-rua button.on, .xm-lista button.on { background: #6d28d9; border-color: #6d28d9; }
.xm-lista { list-style: none; margin: 1rem 0 0; padding: 0; display: grid; gap: .35rem; overflow: auto; min-height: 0; }
.xm-lista button { width: 100%; text-align: left; border-radius: 12px; padding: .45rem .7rem; display: flex; flex-direction: column; gap: 1px; }
.xm-lista strong { font-size: .92rem; }
.xm-lista span { font-size: .78rem; color: #d6ccf0; }
@media (max-width: 860px) {
  .xm { grid-template-columns: 1fr; }
  .xm-ficha { max-height: none; }
  .xm-pin span { display: none; }
  .xm-pin.on span { display: block; }
}
`;
