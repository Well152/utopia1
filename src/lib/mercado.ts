/**
 * Cotações da aba Mercado.
 * - WEMIX, USDT e real: API pública da CoinGecko (sem chave, limite de poucas chamadas por minuto).
 * - DRACO: API oficial da WeMade, a mesma que alimenta xdraco.com/token/price.
 */
export type Ponto = { t: number; v: number };
export type Cotacao = { usd: number; var24h: number | null };
export type MoedaId = "WEMIX" | "DRACO" | "USDT" | "BRL";
export type Precos = {
  WEMIX: Cotacao;
  USDT: Cotacao;
  /** quanto vale 1 real em dólar */
  BRL: Cotacao;
  /** quanto vale 1 dólar (USDT) em reais */
  dolarEmReais: number;
  /** variação do dólar em reais nas últimas 24h */
  varDolar: number | null;
  recorde: { v: number; t: number };
};
export type ComHora<T> = { dados: T; em: number; velho: boolean };

const CG = "https://api.coingecko.com/api/v3";
const WM = "https://webapi.mir4global.com/wallet/prices/draco";

/** Guarda a última resposta boa no navegador: poupa chamadas e segura a tela se a fonte falhar. */
async function comCache<T>(
  chave: string,
  validade: number,
  buscar: () => Promise<T>,
): Promise<ComHora<T>> {
  const k = `mercado:v1:${chave}`;
  let salvo: { dados: T; em: number } | null = null;
  try {
    salvo = JSON.parse(localStorage.getItem(k) ?? "null");
  } catch {
    /* sem armazenamento: segue sem cache */
  }
  if (salvo && Date.now() - salvo.em < validade) return { ...salvo, velho: false };
  try {
    const novo = { dados: await buscar(), em: Date.now() };
    try {
      localStorage.setItem(k, JSON.stringify(novo));
    } catch {
      /* idem */
    }
    return { ...novo, velho: false };
  } catch (e) {
    if (salvo) return { ...salvo, velho: true };
    throw e;
  }
}

async function json(url: string, init?: RequestInit) {
  const r = await fetch(url, init);
  if (!r.ok) throw new Error(`Cotação indisponível (${r.status})`);
  return r.json();
}

function positivo(x: unknown): number {
  const n = Number(x);
  if (!Number.isFinite(n) || n <= 0) throw new Error("Cotação inválida");
  return n;
}
const numeroOuNulo = (x: unknown) => (typeof x === "number" && Number.isFinite(x) ? x : null);

export const buscarPrecos = () =>
  comCache<Precos>("precos", 110_000, async () => {
    const [lista, real] = await Promise.all([
      json(`${CG}/coins/markets?vs_currency=usd&ids=wemix-token,tether`),
      json(`${CG}/simple/price?ids=tether&vs_currencies=brl&include_24hr_change=true`),
    ]);
    const wemix = lista.find((m: { id: string }) => m.id === "wemix-token");
    const usdt = lista.find((m: { id: string }) => m.id === "tether");
    const dolarEmReais = positivo(real?.tether?.brl);
    const usdtUsd = positivo(usdt?.current_price);
    const varDolar = numeroOuNulo(real?.tether?.brl_24h_change);
    return {
      WEMIX: {
        usd: positivo(wemix?.current_price),
        var24h: numeroOuNulo(wemix?.price_change_percentage_24h),
      },
      USDT: { usd: usdtUsd, var24h: numeroOuNulo(usdt?.price_change_percentage_24h) },
      // se o dólar sobe em reais, o real cai em dólar
      BRL: {
        usd: usdtUsd / dolarEmReais,
        var24h: varDolar === null ? null : (100 / (100 + varDolar) - 1) * 100,
      },
      dolarEmReais,
      varDolar,
      recorde: { v: positivo(wemix?.ath), t: Date.parse(wemix?.ath_date) },
    };
  });

const historico = (dias: number) => async (): Promise<Ponto[]> => {
  const j = await json(`${CG}/coins/wemix-token/market_chart?vs_currency=usd&days=${dias}`);
  const pontos = (j?.prices ?? [])
    .map(([t, v]: [number, number]) => ({ t, v }))
    .filter((p: Ponto) => p.v > 0);
  if (pontos.length < 2) throw new Error("Histórico vazio");
  return pontos;
};
/** 365 pontos diários */
export const buscarAno = () => comCache("wemix365", 30 * 60_000, historico(365));
/** pontos de hora em hora */
export const buscarSemana = () => comCache("wemix7", 10 * 60_000, historico(7));

/** DRACO das últimas 24 horas, de 5 em 5 minutos. */
export const buscarDraco = () =>
  comCache<Ponto[]>("draco", 4 * 60_000, async () => {
    const j = await json(`${WM}/daily`, { method: "POST" });
    const pontos = (j?.data ?? [])
      .map((p: { CreatedDT: string; USDDracoRate: string }) => ({
        t: Date.parse(`${p.CreatedDT.replace(" ", "T")}Z`),
        v: Number(p.USDDracoRate),
      }))
      .filter((p: Ponto) => p.v > 0 && Number.isFinite(p.t));
    if (!pontos.length) throw new Error("DRACO indisponível");
    return pontos;
  });

/* ---------- Análise ---------- */

const DIA = 86_400_000;
export const variacao = (de: number, para: number) => (para / de - 1) * 100;
export const ultimosDias = (
  pontos: Ponto[],
  dias: number,
  agora = pontos[pontos.length - 1]?.t ?? 0,
) => pontos.filter((p) => p.t >= agora - dias * DIA);
export const maior = (pontos: Ponto[]) => pontos.reduce((a, b) => (b.v > a.v ? b : a));
export const menor = (pontos: Ponto[]) => pontos.reduce((a, b) => (b.v < a.v ? b : a));

export type Alta = { inicio: Ponto; topo: Ponto; emAndamento: boolean };

/** Última alta relevante: subida de pelo menos 15% que só termina quando o preço devolve 15%. */
export function ultimaAlta(pontos: Ponto[], corte = 0.15): Alta | null {
  let fundo = pontos[0];
  let topo = pontos[0];
  let direcao = 0;
  let inicio: Ponto | null = null;
  let ultima: Alta | null = null;
  for (const p of pontos) {
    if (direcao >= 0 && p.v > topo.v) topo = p;
    if (direcao <= 0 && p.v < fundo.v) fundo = p;
    if (direcao >= 0 && p.v <= topo.v * (1 - corte)) {
      if (inicio) ultima = { inicio, topo, emAndamento: false };
      inicio = null;
      direcao = -1;
      fundo = p;
    } else if (direcao <= 0 && p.v >= fundo.v * (1 + corte)) {
      inicio = fundo;
      direcao = 1;
      topo = p;
    }
  }
  return inicio ? { inicio, topo, emAndamento: true } : ultima;
}

/** Índice de força relativa (0 a 100), média de Wilder. */
export function rsi(valores: number[], n = 14): number | null {
  if (valores.length <= n) return null;
  let ganho = 0;
  let perda = 0;
  for (let i = 1; i < valores.length; i++) {
    const d = valores[i] - valores[i - 1];
    const g = Math.max(d, 0);
    const q = Math.max(-d, 0);
    if (i <= n) {
      ganho += g / n;
      perda += q / n;
    } else {
      ganho = (ganho * (n - 1) + g) / n;
      perda = (perda * (n - 1) + q) / n;
    }
  }
  if (perda === 0) return ganho === 0 ? 50 : 100;
  return 100 - 100 / (1 + ganho / perda);
}

/** +1 = preço alto para vender, -1 = preço baixo para vender, 0 = neutro */
export type Criterio = { nome: string; valor: string; explica: string; voto: -1 | 0 | 1 };
export type Sinal = { nivel: "alto" | "neutro" | "baixo"; soma: number; criterios: Criterio[] };

const pct = (n: number) => `${Math.abs(n).toLocaleString("pt-BR", { maximumFractionDigits: 0 })}%`;

export function sinalDeVenda(ano: Ponto[]): Sinal {
  const atual = ano[ano.length - 1].v;
  const d90 = ultimosDias(ano, 90);
  const min = menor(d90).v;
  const max = maior(d90).v;
  const pos = max > min ? ((atual - min) / (max - min)) * 100 : 50;
  const d30 = ultimosDias(ano, 30);
  const media = d30.reduce((s, p) => s + p.v, 0) / d30.length;
  const dif = variacao(media, atual);
  const forca = rsi(ano.map((p) => p.v)) ?? 50;
  const alta = ultimaAlta(ano);
  const doTopo = alta ? variacao(alta.topo.v, atual) : 0;

  const criterios: Criterio[] = [
    {
      nome: "Faixa dos últimos 90 dias",
      valor: `${Math.round(pos)} de 100`,
      explica: "0 é o menor preço do período e 100 é o maior.",
      voto: pos >= 67 ? 1 : pos <= 33 ? -1 : 0,
    },
    {
      nome: "Comparado à média de 30 dias",
      valor: `${pct(dif)} ${dif >= 0 ? "acima" : "abaixo"}`,
      explica: "Conta quando passa de 10% para cima ou para baixo.",
      voto: dif >= 10 ? 1 : dif <= -10 ? -1 : 0,
    },
    {
      nome: "Força da subida (RSI)",
      valor: `${Math.round(forca)} de 100`,
      explica: "Acima de 70 subiu rápido demais; abaixo de 30 caiu rápido demais.",
      voto: forca >= 70 ? 1 : forca <= 30 ? -1 : 0,
    },
    {
      nome: "Distância do último topo",
      valor: alta ? `${pct(doTopo)} ${doTopo <= 0 ? "abaixo" : "acima"}` : "sem alta recente",
      explica: "Perto do topo (até 5%) ajuda; mais de 20% abaixo atrapalha.",
      voto: !alta ? 0 : doTopo >= -5 ? 1 : doTopo <= -20 ? -1 : 0,
    },
  ];
  const soma = criterios.reduce((s, c) => s + c.voto, 0);
  return { nivel: soma >= 2 ? "alto" : soma <= -2 ? "baixo" : "neutro", soma, criterios };
}
