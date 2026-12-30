import { useMemo, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, Bell, Coins, Info, Minus, Trophy } from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceDot,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { PageHeader } from "@/components/PageHeader";
import { Switch } from "@/components/ui/switch";
import { PASSOS, permissao, useAlertaMoeda, type MoedaAlerta } from "@/hooks/use-alerta-moeda";
import {
  buscarAno,
  buscarDraco,
  buscarPrecos,
  buscarSemana,
  maior,
  menor,
  sinalDeVenda,
  ultimaAlta,
  ultimosDias,
  variacao,
  type Cotacao,
  type MoedaId,
  type Ponto,
  type Sinal,
} from "@/lib/mercado";

const EIXO = { fontSize: 11, fill: "var(--color-muted-foreground)" };
const PERIODOS = [
  { dias: 7, nome: "7 dias" },
  { dias: 30, nome: "30 dias" },
  { dias: 90, nome: "90 dias" },
  { dias: 365, nome: "1 ano" },
];

const num = (n: number, casas: number) =>
  n.toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas });
const casasDe = (n: number) => (n >= 1 ? 2 : 4);
const usd = (n: number) => `US$ ${num(n, casasDe(n))}`;
const brl = (n: number) => `R$ ${num(n, casasDe(n))}`;
const porcento = (n: number) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${num(Math.abs(n), 1)}%`;
// os pontos diários são de 00:00 UTC; no fuso do Brasil cairiam no dia anterior
const dia = (t: number, ano = false) =>
  new Date(t).toLocaleDateString("pt-BR", {
    timeZone: "UTC",
    day: "2-digit",
    month: "2-digit",
    ...(ano ? { year: "numeric" } : {}),
  });
const hora = (t: number) =>
  new Date(t).toLocaleString("pt-BR", {
    timeZone: "America/Sao_Paulo",
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });

const VERDE = "color-mix(in oklab, var(--color-success) 80%, white)";
const VERMELHO = "color-mix(in oklab, var(--color-destructive) 78%, white)";
const parado = (v: number) => Math.abs(v) < 0.05;
const corDe = (v: number) =>
  parado(v) ? "var(--color-muted-foreground)" : v > 0 ? VERDE : VERMELHO;

/** Subiu = verde, caiu = vermelho, sempre com seta e sinal. */
function Variacao({ v, sufixo }: { v: number | null; sufixo?: string }) {
  if (v === null) return <span className="text-xs text-muted-foreground">—</span>;
  const cor = corDe(v);
  const Icone = parado(v) ? Minus : v > 0 ? ArrowUp : ArrowDown;
  return (
    <span className="inline-flex items-center gap-2 text-xs">
      <span
        className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[13px] font-bold tabular-nums"
        style={{ color: cor, background: `color-mix(in oklab, ${cor} 16%, transparent)` }}
      >
        <Icone className="h-3.5 w-3.5" strokeWidth={3} aria-hidden />
        {parado(v) ? "estável" : porcento(v)}
      </span>
      {sufixo && <span className="text-muted-foreground">{sufixo}</span>}
    </span>
  );
}

/** Logos oficiais, servidos pela CoinGecko e pela WeMade. O real não tem logo: usa o símbolo. */
const LOGOS: Partial<Record<MoedaId, string>> = {
  WEMIX:
    "https://coin-images.coingecko.com/coins/images/12998/large/wemixcoin_color_200.png?1696512788",
  DRACO: "https://file.mir4global.com/xdraco/dist/img/token/draco.webp",
  USDT: "https://coin-images.coingecko.com/coins/images/325/large/Tether.png?1696501661",
};

function Logo({ moeda, className = "h-9 w-9" }: { moeda: MoedaId; className?: string }) {
  const [falhou, setFalhou] = useState(false);
  const src = LOGOS[moeda];
  if (!src || falhou)
    return (
      <span
        className={`grid shrink-0 place-items-center rounded-full text-[11px] font-bold ${moeda === "BRL" ? "bg-[#0b7a3b] text-white" : "bg-primary/20 text-foreground"} ${className}`}
        aria-hidden
      >
        {moeda === "BRL" ? "R$" : moeda[0]}
      </span>
    );
  return (
    <img
      src={src}
      alt=""
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setFalhou(true)}
      className={`shrink-0 rounded-full object-contain ${className}`}
    />
  );
}

function Cartao({
  moeda,
  sigla,
  nome,
  valor,
  apoio,
  cotacao,
}: {
  moeda: MoedaId;
  sigla: string;
  nome: string;
  valor: string;
  apoio: string;
  cotacao: Cotacao | null;
}) {
  return (
    <div className="command-metric p-4 sm:p-5">
      <div className="mb-3 flex items-center gap-2.5">
        <Logo moeda={moeda} />
        <div className="min-w-0 leading-tight">
          <p className="text-sm font-bold text-foreground">{sigla}</p>
          <p className="truncate text-[11px] text-muted-foreground">{nome}</p>
        </div>
      </div>
      <p className="text-xl font-semibold tabular-nums text-foreground sm:text-2xl">{valor}</p>
      <p className="mt-0.5 text-xs tabular-nums text-muted-foreground">{apoio}</p>
      <div className="mt-3">{cotacao && <Variacao v={cotacao.var24h} sufixo="em 24h" />}</div>
    </div>
  );
}

function Dica({
  active,
  payload,
  horas,
}: {
  active?: boolean;
  payload?: { payload: Ponto }[];
  horas: boolean;
}) {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload;
  return (
    <div className="rounded-lg border border-border bg-popover px-3 py-2 text-xs shadow-xl">
      <p className="text-muted-foreground">{horas ? hora(p.t) : dia(p.t, true)}</p>
      <p className="mt-0.5 font-semibold tabular-nums text-foreground">{usd(p.v)}</p>
    </div>
  );
}

function Aviso({ children }: { children: ReactNode }) {
  return (
    <p className="grid min-h-40 place-items-center px-4 text-center text-sm text-muted-foreground">
      {children}
    </p>
  );
}

function Grafico({ ano, dolar }: { ano: Ponto[]; dolar: number | null }) {
  const [dias, setDias] = useState(30);
  const semana = useQuery({
    queryKey: ["mercado", "semana"],
    queryFn: buscarSemana,
    enabled: dias === 7,
    staleTime: 10 * 60_000,
    retry: 1,
  });
  const horas = dias === 7 && !!semana.data;
  const pontos = useMemo(
    () => (dias === 7 && semana.data ? semana.data.dados : ultimosDias(ano, dias)),
    [ano, dias, semana.data],
  );
  const topo = maior(pontos);
  const fundo = menor(pontos);
  const atual = pontos[pontos.length - 1].v;
  const cor = corDe(variacao(pontos[0].v, atual));
  const folga = (topo.v - fundo.v) * 0.18 || topo.v * 0.05;
  const base = Math.max(0, fundo.v - folga);
  const teto = topo.v + folga;
  const marcas = [0, 1, 2, 3, 4].map((i) => base + ((teto - base) * i) / 4);

  return (
    <section className="command-panel p-5">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-base font-semibold text-foreground">
            <Logo moeda="WEMIX" className="h-6 w-6" /> Andamento do WEMIX
          </h2>
          <p className="mt-1 flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span className="text-2xl font-semibold tabular-nums text-foreground">
              {usd(atual)}
            </span>
            {dolar && (
              <span className="text-sm tabular-nums text-muted-foreground">
                {brl(atual * dolar)}
              </span>
            )}
            <Variacao
              v={variacao(pontos[0].v, atual)}
              sufixo={dias === 365 ? "em 1 ano" : `em ${dias} dias`}
            />
          </p>
        </div>
        <div
          className="flex gap-1 rounded-lg border border-border bg-background/40 p-1"
          role="group"
          aria-label="Período do gráfico"
        >
          {PERIODOS.map((p) => (
            <button
              key={p.dias}
              onClick={() => setDias(p.dias)}
              aria-pressed={dias === p.dias}
              className={`rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors ${dias === p.dias ? "bg-primary/20 text-foreground" : "text-muted-foreground hover:text-foreground"}`}
            >
              {p.nome}
            </button>
          ))}
        </div>
      </div>
      <div className="h-72">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={pontos} margin={{ left: 0, right: 12, top: 8, bottom: 0 }}>
            <defs>
              <linearGradient id="mercadoArea" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={cor} stopOpacity={0.35} />
                <stop offset="100%" stopColor={cor} stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} stroke="var(--color-border)" strokeOpacity={0.5} />
            <XAxis
              dataKey="t"
              type="number"
              scale="time"
              domain={["dataMin", "dataMax"]}
              tickFormatter={(t) => dia(t)}
              tick={EIXO}
              axisLine={false}
              tickLine={false}
              minTickGap={40}
            />
            <YAxis
              domain={[base, teto]}
              ticks={marcas}
              interval={0}
              tickFormatter={(v) => num(v, 3)}
              tick={EIXO}
              axisLine={false}
              tickLine={false}
              width={46}
            />
            <Tooltip
              cursor={{ stroke: "var(--color-muted-foreground)", strokeDasharray: "3 3" }}
              content={<Dica horas={horas} />}
            />
            <Area
              dataKey="v"
              type="linear"
              stroke={cor}
              strokeWidth={2}
              fill="url(#mercadoArea)"
              isAnimationActive={false}
              activeDot={{ r: 5 }}
            />
            {[
              { p: topo, nome: "Maior", lado: "top" as const },
              { p: fundo, nome: "Menor", lado: "bottom" as const },
            ].map(({ p, nome, lado }) => {
              const x = (p.t - pontos[0].t) / (pontos[pontos.length - 1].t - pontos[0].t);
              return (
                <ReferenceDot
                  key={nome}
                  x={p.t}
                  y={p.v}
                  r={4}
                  fill={cor}
                  stroke="var(--color-card)"
                  strokeWidth={2}
                  label={({
                    viewBox: b,
                  }: {
                    viewBox: { x: number; y: number; width: number; height: number };
                  }) => (
                    <text
                      x={b.x + b.width / 2}
                      y={lado === "top" ? b.y - 7 : b.y + b.height + 15}
                      textAnchor={x < 0.12 ? "start" : x > 0.88 ? "end" : "middle"}
                      fontSize={11}
                      fill="var(--color-foreground)"
                    >
                      {`${nome}: ${num(p.v, 4)}`}
                    </text>
                  )}
                />
              );
            })}
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}

const NIVEL: Record<Sinal["nivel"], { titulo: string; texto: string; cor: string; pos: string }> = {
  alto: {
    titulo: "Preço alto para vender",
    texto: "O WEMIX está caro em comparação com o que valeu nos últimos meses.",
    cor: "text-success",
    pos: "border-success/40 bg-success/10",
  },
  neutro: {
    titulo: "Sem sinal claro",
    texto: "O preço não está nem alto nem baixo em comparação com o que valeu nos últimos meses.",
    cor: "text-foreground",
    pos: "border-border bg-background/40",
  },
  baixo: {
    titulo: "Preço baixo para vender",
    texto: "O WEMIX está barato em comparação com o que valeu nos últimos meses.",
    cor: "text-destructive",
    pos: "border-destructive/40 bg-destructive/10",
  },
};

function Venda({ ano }: { ano: Ponto[] }) {
  const sinal = useMemo(() => sinalDeVenda(ano), [ano]);
  const n = NIVEL[sinal.nivel];
  const Icone = sinal.nivel === "alto" ? ArrowUp : sinal.nivel === "baixo" ? ArrowDown : Minus;
  return (
    <section className="command-panel p-5">
      <h2 className="mb-3 text-base font-semibold text-foreground">É hora de vender?</h2>
      <div className={`flex items-center gap-3 rounded-lg border p-4 ${n.pos}`}>
        <Icone className={`h-6 w-6 shrink-0 ${n.cor}`} aria-hidden />
        <div>
          <p className="text-lg font-semibold text-foreground">{n.titulo}</p>
          <p className="text-xs text-muted-foreground">{n.texto}</p>
        </div>
      </div>
      <ul className="mt-4 divide-y divide-border/60">
        {sinal.criterios.map((c) => (
          <li key={c.nome} className="flex items-center justify-between gap-3 py-2.5">
            <div className="min-w-0">
              <p className="text-sm text-foreground">{c.nome}</p>
              <p className="text-[11px] text-muted-foreground">{c.explica}</p>
            </div>
            <div className="shrink-0 text-right">
              <p className="text-sm font-semibold tabular-nums text-foreground">{c.valor}</p>
              <p className="text-[11px] font-semibold" style={{ color: corDe(c.voto) }}>
                {c.voto > 0 ? "a favor" : c.voto < 0 ? "contra" : "neutro"}
              </p>
            </div>
          </li>
        ))}
      </ul>
      <p className="mt-3 flex gap-2 text-[11px] leading-relaxed text-muted-foreground">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
        Só compara o preço de agora com o passado. Não prevê o futuro e não é recomendação de
        investimento.
      </p>
    </section>
  );
}

function Historico({ ano, recorde }: { ano: Ponto[]; recorde: { v: number; t: number } | null }) {
  const atual = ano[ano.length - 1].v;
  const alta = useMemo(() => ultimaAlta(ano), [ano]);
  const linhas = [
    ...[30, 90, 365].map((d) => ({
      nome: d === 365 ? "Último ano" : `Últimos ${d} dias`,
      ...maior(ultimosDias(ano, d)),
    })),
    ...(recorde ? [{ nome: "Recorde histórico", ...recorde }] : []),
  ];
  return (
    <section className="command-panel p-5">
      <h2 className="mb-3 flex items-center gap-2 text-base font-semibold text-foreground">
        <Trophy className="h-4 w-4 text-primary" aria-hidden /> Última alta e melhores valores
      </h2>
      {alta ? (
        <div className="rounded-lg border border-border bg-background/40 p-4">
          <p className="text-2xl font-semibold tabular-nums" style={{ color: VERDE }}>
            {porcento(variacao(alta.inicio.v, alta.topo.v))}
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            Foi de {usd(alta.inicio.v)} em {dia(alta.inicio.t)} para {usd(alta.topo.v)} em{" "}
            {dia(alta.topo.t)}.{" "}
            {alta.emAndamento
              ? "Essa alta ainda não devolveu 15%."
              : `Desde o topo, o preço ${atual < alta.topo.v ? "caiu" : "subiu"} ${num(Math.abs(variacao(alta.topo.v, atual)), 1)}%.`}
          </p>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">Nenhuma alta de 15% ou mais no último ano.</p>
      )}
      <table className="mt-4 w-full text-sm">
        <thead>
          <tr className="text-left text-[11px] text-muted-foreground">
            <th className="pb-2 font-medium">Maior preço</th>
            <th className="pb-2 text-right font-medium">Valor</th>
            <th className="pb-2 text-right font-medium">Agora está</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border/60 tabular-nums">
          {linhas.map((l) => (
            <tr key={l.nome}>
              <td className="py-2.5 text-foreground">
                {l.nome}
                <span className="block text-[11px] text-muted-foreground">{dia(l.t, true)}</span>
              </td>
              <td className="whitespace-nowrap py-2.5 text-right font-semibold text-foreground">
                {usd(l.v)}
              </td>
              <td
                className="whitespace-nowrap py-2.5 text-right font-semibold"
                style={{ color: corDe(variacao(l.v, atual)) }}
              >
                {porcento(variacao(l.v, atual))}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

function AvisoDeAlta() {
  const { alerta, alternar, mudarPct, alternarMoeda } = useAlertaMoeda();
  const opcao = (ativo: boolean) =>
    `inline-flex min-h-10 items-center gap-2 rounded-lg border px-3 text-sm font-semibold transition-colors ${ativo ? "border-primary/50 bg-primary/20 text-foreground" : "border-border text-muted-foreground hover:text-foreground"}`;
  return (
    <section className="command-panel mb-5 p-5">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h2 className="flex items-center gap-2 text-base font-semibold text-foreground">
            <Bell className="h-4 w-4 text-primary" aria-hidden /> Avisar quando subir
          </h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Receba uma notificação quando a moeda subir. Funciona com o site aberto, em qualquer
            página.
          </p>
        </div>
        <Switch
          checked={alerta.ligado}
          onCheckedChange={() => void alternar()}
          aria-label="Avisar quando a moeda subir"
        />
      </div>
      {alerta.ligado && (
        <div className="mt-4 flex flex-wrap gap-x-8 gap-y-4 border-t border-border/60 pt-4">
          <div>
            <p className="mb-2 text-xs text-muted-foreground">Moedas</p>
            <div className="flex gap-2">
              {(["WEMIX", "DRACO"] as MoedaAlerta[]).map((m) => (
                <button
                  key={m}
                  onClick={() => alternarMoeda(m)}
                  aria-pressed={alerta.moedas[m]}
                  className={opcao(alerta.moedas[m])}
                >
                  <Logo moeda={m} className="h-5 w-5" /> {m}
                </button>
              ))}
            </div>
          </div>
          <div>
            <p className="mb-2 text-xs text-muted-foreground">Avisar quando subir</p>
            <div className="flex gap-2">
              {PASSOS.map((n) => (
                <button
                  key={n}
                  onClick={() => mudarPct(n)}
                  aria-pressed={alerta.pct === n}
                  className={opcao(alerta.pct === n)}
                >
                  {n}%
                </button>
              ))}
            </div>
          </div>
          <p className="w-full text-[11px] text-muted-foreground">
            A subida conta a partir do menor preço visto desde que você ligou o aviso.
            {permissao() !== "granted" &&
              " Seu navegador não liberou notificações, então o aviso aparece só dentro do site."}
          </p>
        </div>
      )}
    </section>
  );
}

function Conversor({ precos }: { precos: Partial<Record<MoedaId, number>> }) {
  const [texto, setTexto] = useState("1000");
  const [de, setDe] = useState<MoedaId>("WEMIX");
  const moedas: MoedaId[] = ["WEMIX", "DRACO", "USDT", "BRL"];
  const bruto = texto.trim();
  // aceita "1.500,50" e "1500.50"
  const qtd = Number(bruto.includes(",") ? bruto.replace(/\./g, "").replace(",", ".") : bruto);
  const base = precos[de];
  return (
    <section className="command-panel p-5">
      <h2 className="mb-3 text-base font-semibold text-foreground">Quanto valem as suas moedas</h2>
      <div className="flex flex-wrap gap-2">
        <input
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          inputMode="decimal"
          aria-label="Quantidade"
          className="h-11 min-w-0 flex-1 rounded-lg border border-border bg-input px-3 text-base tabular-nums text-foreground outline-none focus-visible:border-primary"
        />
        <select
          value={de}
          onChange={(e) => setDe(e.target.value as MoedaId)}
          aria-label="Moeda"
          className="h-11 rounded-lg border border-border bg-input px-3 text-sm font-semibold text-foreground outline-none focus-visible:border-primary"
        >
          {moedas.map((m) => (
            <option key={m} value={m}>
              {m === "BRL" ? "Real" : m}
            </option>
          ))}
        </select>
      </div>
      <ul className="mt-4 grid gap-3 sm:grid-cols-3">
        {moedas
          .filter((m) => m !== de)
          .map((m) => {
            const alvo = precos[m];
            const v = base && alvo && Number.isFinite(qtd) && qtd >= 0 ? (qtd * base) / alvo : null;
            return (
              <li key={m} className="rounded-lg border border-border bg-background/40 p-3">
                <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                  <Logo moeda={m} className="h-5 w-5" /> {m === "BRL" ? "Em reais" : `Em ${m}`}
                </p>
                <p className="mt-0.5 truncate font-semibold tabular-nums text-foreground">
                  {v === null ? "—" : m === "BRL" ? `R$ ${num(v, 2)}` : num(v, 2)}
                </p>
              </li>
            );
          })}
      </ul>
      <p className="mt-3 text-[11px] text-muted-foreground">
        Sem contar as taxas de troca e de saque.
      </p>
    </section>
  );
}

export function Mercado() {
  const precos = useQuery({
    queryKey: ["mercado", "precos"],
    queryFn: buscarPrecos,
    staleTime: 110_000,
    refetchInterval: 120_000,
    retry: 1,
  });
  const anoQ = useQuery({
    queryKey: ["mercado", "ano"],
    queryFn: buscarAno,
    staleTime: 30 * 60_000,
    refetchInterval: 30 * 60_000,
    retry: 1,
  });
  const dracoQ = useQuery({
    queryKey: ["mercado", "draco"],
    queryFn: buscarDraco,
    staleTime: 4 * 60_000,
    refetchInterval: 5 * 60_000,
    retry: 1,
  });

  const p = precos.data?.dados ?? null;
  const dolar = p ? p.dolarEmReais / p.USDT.usd : null;
  const ano = useMemo(() => {
    const base = anoQ.data?.dados;
    if (!base) return null;
    // o último ponto do histórico acompanha o preço de agora
    return p && precos.data && precos.data.em > base[base.length - 1].t
      ? [...base.slice(0, -1), { t: precos.data.em, v: p.WEMIX.usd }]
      : base;
  }, [anoQ.data, p, precos.data]);
  const draco = useMemo<Cotacao | null>(() => {
    const d = dracoQ.data?.dados;
    return d ? { usd: d[d.length - 1].v, var24h: variacao(d[0].v, d[d.length - 1].v) } : null;
  }, [dracoQ.data]);

  const espera = (q: { isError: boolean }) => (q.isError ? "Indisponível" : "…");
  const emReais = (v: number | undefined) => (v && dolar ? brl(v * dolar) : "");
  const velho = precos.data?.velho || dracoQ.data?.velho || anoQ.data?.velho;

  return (
    <main className="page-shell">
      <PageHeader
        eyebrow="Criptomoedas do MIR4"
        title="Mercado"
        icon={<Coins className="h-6 w-6 text-primary" />}
        right={
          precos.data && (
            <p className="text-xs text-muted-foreground">Atualizado em {hora(precos.data.em)}</p>
          )
        }
      />
      {velho && (
        <p className="mb-4 rounded-lg border border-border bg-background/40 px-4 py-2.5 text-xs text-foreground">
          Uma das fontes não respondeu agora. Alguns valores são da última consulta que deu certo.
        </p>
      )}

      <section className="mb-5 grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Cartao
          moeda="WEMIX"
          sigla="WEMIX"
          nome="WeMade"
          valor={p ? usd(p.WEMIX.usd) : espera(precos)}
          apoio={emReais(p?.WEMIX.usd)}
          cotacao={p?.WEMIX ?? null}
        />
        <Cartao
          moeda="DRACO"
          sigla="DRACO"
          nome="WeMade"
          valor={draco ? usd(draco.usd) : espera(dracoQ)}
          apoio={emReais(draco?.usd)}
          cotacao={draco}
        />
        <Cartao
          moeda="USDT"
          sigla="USDT"
          nome="Dólar digital"
          valor={p ? brl(p.dolarEmReais) : espera(precos)}
          apoio={p ? usd(p.USDT.usd) : ""}
          cotacao={p ? { usd: p.USDT.usd, var24h: p.varDolar } : null}
        />
        <Cartao
          moeda="BRL"
          sigla="Real"
          nome="Moeda brasileira"
          valor={p ? usd(p.BRL.usd) : espera(precos)}
          apoio="por 1 real"
          cotacao={p?.BRL ?? null}
        />
      </section>

      {ano ? (
        <>
          <Grafico ano={ano} dolar={dolar} />
          <div className="my-5 grid items-start gap-5 lg:grid-cols-2">
            <Venda ano={ano} />
            <Historico ano={ano} recorde={p?.recorde ?? null} />
          </div>
        </>
      ) : (
        <section className="command-panel mb-5">
          <Aviso>
            {anoQ.isError
              ? "O histórico do WEMIX não carregou. Espere um minuto e atualize a página."
              : "Carregando o histórico do WEMIX…"}
          </Aviso>
        </section>
      )}

      <AvisoDeAlta />

      <Conversor
        precos={{ WEMIX: p?.WEMIX.usd, DRACO: draco?.usd, USDT: p?.USDT.usd, BRL: p?.BRL.usd }}
      />

      <p className="mt-5 text-[11px] text-muted-foreground">
        WEMIX, USDT e real: dados da{" "}
        <a
          className="underline hover:text-foreground"
          href="https://www.coingecko.com/en/coins/wemix-token"
          target="_blank"
          rel="noreferrer"
        >
          CoinGecko
        </a>
        . DRACO:{" "}
        <a
          className="underline hover:text-foreground"
          href="https://xdraco.com/token/price/"
          target="_blank"
          rel="noreferrer"
        >
          XDRACO
        </a>
        , da WeMade.
      </p>
    </main>
  );
}
