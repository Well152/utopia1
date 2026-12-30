import { createFileRoute } from "@tanstack/react-router";
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  ClipboardList,
  ChevronDown,
  Clock,
  Coins,
  CreditCard,
  Download,
  Flame,
  Image as ImageIcon,
  Megaphone,
  Receipt,
  Search,
  ShieldAlert,
  Trophy,
  Users,
  X,
  XCircle,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useConsumo } from "@/hooks/use-consumo";
import { useAuth } from "@/hooks/use-auth";
import { useRoles, type AppRole } from "@/hooks/use-roles";
import { APARENCIA_CSS, Cabecalho, usePainelConfig, type Aparencia } from "@/components/painel/aparencia";

export const Route = createFileRoute("/_app/gold")({
  head: () => ({ meta: [{ title: "Painel Gold — Utopia" }] }),
  component: GoldPage,
});

/* ---------- Tipos (o bot envia esse formato para a tabela gold_painel) ---------- */
type Pessoa = { nome: string; doou: boolean; cargo: string; credito: number; gold: number };
type PessoaLista = Pessoa & { tipo: "Main" | "Alt" | "Sem cadastro"; cadastro: string };
type Print = { discord: string; servidor: string; gold: number; link: string; situacao: string; data: string; hora: string };
type Dia = { dia: string; data: string; gold: number; prints: number; passada: number };
type Alerta = { titulo: string; detalhe: string; n: number; cor: "vinho" | "ambar" | "ouro" | "azul" | "violeta" };
type Dados = {
  meta: number;
  atualizado: string;
  backup: string;
  ultimaPrint: string;
  total: number;
  noControle: number;
  semanaPassada: { gold: number; pessoas: number };
  creditoCaixa: number;
  creditoPessoas: number;
  elenco: Pessoa[];
  lista: PessoaLista[];
  prints: Print[];
  dias: Dia[];
  alertas: Alerta[];
  ranking: { nome: string; gold: number; semanas: number; media: number }[];
  cobranca: { nome: string; cargo: string; credito: number; semanas: number; tipo: string }[];
  calor: number[][];
  movimentos: { quando: string; nome: string; acao: string; valor: number; saldo: number }[];
  fotos?: Record<string, string>;
};

const Fotos = createContext<Record<string, string>>({});

const STAFF: AppRole[] = ["owner", "admin", "gm", "mod"];
const BUCKETS = ["0–4h", "5–9h", "10–14h", "15–19h", "20–23h"];
const DIAS = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];
const COR: Record<Alerta["cor"], string> = { vinho: "var(--gp-no)", ambar: "var(--gp-warn)", ouro: "var(--gp-gold)", azul: "var(--gp-blue)", violeta: "var(--gp-roxo)" };
const PILULA: Record<string, string> = { Conferida: "ok", Conferir: "warn", Repetida: "no", "Abaixo meta": "warn", "Sem cadastro": "gold" };
const TIPO: Record<string, string> = { Main: "blue", Principal: "blue", Alt: "roxo", "Sem cadastro": "gold" };

const fmt = (n: number) => Math.round(Number(n) || 0).toLocaleString("pt-BR");
const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);
const iniciais = (nome: string) => {
  const bruto = String(nome ?? "");
  const latino = bruto.replace(/[^A-Za-zÀ-ÿ0-9\s]/g, " ").trim();
  const limpo = latino || bruto.replace(/[^\p{L}\p{N}\s]/gu, " ").trim();
  const partes = limpo.split(/\s+/).filter(Boolean);
  const primeira = (t?: string) => (t ? Array.from(t)[0] : "");
  return ((primeira(partes[0]) || "?") + primeira(partes[1])).toUpperCase();
};

/* ---------- Dados ao vivo ---------- */
function usePainelGold(ativo: boolean) {
  const [dados, setDados] = useState<Dados | null>(null);
  const { painel_min: painelMin } = useConsumo();
  const [recebidoEm, setRecebidoEm] = useState("");
  const [carregado, setCarregado] = useState(false);

  useEffect(() => {
    if (!ativo) return;
    let vivo = true;
    let visto = "";
    const ler = async () => {
      const { data } = await supabase.from("gold_painel" as never).select("dados,atualizado_em").eq("id", "gold").maybeSingle();
      if (!vivo) return;
      const linha = data as { dados: Dados; atualizado_em: string } | null;
      setDados(linha?.dados ?? null);
      visto = linha?.atualizado_em ?? "";
      setRecebidoEm(visto);
      setCarregado(true);
    };
    ler();
    const canal = supabase
      .channel(`gold-painel-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "gold_painel" }, () => ler())
      .subscribe();
    // reserva do tempo real: pergunta só a hora da última mudança e baixa tudo apenas se mudou
    const conferir = async () => {
      const { data } = await supabase.from("gold_painel" as never).select("atualizado_em").eq("id", "gold").maybeSingle();
      const quando = (data as { atualizado_em: string } | null)?.atualizado_em;
      if (vivo && quando && quando !== visto) void ler();
    };
    const relogio = setInterval(conferir, painelMin * 60 * 1000);
    return () => {
      vivo = false;
      clearInterval(relogio);
      supabase.removeChannel(canal);
    };
  }, [ativo, painelMin]);

  return { dados, recebidoEm, carregado };
}

/* ---------- Página ---------- */
function GoldPage() {
  const { user } = useAuth();
  const { roles, loaded } = useRoles();
  const souStaff = !!user && (roles[user.id] ?? []).some((r) => STAFF.includes(r));
  const { dados, recebidoEm, carregado } = usePainelGold(souStaff);
  const { config } = usePainelConfig("gold", souStaff);
  const [previa, setPrevia] = useState<Aparencia | null>(null);
  useEffect(() => setPrevia(null), [config]);
  const ap = previa ?? config;
  const corGold = ap.cor && /^#[0-9a-f]{6}$/i.test(ap.cor) ? ap.cor : "";
  const estiloCor = (corGold ? { "--gp-gold": corGold, "--gp-gold2": `color-mix(in oklab, ${corGold} 55%, #fff)`, "--gp-acc": corGold } : {}) as React.CSSProperties;

  const [busca, setBusca] = useState("");
  const [cargo, setCargo] = useState("Todos");
  const [tipo, setTipo] = useState("Todos");
  const [status, setStatus] = useState("Todos");

  if (!loaded) return <div className="gp"><style>{CSS}</style><div className="gp-vazio">Carregando…</div></div>;
  if (!souStaff) {
    return (
      <div className="gp">
        <style>{CSS}</style>
        <div className="gp-aviso"><ShieldAlert size={18} /> O Painel Gold é só para a staff do clã (owner, admin, GM e mod).</div>
      </div>
    );
  }

  const cargos = ["Todos", ...new Set([...(dados?.elenco ?? []), ...(dados?.lista ?? [])].map((p) => p.cargo).filter(Boolean))];
  const filtroAtivo = !!busca.trim() || cargo !== "Todos" || tipo !== "Todos" || status !== "Todos";

  return (
    <div className="gp" style={estiloCor}>
      <style>{CSS + APARENCIA_CSS}</style>
      <Banner dados={dados} recebidoEm={recebidoEm} aparencia={ap} onAparencia={setPrevia} />

      <div className="gp-toolbar">
        <label className="gp-search">
          <Search size={15} />
          <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar por nome no Discord ou no jogo" />
        </label>
        <label className="gp-field">
          <span>Cargo</span>
          <select value={cargo} onChange={(e) => setCargo(e.target.value)}>
            {cargos.map((c) => <option key={c}>{c}</option>)}
          </select>
        </label>
        <Seg rotulo="Tipo" opcoes={["Todos", "Main", "Alt"]} valor={tipo} onChange={setTipo} />
        <Seg rotulo="Status" opcoes={["Todos", "Doou", "Falta", "S/ cadastro"]} valor={status} onChange={setStatus} />
        {filtroAtivo ? (
          <button type="button" className="gp-btn gp-limpar" onClick={() => { setBusca(""); setCargo("Todos"); setTipo("Todos"); setStatus("Todos"); }}>
            <X size={13} /> Limpar filtros
          </button>
        ) : null}
      </div>

      {!carregado ? (
        <Carregando />
      ) : !dados ? (
        <div className="gp-aviso"><AlertTriangle size={18} /> Ainda não chegou nenhum dado do bot. Confira se o bot está ligado e se o .env dele tem SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY.</div>
      ) : (
        <Fotos.Provider value={dados.fotos ?? {}}>
          <Corpo d={dados} filtros={{ busca, cargo, tipo, status }} />
        </Fotos.Provider>
      )}
    </div>
  );
}

function Carregando() {
  return (
    <div className="gp-body">
      <div className="gp-kpis">{Array.from({ length: 5 }, (_, i) => <div key={i} className="gp-card gp-skel" />)}</div>
    </div>
  );
}

function Seg({ rotulo, opcoes, valor, onChange }: { rotulo: string; opcoes: string[]; valor: string; onChange: (v: string) => void }) {
  return (
    <div className="gp-field">
      <span>{rotulo}</span>
      <div className="gp-seg" role="tablist">
        {opcoes.map((o) => (
          <button key={o} type="button" role="tab" aria-selected={o === valor} className={o === valor ? "on" : ""} onClick={() => onChange(o)}>
            {o}
          </button>
        ))}
      </div>
    </div>
  );
}

function Banner({ dados, recebidoEm, aparencia, onAparencia }: { dados: Dados | null; recebidoEm: string; aparencia: Aparencia; onAparencia: (a: Aparencia) => void }) {
  const recebido = recebidoEm
    ? new Date(recebidoEm).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })
    : "—";
  const minutos = recebidoEm ? Math.round((Date.now() - new Date(recebidoEm).getTime()) / 60000) : null;
  const vivo = minutos !== null && minutos <= 6;
  return (
    <Cabecalho
      id="gold" titulo="Utopia" destaque="Painel Gold" eyebrow="Clã 014QHGF022 · MIR4" temaPadrao="ouro" corPadrao="#e5b54a"
      sub={`Doação semanal de gold${dados ? ` · meta de ${fmt(dados.meta)} por pessoa` : ""}`}
      aparencia={aparencia} onAparencia={onAparencia}
      meta={
        <dl className="gp-meta">
          <div>
            <dt>Última print</dt>
            <dd>{dados?.ultimaPrint ?? "—"}</dd>
          </div>
          <div>
            <dt><span className={`gp-dot ${vivo ? "" : "off"}`} />Sincronizado</dt>
            <dd>{recebido}</dd>
          </div>
          <div>
            <dt>Último backup</dt>
            <dd title={dados?.backup}>{(dados?.backup || "—").replace(/\s*·.*$/, "")}</dd>
          </div>
        </dl>
      }
    />
  );
}

function chavesNome(nome: string) {
  const cheia = String(nome ?? "").trim().toLowerCase().replace(/\s+/g, " ");
  const solta = cheia.replace(/[^\p{L}\p{N}]+/gu, "");
  const latina = cheia.replace(/[^\p{Script=Latin}\p{N}]+/gu, "");
  const chaves = [cheia];
  if (solta.length >= 2) chaves.push(solta);
  if (latina.length >= 2) chaves.push(latina);
  return [...new Set(chaves.filter(Boolean))];
}

/** A print conta como doação mesmo se a planilha ainda não marcou SIM, ou se o nome veio com símbolo diferente. */
function elencoComPrints(d: Dados): PessoaLista[] {
  const ouro = new Map<string, number>();
  const tem = new Set<string>();
  for (const pr of d.prints ?? []) {
    const valor = Number(pr.gold) || 0;
    for (const bruto of [pr.servidor, pr.discord]) {
      for (const k of chavesNome(bruto)) {
        tem.add(k);
        ouro.set(k, Math.max(ouro.get(k) || 0, valor));
      }
    }
  }
  const ouroDe = (nome: string) => {
    for (const k of chavesNome(nome)) if (ouro.has(k)) return ouro.get(k) || 0;
    return null;
  };
  const temDe = (nome: string) => chavesNome(nome).some((k) => tem.has(k));
  const base = d.lista.map((p) => {
    if (!temDe(p.nome)) return p;
    return { ...p, doou: true, gold: Number(p.gold) || ouroDe(p.nome) || 0 };
  });
  const ocupados = new Set(base.flatMap((p) => chavesNome(p.nome)));
  const extras: PessoaLista[] = [];
  const vistos = new Set<string>();
  for (const pr of d.prints ?? []) {
    const nome = String(pr.servidor || pr.discord || "").trim();
    const chaves = chavesNome(nome);
    if (!nome || chaves.some((k) => ocupados.has(k) || vistos.has(k))) continue;
    chaves.forEach((k) => vistos.add(k));
    extras.push({ nome, tipo: "Sem cadastro", doou: true, cargo: "Pela print", credito: 0, gold: Number(pr.gold) || 0, cadastro: "Não" });
  }
  return [...base, ...extras];
}

function Corpo({ d, filtros }: { d: Dados; filtros: { busca: string; cargo: string; tipo: string; status: string } }) {
  const termo = filtros.busca.trim().toLowerCase();
  const bate = (nome: string) => !termo || String(nome ?? "").toLowerCase().includes(termo);
  const ativo = !!termo || filtros.cargo !== "Todos" || filtros.tipo !== "Todos" || filtros.status !== "Todos";
  const chave = (n: string) => String(n ?? "").trim().toLowerCase();
  const fonte = useMemo(() => elencoComPrints(d), [d]);
  const tipoDe = new Map(fonte.map((p) => [chave(p.nome), p.tipo]));
  const passa = (p: { nome: string; cargo: string; doou: boolean }) => {
    const t = tipoDe.get(chave(p.nome)) ?? "Sem cadastro";
    return (
      bate(p.nome) &&
      (filtros.cargo === "Todos" || p.cargo === filtros.cargo) &&
      (filtros.tipo === "Todos" || (filtros.tipo === "Alt" ? t === "Alt" : t === "Main")) &&
      (filtros.status === "Todos" ||
        (filtros.status === "Doou" && p.doou) ||
        (filtros.status === "Falta" && !p.doou) ||
        (filtros.status === "S/ cadastro" && t === "Sem cadastro"))
    );
  };
  const lista = fonte.filter(passa).sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
  const nomes = new Set(lista.map((p) => chave(p.nome)));
  const noFiltro = (nome: string) => !ativo || nomes.has(chave(nome));
  const elenco = ativo ? d.elenco.filter(passa) : d.elenco;
  const marcaram = elenco.filter((p) => p.doou).length;
  const total = elenco.length;
  const naoFez = total - marcaram;
  const metaCla = d.meta * total;
  const totalGold = ativo ? lista.reduce((s, p) => s + (Number(p.gold) || 0), 0) : d.total;
  const creditoCaixa = ativo ? elenco.reduce((s, p) => s + (Number(p.credito) || 0), 0) : d.creditoCaixa;
  const creditoPessoas = ativo ? elenco.filter((p) => p.credito > 0).length : d.creditoPessoas;
  const sp = d.semanaPassada;
  const varGold = !ativo && sp.gold ? d.total / sp.gold - 1 : null;
  const podemCredito = elenco.filter((p) => !p.doou && p.credito >= d.meta).length;
  const faltaConf = ativo ? elenco.filter((p) => p.doou && !p.gold).length : Math.max(0, d.total - d.noControle);
  const semGold = elenco.filter((p) => p.doou && !p.gold).length;

  const porCargo = useMemo(() => {
    const m: Record<string, { pessoas: number; doaram: number; gold: number }> = {};
    for (const p of elenco) {
      const c = (m[p.cargo] ||= { pessoas: 0, doaram: 0, gold: 0 });
      c.pessoas++;
      if (p.doou) c.doaram++;
      c.gold += p.gold;
    }
    return Object.entries(m).sort((a, b) => b[1].pessoas - a[1].pessoas);
  }, [elenco]);

  const prints = ativo ? d.prints.filter((p) => nomes.has(chave(p.discord)) || nomes.has(chave(p.servidor)) || (!!termo && (bate(p.discord) || bate(p.servidor)))) : d.prints;
  const cobr = d.cobranca.filter((p) => noFiltro(p.nome));
  const ranking = d.ranking.filter((r) => noFiltro(r.nome));
  const movimentos = d.movimentos.filter((m) => noFiltro(m.nome));
  const [alertaAberto, setAlertaAberto] = useState("");
  const [vista, setVista] = useState("Todos");
  const quemDoAlerta = (titulo: string): string[] | null => {
    const daPrint = (sit: string) => [...new Set(d.prints.filter((p) => p.situacao === sit).map((p) => p.servidor))];
    if (/repetida/i.test(titulo)) return daPrint("Repetida");
    if (/abaixo/i.test(titulo)) return daPrint("Abaixo meta");
    if (/sem cadastro/i.test(titulo)) return [...new Set([...daPrint("Sem cadastro"), ...d.lista.filter((p) => p.doou && p.tipo === "Sem cadastro").map((p) => p.nome)])];
    if (/cr[ée]dito/i.test(titulo)) return d.elenco.filter((p) => !p.doou && p.credito >= d.meta).map((p) => p.nome);
    return null;
  };
  const mains = lista.filter((p) => p.tipo === "Main");
  const alts = lista.filter((p) => p.tipo === "Alt");

  const exportar = () => {
    const linhas = [["Nome", "Tipo", "Cargo", "Crédito", "Gold", "Doação"], ...lista.map((p) => [p.nome, p.tipo, p.cargo, p.credito, p.gold, p.doou ? "SIM" : "NÃO"])];
    const csv = linhas.map((l) => l.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(";")).join("\n");
    const url = URL.createObjectURL(new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `elenco-gold-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="gp-body">
      {ativo ? (
        <div className="gp-filtro-info">
          Mostrando <b>{lista.length}</b> de {fonte.length} jogadores · números, gráficos de cargo, ranking, cobrança e prints abaixo seguem o filtro
        </div>
      ) : null}
      {/* KPIs */}
      <section className="gp-kpis">
        <Kpi destaque icone={<Coins size={16} />} cor="var(--gp-gold)" rotulo="Total doado" valor={fmt(totalGold)}
          chip={`${pct(totalGold, metaCla)}% da meta`} barra={pct(totalGold, metaCla)}
          rodape={<>{ativo ? `${lista.length} jogadores no filtro` : varGold === null ? "Sem semana anterior no backup" : <Delta v={varGold * 100} sufixo="%" texto={`vs semana passada (${fmt(sp.gold)})`} />}<span className="gp-sep">·</span>Meta do clã {fmt(metaCla)}</>} />
        <Kpi icone={<CheckCircle2 size={16} />} cor="var(--gp-ok)" rotulo="Marcaram" valor={<>{marcaram}<small>/{total}</small></>} chip={`${pct(marcaram, total)}%`} barra={pct(marcaram, total)}
          rodape={!ativo && sp.pessoas ? <Delta v={marcaram - sp.pessoas} texto="vs semana passada" /> : "No elenco ativo"} />
        <Kpi icone={<XCircle size={16} />} cor="var(--gp-no)" rotulo="Ainda não" valor={naoFez} barra={pct(naoFez, total)} rodape={`${podemCredito} podem pagar com crédito`} />
        <Kpi icone={<AlertTriangle size={16} />} cor="var(--gp-warn)" rotulo="Falta conferir" valor={fmt(faltaConf)} chip={semGold ? `${semGold} pessoas` : undefined} rodape={ativo ? "Marcaram sem gold lançado" : `No controle: ${fmt(d.noControle)} de ${fmt(d.total)}`} />
        <Kpi icone={<CreditCard size={16} />} cor="var(--gp-blue)" rotulo="Crédito em caixa" valor={fmt(creditoCaixa)}
          rodape={`${creditoPessoas} com saldo · cobre ${Math.floor(creditoCaixa / (d.meta || 1))} doações`} />
      </section>

      {/* Gráfico, alertas, horários */}
      <section className="gp-row gp-row-a">
        <Card icone={<BarChart3 size={15} />} titulo="Gold por dia" meta={d.dias.length ? `média ${fmt(d.dias.reduce((s, x) => s + x.gold, 0) / d.dias.length)} / dia` : undefined}>
          <Grafico dias={d.dias} />
        </Card>
        <Card icone={<Megaphone size={15} />} titulo="Alertas" meta={d.alertas.some((a) => a.n) ? "confira antes do backup" : "tudo em ordem"}>
          <ul className="gp-alerts">
            {d.alertas.map((a) => {
              const quem = quemDoAlerta(a.titulo);
              const aberto = alertaAberto === a.titulo;
              const clicavel = a.n > 0;
              return (
                <li key={a.titulo} className={`${a.n ? "" : "zero"} ${aberto ? "aberto" : ""}`}>
                  <button type="button" className="cab" disabled={!clicavel} aria-expanded={aberto} onClick={() => setAlertaAberto(aberto ? "" : a.titulo)}>
                    <span className="bar" style={{ background: COR[a.cor] }} />
                    <span className="tx">
                      <strong>{a.titulo}</strong>
                      <small>{a.detalhe}</small>
                    </span>
                    <span className="n" style={{ color: a.n ? COR[a.cor] : undefined }}>{a.n}</span>
                    {clicavel ? <ChevronDown size={14} className="seta" /> : null}
                  </button>
                  {aberto ? (
                    <div className="quem">
                      {quem === null ? (
                        <small>Confira na aba “Controle Gold Utopia” da planilha quem está sem linha.</small>
                      ) : quem.length ? (
                        quem.map((n) => <span key={n}><Nome nome={n} /></span>)
                      ) : (
                        <small>Os nomes aparecem quando o bot enviar a próxima atualização.</small>
                      )}
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </Card>
        <Card icone={<Clock size={15} />} titulo="Quando o clã doa">
          <Calor calor={d.calor} />
        </Card>
      </section>

      {/* Ranking, cobrança, cargos */}
      <section className="gp-row gp-row-b">
        <Card icone={<Trophy size={15} />} titulo="Ranking da temporada" meta="soma dos backups">
          {ranking.length ? (
            <ol className="gp-rank">
              {ranking.map((r) => {
                const i = d.ranking.filter((o) => o.gold > r.gold).length; // empate = mesma posição
                const max = d.ranking[0]?.gold || 1;
                return (
                  <li key={r.nome}>
                    <span className={`pos p${i < 3 ? i + 1 : 0}`}>{i + 1}</span>
                    <div className="info">
                      <div className="linha"><Nome nome={r.nome} /><span className="ouro">{fmt(r.gold)}</span></div>
                      <div className="linha sub">
                        <div className="gp-bar fina"><i style={{ width: `${(r.gold / max) * 100}%` }} /></div>
                        <span className={r.semanas >= 8 ? "fogo" : ""}>{r.semanas >= 8 && <Flame size={11} />}{r.semanas} sem.</span>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ol>
          ) : <Vazio texto={ativo ? "Ninguém deste filtro no ranking." : "Sem histórico de backup ainda."} />}
        </Card>

        <Card icone={<Megaphone size={15} />} titulo="Lista de cobrança" meta={`${cobr.length} pendentes`}>
          {cobr.length ? (
            <div className="gp-tablewrap">
              <table className="gp-t">
                <thead><tr><th>Jogador</th><th className="c">Semanas</th><th className="r">Crédito</th><th className="c">Tipo</th></tr></thead>
                <tbody>
                  {cobr.map((p) => (
                    <tr key={p.nome}>
                      <td><Nome nome={p.nome} sub={p.cargo} /></td>
                      <td className="c num" style={{ color: p.semanas ? undefined : "var(--gp-no)" }}>{p.semanas}</td>
                      <td className="r num" style={{ color: p.credito >= d.meta ? "var(--gp-ok)" : "var(--gp-mut)" }}>{fmt(p.credito)}</td>
                      <td className="c"><span className={`gp-pill ${TIPO[p.tipo] || "blue"}`}>{p.tipo || "—"}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <Vazio texto={ativo ? "Ninguém deste filtro na cobrança." : "Ninguém faltando. 🎉"} />}
        </Card>

        <Card icone={<Users size={15} />} titulo="Adesão por cargo">
          <ul className="gp-cargos">
            {porCargo.map(([nome, c]) => {
              const t = c.doaram / c.pessoas;
              const cor = t >= 0.8 ? "var(--gp-ok)" : t < 0.6 ? "var(--gp-no)" : "var(--gp-warn)";
              return (
                <li key={nome}>
                  <div className="linha"><strong>{nome}</strong><span className="num">{c.doaram}/{c.pessoas} · <b style={{ color: cor }}>{Math.round(t * 100)}%</b></span></div>
                  <div className="gp-bar fina"><i style={{ width: `${t * 100}%`, background: cor }} /></div>
                </li>
              );
            })}
            <li className="divisor" />
            <li>
              <div className="linha"><strong>Main</strong><span className="num">{mains.filter((p) => p.doou).length}/{mains.length}</span></div>
              <div className="gp-bar fina"><i style={{ width: `${pct(mains.filter((p) => p.doou).length, mains.length)}%`, background: "var(--gp-ok)" }} /></div>
            </li>
            <li>
              <div className="linha"><strong>Alt</strong><span className="num">{alts.filter((p) => p.doou).length}/{alts.length}</span></div>
              <div className="gp-bar fina"><i style={{ width: `${pct(alts.filter((p) => p.doou).length, alts.length)}%`, background: "var(--gp-roxo)" }} /></div>
            </li>
          </ul>
        </Card>
      </section>

      {/* Elenco, prints, movimentos */}
      <Card icone={<ClipboardList size={15} />} titulo="Elenco"
        meta={<span className="gp-chips"><span className="gp-pill ok">{lista.filter((p) => p.doou).length} doaram</span><span className="gp-pill no">{lista.filter((p) => !p.doou).length} faltam</span><span className="gp-pill gold">{fmt(lista.reduce((s, p) => s + (Number(p.gold) || 0), 0))} gold</span><button type="button" className="gp-btn" onClick={exportar}><Download size={13} /> CSV</button></span>}>
        <div className="gp-vista" role="tablist">
          {["Todos", "Doou", "Falta", "Main", "Alt"].map((op) => (
            <button key={op} type="button" role="tab" aria-selected={vista === op} className={vista === op ? "on" : ""} onClick={() => setVista(op)}>{op}</button>
          ))}
        </div>
        {(() => {
          const grade = lista.filter((p) => vista === "Todos" || (vista === "Doou" ? p.doou : vista === "Falta" ? !p.doou : p.tipo === vista));
          return grade.length ? (
            <div className="gp-grade">
              {grade.map((p) => <CartaoPessoa key={`${p.nome}-${p.tipo}`} p={p} />)}
            </div>
          ) : <Vazio texto="Ninguém neste filtro." />;
        })()}
      </Card>

      <section className="gp-row gp-row-c">
          <Card icone={<ImageIcon size={15} />} titulo="Prints do clã" meta={`${prints.length} prints`}>
            {prints.length ? (
              <div className="gp-tablewrap">
                <table className="gp-t">
                  <thead><tr><th>Jogador</th><th className="r">Gold</th><th className="c">Quando</th><th className="c">Situação</th><th /></tr></thead>
                  <tbody>
                    {prints.map((p, i) => (
                      <tr key={`${p.link}-${i}`}>
                        <td><Nome nome={p.servidor} sub={p.discord} /></td>
                        <td className="r num" style={{ color: p.gold < d.meta ? "var(--gp-warn)" : "var(--gp-gold)" }}>{fmt(p.gold)}</td>
                        <td className="c num dim">{p.data} {p.hora}</td>
                        <td className="c"><span className={`gp-pill ${PILULA[p.situacao] || "gold"}`}>{p.situacao}</span></td>
                        <td className="c">{/^https:\/\//.test(p.link) ? <a className="gp-link" href={p.link} target="_blank" rel="noopener noreferrer">Abrir</a> : "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : <Vazio texto="Nenhuma print neste filtro." />}
          </Card>

          <Card icone={<Receipt size={15} />} titulo="Movimentos de crédito">
            {movimentos.length ? (
              <ul className="gp-movs">
                {movimentos.map((m, i) => (
                  <li key={i}>
                    <Nome nome={m.nome} sub={`${m.acao} · ${m.quando}`} />
                    <span className={`num ${m.valor >= 0 ? "up" : "down"}`}>{m.valor >= 0 ? "+" : "−"}{fmt(Math.abs(m.valor))}</span>
                    <span className="num dim">saldo {fmt(m.saldo)}</span>
                  </li>
                ))}
              </ul>
            ) : <Vazio texto="Sem movimentos ainda." />}
          </Card>
      </section>
    </div>
  );
}

/* ---------- Peças ---------- */
function Card({ icone, titulo, meta, children }: { icone: ReactNode; titulo: string; meta?: ReactNode; children: ReactNode }) {
  return (
    <div className="gp-card">
      <div className="gp-card-h">
        <span className="ic">{icone}</span>
        <h2>{titulo}</h2>
        {meta ? <span className="meta">{meta}</span> : null}
      </div>
      <div className="gp-card-b">{children}</div>
    </div>
  );
}

function Kpi({ icone, cor, rotulo, valor, chip, barra, rodape, destaque }: {
  icone: ReactNode; cor: string; rotulo: string; valor: ReactNode; chip?: string; barra?: number; rodape: ReactNode; destaque?: boolean;
}) {
  return (
    <div className={`gp-card gp-kpi ${destaque ? "destaque" : ""}`} style={{ "--k": cor } as React.CSSProperties}>
      <div className="top">
        <span className="ic">{icone}</span>
        <span className="rot">{rotulo}</span>
        {chip ? <span className="chip">{chip}</span> : null}
      </div>
      <div className="val num">{valor}</div>
      {barra !== undefined ? <div className="gp-bar"><i style={{ width: `${Math.max(0, Math.min(100, barra))}%` }} /></div> : <div className="gp-bar vazia" />}
      <div className="rod">{rodape}</div>
    </div>
  );
}

function Delta({ v, sufixo = "", texto }: { v: number; sufixo?: string; texto: string }) {
  const sobe = v >= 0;
  return <span><b className={sobe ? "up" : "down"}>{sobe ? "▲" : "▼"} {Math.abs(Math.round(v))}{sufixo}</b> {texto}</span>;
}

function CartaoPessoa({ p }: { p: PessoaLista }) {
  const fotos = useContext(Fotos);
  const foto = fotos[String(p.nome ?? "").trim().toLowerCase()];
  const [falhou, setFalhou] = useState(false);
  const conferir = p.doou && !(Number(p.gold) > 0);
  const estado = !p.doou ? "falta" : conferir ? "conferir" : "doou";
  const temFoto = !!foto && !falhou && /^https:\/\/(cdn|media)\.discordapp\.(com|net)\//.test(foto);
  return (
    <article className={`gp-pessoa ${estado}`}>
      <span className="av">
        {temFoto ? <img src={foto} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setFalhou(true)} /> : iniciais(p.nome)}
      </span>
      <strong title={p.nome}>{p.nome}</strong>
      <span className="cargo">{p.cargo || "Sem cargo"}</span>
      {Number(p.gold) > 0 ? <span className="ouro num">{fmt(p.gold)}</span> : <span className="ouro vazio"> </span>}
      <span className={`gp-pill ${estado === "doou" ? "ok" : estado === "conferir" ? "warn" : "no"}`}>
        {estado === "doou" ? "Doou" : estado === "conferir" ? "Chegou a print" : "Falta"}
      </span>
    </article>
  );
}

function Nome({ nome, sub }: { nome: string; sub?: string }) {
  const fotos = useContext(Fotos);
  const foto = fotos[String(nome ?? "").trim().toLowerCase()];
  const [falhou, setFalhou] = useState(false);
  return (
    <span className="gp-nome">
      <span className="av">
        {foto && !falhou && /^https:\/\/(cdn|media)\.discordapp\.(com|net)\//.test(foto) ? (
          <img src={foto} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setFalhou(true)} />
        ) : (
          iniciais(nome)
        )}
      </span>
      <span className="tx"><strong>{nome}</strong>{sub ? <small>{sub}</small> : null}</span>
    </span>
  );
}

function Vazio({ texto }: { texto: string }) {
  return <div className="gp-vazio">{texto}</div>;
}

function Grafico({ dias }: { dias: Dia[] }) {
  if (!dias.length) return <Vazio texto="Sem prints nesta semana ainda." />;
  const max = Math.max(1, ...dias.map((x) => Math.max(x.gold, x.passada)));
  const topo = Math.max(3000, Math.ceil(max / 100) * 100);
  const media = dias.reduce((s, x) => s + x.gold, 0) / dias.length;
  return (
    <div className="gp-chart">
      <div className="area">
        {[1, 0.5, 0].map((f) => (
          <div key={f} className="grid" style={{ bottom: `${f * 100}%` }}><span>{fmt(topo * f)}</span></div>
        ))}
        <div className="avg" style={{ bottom: `${(media / topo) * 100}%` }}><span>média</span></div>
        <div className="cols">
          {dias.map((x, i) => (
            <div key={x.data} className={`col ${i === dias.length - 1 ? "hoje" : ""}`} title={`${x.dia} ${x.data}: ${fmt(x.gold)} gold · ${x.prints} prints · semana passada ${fmt(x.passada)}`}>
              <span className="v num">{fmt(x.gold)}</span>
              <div className="pair">
                <div className="b" style={{ height: `${(x.gold / topo) * 100}%` }} />
                <div className="p" style={{ height: `${(x.passada / topo) * 100}%` }} />
              </div>
            </div>
          ))}
        </div>
      </div>
      <div className="dias">{dias.map((x) => <div key={x.data}><b>{x.dia}</b>{x.data}</div>)}</div>
      <div className="leg"><span><i className="a" />Esta semana</span><span><i className="b" />Semana passada</span></div>
    </div>
  );
}

function Calor({ calor }: { calor: number[][] }) {
  const max = Math.max(1, ...calor.flat());
  let pico: { n: number; d: number; b: number } | null = null;
  calor.forEach((linha, di) => linha.forEach((n, b) => { if (n && (!pico || n > pico.n)) pico = { n, d: di, b }; }));
  const p = pico as { n: number; d: number; b: number } | null;
  const cor = (n: number) => {
    if (!n) return "var(--gp-s2)";
    const t = 0.25 + 0.75 * (n / max);
    return `color-mix(in oklab, var(--gp-gold) ${Math.round(t * 100)}%, var(--gp-s2))`;
  };
  return (
    <>
      <div className="gp-heat">
        <span />
        {BUCKETS.map((b) => <span key={b} className="h">{b}</span>)}
        {calor.map((linha, di) => [
          <span key={`d${di}`} className="h dia">{DIAS[di]}</span>,
          ...linha.map((n, b) => <span key={`${di}-${b}`} className="cel" style={{ background: cor(n), color: n / max > 0.55 ? "#2b1d00" : "var(--gp-txt)" }} title={`${DIAS[di]} ${BUCKETS[b]}: ${n} prints`}>{n || ""}</span>),
        ])}
      </div>
      <div className="gp-heat-leg">
        <span>menos</span><i style={{ background: "var(--gp-s2)" }} /><i style={{ background: cor(max * 0.35) }} /><i style={{ background: cor(max * 0.7) }} /><i style={{ background: cor(max) }} /><span>mais</span>
      </div>
      <p className="gp-nota">{p ? <>Pico: <b>{DIAS[p.d]}, {BUCKETS[p.b]}</b> — bom horário para a cobrança.</> : "Sem prints ainda."}</p>
    </>
  );
}

const CSS = `
.gp{--gp-bg:#0b0c11;--gp-s1:#12151d;--gp-s2:#191d28;--gp-s3:#232937;--gp-line:#232838;--gp-line2:#2d3446;
--gp-txt:#eceef3;--gp-mut:#8b92a5;--gp-dim:#5c6378;--gp-gold:#e5b54a;--gp-gold2:#f3d38a;
--gp-ok:#4fc995;--gp-no:#ec7a74;--gp-warn:#eea64a;--gp-blue:#7ca6ff;--gp-roxo:#a48bf6;
container-type:inline-size;color:var(--gp-txt);font-size:13px;line-height:1.45;background:var(--gp-bg);
border:1px solid var(--gp-line);border-radius:16px;overflow:hidden;box-shadow:0 20px 60px -30px #000}
.gp *{box-sizing:border-box}
.gp .num{font-variant-numeric:tabular-nums}
.gp .up{color:var(--gp-ok)}.gp .down{color:var(--gp-no)}.gp .dim{color:var(--gp-mut)}

/* cabeçalho */
.gp-hdr{position:relative;display:flex;align-items:center;justify-content:space-between;gap:20px;padding:26px 28px;min-height:132px;border-bottom:1px solid #3a2f14;overflow:hidden;flex-wrap:wrap}
.gp-hdr::after{content:"";position:absolute;left:0;right:0;bottom:0;height:1px;background:linear-gradient(90deg,transparent,var(--gp-gold),transparent);opacity:.7}
.gp-hdr>*{position:relative;z-index:1}
.gp-banner{position:absolute!important;inset:0;width:100%;height:100%;z-index:0!important}
.gp-brand{display:flex;align-items:center;gap:16px}
.gp-logo{width:52px;height:52px;border-radius:14px;display:grid;place-items:center;flex:none;background:linear-gradient(145deg,#ffe7a6,#c8901f);box-shadow:0 8px 24px -8px #e5b54a88,inset 0 1px 0 #fff6}
.gp-eyebrow{margin:0 0 4px;font-size:10.5px;font-weight:700;letter-spacing:.18em;text-transform:uppercase;color:var(--gp-gold)}
.gp-hdr h1{margin:0;font-family:Georgia,"Times New Roman",serif;font-weight:700;font-size:28px;letter-spacing:.06em;line-height:1.1}
.gp-hdr h1 span{margin-left:10px;font-size:17px;letter-spacing:.14em;text-transform:uppercase;background:linear-gradient(90deg,#f3d38a,#c8901f);-webkit-background-clip:text;background-clip:text;color:transparent}
.gp-sub{margin:4px 0 0;color:var(--gp-mut);font-size:12.5px}
.gp-meta{display:flex;margin:0;background:#0b0c11cc;border:1px solid var(--gp-line2);border-radius:12px;backdrop-filter:blur(6px)}
.gp-meta div{padding:9px 16px;border-left:1px solid var(--gp-line)}.gp-meta div:first-child{border-left:0}
.gp-meta dt{display:flex;align-items:center;gap:6px;font-size:10px;letter-spacing:.12em;text-transform:uppercase;color:var(--gp-mut)}
.gp-meta dd{margin:3px 0 0;font-weight:600;font-size:13px;white-space:nowrap;font-variant-numeric:tabular-nums}
.gp-dot{width:7px;height:7px;border-radius:50%;background:var(--gp-ok);box-shadow:0 0 0 3px #4fc99533;animation:gpPulse 2s infinite}
.gp-dot.off{background:var(--gp-warn);box-shadow:none;animation:none}
@keyframes gpPulse{50%{box-shadow:0 0 0 6px #4fc99500}}

/* filtros */
.gp-toolbar{display:flex;align-items:center;gap:12px 18px;flex-wrap:wrap;padding:14px 28px;background:var(--gp-s1);border-bottom:1px solid var(--gp-line)}
.gp-search{display:flex;align-items:center;gap:8px;flex:1 1 260px;max-width:380px;height:36px;padding:0 12px;border-radius:10px;background:var(--gp-bg);border:1px solid var(--gp-line2);color:var(--gp-mut)}
.gp-search:focus-within{border-color:var(--gp-gold);box-shadow:0 0 0 3px #e5b54a22}
.gp-search input{flex:1;min-width:0;background:none;border:0;outline:none;color:var(--gp-txt);font-size:13px}
.gp-field{display:flex;align-items:center;gap:8px}
.gp-field>span{font-size:10.5px;font-weight:600;letter-spacing:.12em;text-transform:uppercase;color:var(--gp-mut)}
.gp-field select{height:36px;padding:0 10px;border-radius:10px;background:var(--gp-bg);border:1px solid var(--gp-line2);color:var(--gp-txt);font-size:13px;outline:none}
.gp-seg{display:flex;padding:3px;gap:2px;border-radius:10px;background:var(--gp-bg);border:1px solid var(--gp-line2)}
.gp-seg button{height:28px;padding:0 12px;border:0;border-radius:7px;background:none;color:var(--gp-mut);font-size:12.5px;cursor:pointer;transition:.15s}
.gp-seg button:hover{color:var(--gp-txt)}
.gp-seg button.on{background:var(--gp-gold);color:#241800;font-weight:700}

/* corpo */
.gp-body{padding:22px 28px 30px;display:grid;gap:16px}
.gp-card{background:var(--gp-s1);border:1px solid var(--gp-line);border-radius:14px;min-width:0;transition:border-color .2s}
.gp-card:hover{border-color:var(--gp-line2)}
.gp-card-h{display:flex;align-items:center;gap:10px;padding:14px 18px;border-bottom:1px solid var(--gp-line)}
.gp-card-h .ic{display:grid;place-items:center;width:28px;height:28px;border-radius:8px;background:#e5b54a14;color:var(--gp-gold)}
.gp-card-h h2{margin:0;font-size:13.5px;font-weight:650;letter-spacing:.01em}
.gp-card-h .meta{margin-left:auto;font-size:11.5px;color:var(--gp-mut)}
.gp-card-b{padding:14px 18px 16px}

/* KPIs */
.gp-kpis{display:grid;gap:14px;grid-template-columns:1.4fr repeat(4,1fr)}
.gp-kpi{padding:16px 18px;position:relative;overflow:hidden}
.gp-kpi::before{content:"";position:absolute;inset:0 auto 0 0;width:3px;background:var(--k)}
.gp-kpi.destaque{background:linear-gradient(160deg,#1c170b,var(--gp-s1) 65%);border-color:#3a2f14}
.gp-kpi .top{display:flex;align-items:center;gap:8px}
.gp-kpi .ic{display:grid;place-items:center;width:26px;height:26px;border-radius:8px;color:var(--k);background:color-mix(in oklab,var(--k) 14%,transparent)}
.gp-kpi .rot{font-size:11px;font-weight:600;letter-spacing:.1em;text-transform:uppercase;color:var(--gp-mut)}
.gp-kpi .chip{margin-left:auto;padding:2px 8px;border-radius:999px;font-size:11px;font-weight:700;color:var(--k);background:color-mix(in oklab,var(--k) 14%,transparent)}
.gp-kpi .val{margin-top:12px;font-size:32px;font-weight:750;letter-spacing:-.02em;line-height:1;color:var(--k)}
.gp-kpi.destaque .val{font-size:40px}
.gp-kpi .val small{margin-left:4px;font-size:16px;font-weight:500;color:var(--gp-mut)}
.gp-kpi .rod{margin-top:10px;font-size:11.5px;color:var(--gp-mut)}
.gp-sep{margin:0 6px;opacity:.5}
.gp-bar{height:6px;margin-top:14px;border-radius:99px;background:var(--gp-s3);overflow:hidden}
.gp-bar i{display:block;height:100%;border-radius:99px;background:var(--k,var(--gp-gold));transition:width .5s}
.gp-kpi.destaque .gp-bar i{background:linear-gradient(90deg,#b07a16,#f3d38a)}
.gp-bar.fina{height:5px;margin-top:6px}
.gp-bar.vazia{background:transparent}
.gp-skel{height:150px;background:linear-gradient(90deg,var(--gp-s1),var(--gp-s2),var(--gp-s1));background-size:200% 100%;animation:gpSk 1.2s infinite}
@keyframes gpSk{to{background-position:-200% 0}}

/* linhas */
.gp-row{display:grid;gap:16px}
.gp-row-a{grid-template-columns:1.35fr 1fr 1fr}
.gp-row-b{grid-template-columns:1fr 1.15fr 1fr}
.gp-row-c{grid-template-columns:1.1fr 1fr}
.gp-stack{display:grid;gap:16px;align-content:start}

/* gráfico */
.gp-chart .area{position:relative;height:190px;margin:8px 0 0 34px}
.gp-chart .grid{position:absolute;left:0;right:0;border-top:1px dashed var(--gp-line)}
.gp-chart .grid span{position:absolute;left:-34px;top:-7px;width:28px;text-align:right;font-size:10px;color:var(--gp-dim)}
.gp-chart .avg{position:absolute;left:0;right:0;border-top:1px dashed #e5b54a88;z-index:1}
.gp-chart .avg span{position:absolute;right:0;top:-16px;font-size:10px;color:var(--gp-gold2)}
.gp-chart .cols{position:absolute;inset:0;display:flex;gap:10px;align-items:flex-end}
.gp-chart .col{flex:1;height:100%;display:flex;flex-direction:column;justify-content:flex-end;align-items:center}
.gp-chart .v{font-size:11px;font-weight:700;color:var(--gp-gold2);margin-bottom:4px}
.gp-chart .pair{display:flex;gap:3px;align-items:flex-end;width:100%;max-width:56px;height:calc(100% - 18px)}
.gp-chart .b{flex:1;border-radius:6px 6px 2px 2px;background:linear-gradient(180deg,#f3d38a,#b07a16);min-height:2px}
.gp-chart .p{flex:.55;border-radius:5px 5px 2px 2px;background:#353d52;min-height:2px}
.gp-chart .hoje .b{background:linear-gradient(180deg,#fff2c9,#e5b54a);box-shadow:0 0 18px -2px #e5b54a77}
.gp-chart .dias{display:flex;gap:10px;margin:8px 0 0 34px}
.gp-chart .dias div{flex:1;text-align:center;font-size:10.5px;color:var(--gp-mut)}
.gp-chart .dias b{display:block;color:var(--gp-txt);font-size:11.5px;font-weight:600}
.gp-chart .leg{display:flex;gap:16px;margin-top:12px;font-size:11px;color:var(--gp-mut)}
.gp-chart .leg i{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:6px;vertical-align:-1px}
.gp-chart .leg .a{background:var(--gp-gold)}.gp-chart .leg .b{background:#353d52}

/* alertas */
.gp-alerts{list-style:none;margin:0;padding:0;display:grid;gap:8px}
.gp-alerts li{border-radius:10px;background:var(--gp-s2);border:1px solid var(--gp-line);overflow:hidden}
.gp-alerts li.zero{opacity:.5}
.gp-alerts .cab{display:flex;align-items:center;gap:12px;width:100%;padding:10px 12px;background:none;border:0;color:inherit;text-align:left;cursor:pointer;font:inherit}
.gp-alerts .cab:disabled{cursor:default}
.gp-alerts .cab:not(:disabled):hover{background:#ffffff08}
.gp-alerts .tx{min-width:0}
.gp-alerts .seta{color:var(--gp-mut);transition:transform .15s;flex:none}
.gp-alerts li.aberto .seta{transform:rotate(180deg)}
.gp-alerts .quem{display:flex;flex-wrap:wrap;gap:8px 14px;padding:4px 12px 12px 27px}
.gp-alerts .bar{width:3px;align-self:stretch;border-radius:3px}
.gp-alerts strong{display:block;font-size:12.5px;font-weight:600}
.gp-alerts small{color:var(--gp-mut);font-size:11px}
.gp-alerts .n{margin-left:auto;font-size:18px;font-weight:750;font-variant-numeric:tabular-nums;color:var(--gp-dim)}

/* mapa de horários */
.gp-heat{display:grid;grid-template-columns:34px repeat(5,1fr);gap:4px;font-size:10px}
.gp-heat .h{color:var(--gp-mut);text-align:center;padding-bottom:2px}
.gp-heat .h.dia{text-align:left;align-self:center;padding:0}
.gp-heat .cel{height:28px;border-radius:6px;display:grid;place-items:center;font-weight:700;font-size:11px;font-variant-numeric:tabular-nums}
.gp-heat-leg{display:flex;align-items:center;justify-content:flex-end;gap:4px;margin-top:10px;font-size:10px;color:var(--gp-mut)}
.gp-heat-leg i{width:14px;height:10px;border-radius:3px}
.gp-nota{margin:10px 0 0;font-size:11.5px;color:var(--gp-mut)}.gp-nota b{color:var(--gp-gold2);font-weight:600}

/* ranking */
.gp-rank{list-style:none;margin:0;padding:0;display:grid;gap:10px}
.gp-rank li{display:flex;align-items:center;gap:12px}
.gp-rank .pos{display:grid;place-items:center;width:26px;height:26px;border-radius:50%;flex:none;font-size:11px;font-weight:800;background:var(--gp-s3);color:var(--gp-mut)}
.gp-rank .p1{background:linear-gradient(145deg,#ffe7a6,#c8901f);color:#2b1d00}
.gp-rank .p2{background:linear-gradient(145deg,#eef0f5,#9ea5b5);color:#1b1f2a}
.gp-rank .p3{background:linear-gradient(145deg,#e9a46b,#9c5a26);color:#22120a}
.gp-rank .info{flex:1;min-width:0}
.gp-rank .linha{display:flex;align-items:center;justify-content:space-between;gap:10px}
.gp-rank .linha strong{font-size:12.5px;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.gp-rank .ouro{color:var(--gp-gold);font-weight:700;font-variant-numeric:tabular-nums}
.gp-rank .sub .gp-bar{flex:1;margin-top:0}
.gp-rank .sub span{font-size:10.5px;color:var(--gp-mut);white-space:nowrap;display:inline-flex;align-items:center;gap:3px}
.gp-rank .sub .fogo{color:var(--gp-warn);font-weight:700}

/* cargos */
.gp-cargos{list-style:none;margin:0;padding:0;display:grid;gap:12px}
.gp-cargos .linha{display:flex;justify-content:space-between;gap:10px;font-size:12.5px}
.gp-cargos strong{font-weight:600}
.gp-cargos .linha span{color:var(--gp-mut)}
.gp-cargos .divisor{height:1px;background:var(--gp-line);margin:2px 0}

/* tabelas */
.gp-tablewrap{max-height:340px;overflow:auto;margin:-4px -8px 0;padding:0 8px}
.gp-tablewrap.alto{max-height:560px}
.gp-t{width:100%;border-collapse:separate;border-spacing:0;font-size:12.5px}
.gp-t th{position:sticky;top:0;z-index:1;background:var(--gp-s1);padding:8px 10px;border-bottom:1px solid var(--gp-line);text-align:left;font-size:10.5px;font-weight:600;letter-spacing:.1em;text-transform:uppercase;color:var(--gp-mut)}
.gp-t td{padding:8px 10px;border-bottom:1px solid #1b1f2b;white-space:nowrap}
.gp-t tbody tr{transition:background .12s}
.gp-t tbody tr:hover td{background:#171b25}
.gp-t .r{text-align:right}.gp-t .c{text-align:center}
.gp-nome{display:inline-flex;align-items:center;gap:10px;max-width:240px;min-width:0}
.gp-nome .av{display:grid;place-items:center;width:28px;height:28px;border-radius:50%;flex:none;font-size:10.5px;font-weight:700;color:var(--gp-gold2);background:linear-gradient(145deg,#2a2312,#1a1d28);border:1px solid #3a2f14}
.gp-nome .av{overflow:hidden}
.gp-nome .av img{width:100%;height:100%;object-fit:cover;display:block}
.gp-nome .tx{display:flex;flex-direction:column;min-width:0}
.gp-nome strong{font-weight:600;overflow:hidden;text-overflow:ellipsis}
.gp-nome small{font-size:10.5px;color:var(--gp-mut);overflow:hidden;text-overflow:ellipsis}
.gp-pill{display:inline-block;padding:2px 9px;border-radius:999px;font-size:11px;font-weight:600;white-space:nowrap}
.gp-pill.ok{color:var(--gp-ok);background:#4fc9951a}.gp-pill.no{color:var(--gp-no);background:#ec7a741a}
.gp-pill.warn{color:var(--gp-warn);background:#eea64a1a}.gp-pill.gold{color:var(--gp-gold);background:#e5b54a1a}
.gp-pill.blue{color:var(--gp-blue);background:#7ca6ff1a}.gp-pill.roxo{color:var(--gp-roxo);background:#a48bf61a}
.gp-chips{display:inline-flex;align-items:center;gap:6px;flex-wrap:wrap;justify-content:flex-end}
.gp-vista{display:flex;gap:6px;flex-wrap:wrap;margin:0 0 10px}
.gp-vista button{height:24px;padding:0 9px;border-radius:8px;border:1px solid var(--gp-line2);background:var(--gp-bg);color:var(--gp-mut);font-size:11px;font-weight:650;cursor:pointer}
.gp-vista button.on{border-color:#a48bf6;color:#ece7ff;background:#a48bf622}
.gp-grade{display:grid;grid-template-columns:repeat(auto-fill,minmax(118px,1fr));gap:8px;max-height:460px;overflow:auto;padding:2px 2px 4px}
.gp-pessoa{display:flex;flex-direction:column;align-items:center;gap:3px;min-width:0;padding:8px 6px 9px;border-radius:12px;background:var(--gp-s2);border:1px solid var(--gp-line);border-left-width:3px;text-align:center}
.gp-pessoa.doou{border-left-color:var(--gp-ok)}
.gp-pessoa.conferir{border-left-color:var(--gp-warn)}
.gp-pessoa.falta{border-left-color:#3a3140}
.gp-pessoa .av{display:grid;place-items:center;width:34px;height:34px;border-radius:50%;overflow:hidden;font-size:11px;font-weight:700;color:var(--gp-gold2);background:linear-gradient(145deg,#2a2312,#1a1d28);border:1px solid #3a2f14}
.gp-pessoa .av img{width:100%;height:100%;object-fit:cover;display:block}
.gp-pessoa strong{max-width:100%;font-size:11.5px;font-weight:700;line-height:1.2;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.gp-pessoa .cargo{max-width:100%;padding:1px 6px;border-radius:999px;background:#a48bf61f;color:#cbbefc;font-size:9.5px;font-weight:650;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.gp-pessoa .ouro{min-height:16px;color:var(--gp-gold);font-size:14px;font-weight:750;line-height:1}
.gp-pessoa .ouro.vazio{visibility:hidden}
.gp-pessoa .gp-pill{font-size:10px;padding:1px 7px}
.gp-btn{display:inline-flex;align-items:center;gap:5px;height:26px;padding:0 10px;border-radius:8px;border:1px solid var(--gp-line2);background:var(--gp-bg);color:var(--gp-txt);font-size:11.5px;cursor:pointer}
.gp-btn:hover{border-color:var(--gp-gold);color:var(--gp-gold2)}
.gp-link{color:var(--gp-gold);font-weight:600;font-size:12px;text-decoration:none}.gp-link:hover{text-decoration:underline}

/* movimentos */
.gp-movs{list-style:none;margin:0;padding:0;display:grid;gap:4px}
.gp-movs li{display:grid;grid-template-columns:1fr auto auto;align-items:center;gap:14px;padding:6px 0;border-bottom:1px solid #1b1f2b}
.gp-movs li:last-child{border-bottom:0}
.gp-movs .num{font-size:12.5px;font-weight:700}.gp-movs .dim{font-weight:400;font-size:11.5px}

.gp-filtro-info{padding:10px 14px;border-radius:10px;background:#e5b54a12;border:1px solid #e5b54a40;color:var(--gp-mut);font-size:12.5px}
.gp-filtro-info b{color:var(--gp-gold2)}
.gp-limpar{height:34px;margin-left:auto}
/* estados */
.gp-vazio{padding:28px 0;text-align:center;color:var(--gp-mut);font-size:12.5px}
.gp-aviso{display:flex;align-items:center;gap:10px;margin:24px 28px;padding:14px 16px;border-radius:12px;background:#ec7a7414;border:1px solid #ec7a7440;color:#f1a29d;font-size:13px}

/* responsivo pelo tamanho do painel (não da tela) */
@container (max-width:1180px){.gp-kpis{grid-template-columns:repeat(3,1fr)}.gp-kpis>:first-child{grid-column:span 3}.gp-row-a,.gp-row-b{grid-template-columns:1fr 1fr}.gp-row-a>:first-child,.gp-row-b>:first-child{grid-column:span 2}}
@container (max-width:860px){.gp-row-c{grid-template-columns:1fr}.gp-meta{width:100%}.gp-meta div{flex:1}}
@container (max-width:640px){.gp-grade{grid-template-columns:repeat(auto-fill,minmax(104px,1fr))}.gp-kpis{grid-template-columns:1fr 1fr}.gp-kpis>:first-child{grid-column:span 2}.gp-row-a,.gp-row-b{grid-template-columns:1fr}.gp-row-a>:first-child,.gp-row-b>:first-child{grid-column:auto}.gp-hdr,.gp-toolbar,.gp-body{padding-left:16px;padding-right:16px}.gp-hdr h1{font-size:22px}.gp-hdr h1 span{display:block;margin:4px 0 0}}
`;
