import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { useRoles, type AppRole } from "@/hooks/use-roles";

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
};

const STAFF: AppRole[] = ["owner", "admin", "gm", "mod"];
const BUCKETS = ["0–4h", "5–9h", "10–14h", "15–19h", "20–23h"];
const DIAS = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];
const COR: Record<Alerta["cor"], string> = { vinho: "var(--gp-no)", ambar: "var(--gp-warn)", ouro: "var(--gp-gold)", azul: "var(--gp-blue)", violeta: "var(--gp-roxo)" };
const PILULA: Record<string, string> = { Conferida: "ok", Conferir: "warn", Repetida: "no", "Abaixo meta": "warn", "Sem cadastro": "gold" };
const TIPO: Record<string, string> = { Main: "blue", Principal: "blue", Alt: "roxo", "Sem cadastro": "gold" };

const fmt = (n: number) => Math.round(Number(n) || 0).toLocaleString("pt-BR");
const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);

/* ---------- Dados ao vivo ---------- */
function usePainelGold(ativo: boolean) {
  const [dados, setDados] = useState<Dados | null>(null);
  const [recebidoEm, setRecebidoEm] = useState<string>("");
  const [carregado, setCarregado] = useState(false);

  useEffect(() => {
    if (!ativo) return;
    let vivo = true;
    const ler = async () => {
      const { data } = await supabase.from("gold_painel" as never).select("dados,atualizado_em").eq("id", "gold").maybeSingle();
      if (!vivo) return;
      const linha = data as { dados: Dados; atualizado_em: string } | null;
      setDados(linha?.dados ?? null);
      setRecebidoEm(linha?.atualizado_em ?? "");
      setCarregado(true);
    };
    ler();
    const canal = supabase
      .channel(`gold-painel-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "gold_painel" }, () => ler())
      .subscribe();
    const relogio = setInterval(ler, 3 * 60 * 1000);
    return () => {
      vivo = false;
      clearInterval(relogio);
      supabase.removeChannel(canal);
    };
  }, [ativo]);

  return { dados, recebidoEm, carregado };
}

/* ---------- Página ---------- */
function GoldPage() {
  const { user } = useAuth();
  const { roles, loaded } = useRoles();
  const souStaff = !!user && (roles[user.id] ?? []).some((r) => STAFF.includes(r));
  const { dados, recebidoEm, carregado } = usePainelGold(souStaff);

  const [busca, setBusca] = useState("");
  const [cargo, setCargo] = useState("Todos");
  const [tipo, setTipo] = useState("Todos");
  const [status, setStatus] = useState("Todos");

  if (!loaded) return <div className="gp-vazio">Carregando…</div>;
  if (!souStaff) {
    return (
      <div className="gp">
        <style>{CSS}</style>
        <div className="gp-erro">O Painel Gold é só para a staff do clã (owner, admin, GM e mod).</div>
      </div>
    );
  }

  return (
    <div className="gp">
      <style>{CSS}</style>
      <Banner dados={dados} recebidoEm={recebidoEm} />
      <div className="gp-filtros">
        <label className="gp-f">
          🔎 BUSCAR
          <input className="gp-inp" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="nome no Discord ou no jogo…" />
        </label>
        <label className="gp-f">
          CARGO
          <select className="gp-inp" value={cargo} onChange={(e) => setCargo(e.target.value)}>
            {["Todos", ...new Set((dados?.elenco ?? []).map((p) => p.cargo))].map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <Seg rotulo="TIPO" opcoes={["Todos", "Main", "Alt"]} valor={tipo} onChange={setTipo} />
        <Seg rotulo="STATUS" opcoes={["Todos", "Doou", "Falta", "S/ cadastro"]} valor={status} onChange={setStatus} />
      </div>
      {!carregado ? (
        <div className="gp-vazio">Carregando os dados da planilha…</div>
      ) : !dados ? (
        <div className="gp-erro">
          Ainda não chegou nenhum dado do bot. Confira se o bot está ligado e se o .env dele tem SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY.
        </div>
      ) : (
        <Corpo d={dados} filtros={{ busca, cargo, tipo, status }} />
      )}
    </div>
  );
}

function Seg({ rotulo, opcoes, valor, onChange }: { rotulo: string; opcoes: string[]; valor: string; onChange: (v: string) => void }) {
  return (
    <div className="gp-f">
      {rotulo}
      <div className="gp-seg">
        {opcoes.map((o) => (
          <button key={o} type="button" className={o === valor ? "on" : ""} onClick={() => onChange(o)}>
            {o}
          </button>
        ))}
      </div>
    </div>
  );
}

function Banner({ dados, recebidoEm }: { dados: Dados | null; recebidoEm: string }) {
  const recebido = recebidoEm ? new Date(recebidoEm).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "—";
  return (
    <div className="gp-hdr">
      <svg className="gp-banner" viewBox="0 0 1460 150" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs>
          <linearGradient id="gpBg" x1="0" x2="1" y1="0" y2="1">
            <stop offset="0" stopColor="#1d1406" />
            <stop offset=".45" stopColor="#0d0f17" />
            <stop offset="1" stopColor="#0a0c11" />
          </linearGradient>
          <radialGradient id="gpLua" cx=".5" cy=".5" r=".5">
            <stop offset="0" stopColor="#ffe8ad" />
            <stop offset=".55" stopColor="#e8b84a" stopOpacity=".55" />
            <stop offset="1" stopColor="#e8b84a" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="gpOuro" x1="0" x2="1">
            <stop offset="0" stopColor="#c8901f" />
            <stop offset=".5" stopColor="#ffe7a6" />
            <stop offset="1" stopColor="#c8901f" />
          </linearGradient>
        </defs>
        <rect width="1460" height="150" fill="url(#gpBg)" />
        <circle cx="1060" cy="58" r="70" fill="url(#gpLua)" opacity=".7" />
        <circle cx="1060" cy="58" r="26" fill="#f6d58a" opacity=".85" />
        <path d="M520 150 L640 70 L700 105 L790 40 L880 110 L960 62 L1060 120 L1150 56 L1250 118 L1340 74 L1460 128 L1460 150 Z" fill="#161a26" />
        <path d="M420 150 L560 96 L650 130 L760 84 L860 138 L980 92 L1100 140 L1220 100 L1340 140 L1460 110 L1460 150 Z" fill="#11141d" />
        <g fill="none" stroke="url(#gpOuro)" strokeLinecap="round" opacity=".9">
          <path d="M760 118 C 820 70, 880 130, 940 88 S 1040 40, 1110 78 S 1200 120, 1260 70" strokeWidth="5" />
          <path d="M760 118 C 820 70, 880 130, 940 88 S 1040 40, 1110 78 S 1200 120, 1260 70" strokeWidth="1.5" stroke="#2a2312" strokeDasharray="3 9" />
          <path d="M1260 70 l22 -14 l-6 14 l14 4 l-26 6 z" fill="#e8b84a" strokeWidth="1" />
          <path d="M1270 60 l10 -18 M1276 64 l16 -12" strokeWidth="2" />
        </g>
        <g fill="#e8b84a" opacity=".55">
          {[[610, 40], [700, 22], [880, 30], [1180, 24], [1320, 38], [1400, 18]].map(([x, y]) => (
            <circle key={x} cx={x} cy={y} r="1.4" />
          ))}
        </g>
      </svg>
      <div className="gp-logo">
        <svg viewBox="0 0 40 40" width="30" height="30">
          <path d="M20 3 L35 11.5 L35 28.5 L20 37 L5 28.5 L5 11.5 Z" fill="none" stroke="#3a2600" strokeWidth="2.2" />
          <text x="20" y="26" textAnchor="middle" fontSize="16" fontWeight="900" fill="#3a2600" fontFamily="Georgia,serif">U</text>
        </svg>
      </div>
      <div>
        <h1>
          UTOPIA <span>· PAINEL GOLD</span>
        </h1>
        <div className="gp-sub">Clã do MIR4 · doação semanal de gold{dados ? ` · meta ${fmt(dados.meta)} por pessoa` : ""}</div>
        <div className="gp-tags">
          <span>⚔ MIR4</span>
          <span>🏯 CLÃ 014QHGF022</span>
          <span>🪙 DARKSTEEL &amp; GOLD</span>
        </div>
      </div>
      <div className="gp-status">
        <div className="gp-stbox">ÚLTIMA PRINT<b>{dados?.ultimaPrint ?? "—"}</b></div>
        <div className="gp-stbox live"><span className="gp-dot" />ATUALIZADO<b>{recebido}</b></div>
        <div className="gp-stbox">ÚLTIMO BACKUP<b>{dados?.backup || "—"}</b></div>
      </div>
    </div>
  );
}

function Corpo({ d, filtros }: { d: Dados; filtros: { busca: string; cargo: string; tipo: string; status: string } }) {
  const bate = (nome: string) => !filtros.busca || String(nome).toLowerCase().includes(filtros.busca.toLowerCase());
  const elenco = d.elenco;
  const marcaram = elenco.filter((p) => p.doou).length;
  const total = elenco.length;
  const naoFez = total - marcaram;
  const metaCla = d.meta * total;
  const sp = d.semanaPassada;
  const varGold = sp.gold ? d.total / sp.gold - 1 : null;
  const podemCredito = elenco.filter((p) => !p.doou && p.credito >= d.meta).length;
  const faltaConf = Math.max(0, d.total - d.noControle);
  const semGold = elenco.filter((p) => p.doou && !p.gold).length;

  const maxG = Math.max(1, ...d.dias.map((x) => Math.max(x.gold, x.passada)));
  const media = d.dias.length ? d.dias.reduce((s, x) => s + x.gold, 0) / d.dias.length : 0;
  const maxC = Math.max(1, ...d.calor.flat());
  let pico: { n: number; d: number; b: number } | null = null;
  d.calor.forEach((linha, di) => linha.forEach((n, b) => { if (n && (!pico || n > pico.n)) pico = { n, d: di, b }; }));
  const picoInfo = pico as { n: number; d: number; b: number } | null;
  const corCalor = (n: number) => {
    if (!n) return "#1a1f2c";
    const t = n / maxC;
    const de = [42, 35, 18], ate = [246, 213, 138];
    return `rgb(${de.map((v, i) => Math.round(v + (ate[i] - v) * t)).join(",")})`;
  };
  const maxR = Math.max(1, ...d.ranking.map((r) => r.gold));
  const cobr = d.cobranca.filter((p) => bate(p.nome) && (filtros.cargo === "Todos" || p.cargo === filtros.cargo));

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
  const corAdesao = (t: number) => (t >= 0.8 ? "var(--gp-ok)" : t < 0.6 ? "var(--gp-no)" : "var(--gp-warn)");
  const mains = d.lista.filter((p) => p.tipo !== "Alt");
  const alts = d.lista.filter((p) => p.tipo === "Alt");
  const mainsOk = mains.filter((p) => p.doou).length;
  const altsOk = alts.filter((p) => p.doou).length;

  const lista = d.lista
    .filter(
      (p) =>
        bate(p.nome) &&
        (filtros.cargo === "Todos" || p.cargo === filtros.cargo) &&
        (filtros.tipo === "Todos" || (filtros.tipo === "Alt" ? p.tipo === "Alt" : p.tipo !== "Alt")) &&
        (filtros.status === "Todos" ||
          (filtros.status === "Doou" && p.doou) ||
          (filtros.status === "Falta" && !p.doou) ||
          (filtros.status === "S/ cadastro" && p.tipo === "Sem cadastro")),
    )
    .sort((a, b) => Number(a.doou) - Number(b.doou) || a.nome.localeCompare(b.nome));
  const prints = d.prints.filter((p) => bate(p.discord) || bate(p.servidor));
  const totalAlertas = d.alertas.reduce((s, a) => s + a.n, 0);

  return (
    <div className="gp-body">
      <div className="gp-grid gp-kpis">
        <div className="gp-card accent">
          <div className="gp-stripe" style={{ background: "var(--gp-gold)" }} />
          <div className="gp-lbl"><span>🪙 TOTAL DOADO</span><span className="gp-badge gold">{pct(d.total, metaCla)}% da meta</span></div>
          <div className="gp-val" style={{ color: "var(--gp-gold)" }}>{fmt(d.total)}</div>
          <Barra pct={pct(d.total, metaCla)} cor="linear-gradient(90deg,#c8901f,#f6d58a)" />
          <div className="gp-foot">
            {varGold === null ? "sem semana anterior no backup" : (
              <><span className={varGold >= 0 ? "up" : "down"}>{varGold >= 0 ? "▲" : "▼"} {Math.abs(Math.round(varGold * 100))}%</span> vs semana passada ({fmt(sp.gold)})</>
            )}{" "}· meta do clã {fmt(metaCla)}
          </div>
        </div>
        <Kpi cor="var(--gp-ok)" rotulo="✓ MARCARAM" badge={`${pct(marcaram, total)}%`} badgeTom="ok" valor={<>{marcaram}<small> / {total}</small></>} barra={pct(marcaram, total)}
          foot={sp.pessoas ? <><span className={marcaram >= sp.pessoas ? "up" : "down"}>{marcaram >= sp.pessoas ? "▲" : "▼"} {Math.abs(marcaram - sp.pessoas)}</span> vs semana passada</> : "no elenco ativo"} />
        <Kpi cor="var(--gp-no)" rotulo="✕ AINDA NÃO" badge={String(naoFez)} badgeTom="no" valor={naoFez} barra={pct(naoFez, total)} foot={`${podemCredito} podem pagar com crédito`} />
        <Kpi cor="var(--gp-warn)" rotulo="⚠ FALTA CONFERIR" badge={`${semGold} pessoas`} badgeTom="warn" valor={fmt(faltaConf)} foot={`no controle: ${fmt(d.noControle)} de ${fmt(d.total)}`} />
        <Kpi cor="var(--gp-blue)" rotulo="💳 CRÉDITO EM CAIXA" valor={fmt(d.creditoCaixa)}
          foot={<>{d.creditoPessoas} pessoas com saldo<br />cobre {Math.floor(d.creditoCaixa / (d.meta || 1))} doações de {fmt(d.meta)}</>} />
      </div>

      <div className="gp-grid gp-row2">
        <div className="gp-card">
          <div className="gp-sec">📊 GOLD POR DIA <span className="r">média {fmt(media)} / dia</span></div>
          {d.dias.length ? (
            <>
              <div className="gp-chart">
                <div className="gp-avg" style={{ bottom: `${(media / maxG) * 86}%` }}><span>média</span></div>
                {d.dias.map((x, i) => (
                  <div key={x.data} className={`gp-col ${i === d.dias.length - 1 ? "today" : ""}`} title={`${x.prints} prints`}>
                    <div className="v">{fmt(x.gold)}</div>
                    <div className="pair">
                      <div className="b" style={{ height: `${(x.gold / maxG) * 100}%` }} />
                      <div className="p" style={{ height: `${(x.passada / maxG) * 100}%` }} title={`semana passada: ${fmt(x.passada)}`} />
                    </div>
                  </div>
                ))}
              </div>
              <div className="gp-days">{d.dias.map((x) => <div key={x.data}><b>{x.dia}</b>{x.data}</div>)}</div>
              <div className="gp-legend"><span><i style={{ background: "var(--gp-gold)" }} />esta semana</span><span><i style={{ background: "#3a4560" }} />semana passada</span></div>
            </>
          ) : <div className="gp-vazio">Sem prints nesta semana ainda.</div>}
        </div>
        <div className="gp-card">
          <div className="gp-sec">🚨 ALERTAS <span className="r">{totalAlertas ? "confere antes do backup" : "tudo em ordem ✓"}</span></div>
          {d.alertas.map((a) => (
            <div key={a.titulo} className={`gp-alert ${a.n ? "" : "zero"}`} style={{ borderColor: COR[a.cor] }}>
              <div><div className="t">{a.titulo}</div><div className="d">{a.detalhe}</div></div>
              <div className="n" style={{ color: COR[a.cor] }}>{a.n}</div>
            </div>
          ))}
        </div>
        <div className="gp-card">
          <div className="gp-sec">🕒 QUANDO O CLÃ DOA</div>
          <div className="gp-heat">
            <div className="h" />
            {BUCKETS.map((b) => <div key={b} className="h">{b}</div>)}
            {d.calor.map((linha, di) => [
              <div key={`d${di}`} className="h">{DIAS[di]}</div>,
              ...linha.map((n, b) => <div key={`${di}-${b}`} style={{ background: corCalor(n) }} title={`${n} prints`}>{n || ""}</div>),
            ])}
          </div>
          <div className="gp-foot" style={{ marginTop: 10 }}>
            {picoInfo ? <>Pico: <b style={{ color: "var(--gp-gold)" }}>{DIAS[picoInfo.d]} {BUCKETS[picoInfo.b]}</b> → bom horário para a cobrança.</> : "Sem prints ainda."}
          </div>
        </div>
      </div>

      <div className="gp-grid gp-row3">
        <div className="gp-card">
          <div className="gp-sec">🏆 RANKING DA TEMPORADA <span className="r">soma dos backups</span></div>
          {d.ranking.length ? (
            <table className="gp-t"><thead><tr><th>Jogador</th><th className="r">Gold total</th><th className="c">Semanas</th><th style={{ width: "28%" }} /></tr></thead>
              <tbody>{d.ranking.filter((r) => bate(r.nome)).map((r) => {
                const i = d.ranking.indexOf(r);
                return (
                  <tr key={r.nome}>
                    <td className="name"><span className={`gp-medal ${i < 3 ? `m${i + 1}` : "mx"}`}>{i + 1}</span>{r.nome}</td>
                    <td className="r" style={{ color: "var(--gp-gold)" }}>{fmt(r.gold)}</td>
                    <td className={`c ${r.semanas >= 8 ? "streak" : ""}`}>{r.semanas >= 8 ? "🔥 " : ""}{r.semanas}</td>
                    <td><Barra pct={(r.gold / maxR) * 100} cor="var(--gp-gold)" fina /></td>
                  </tr>
                );
              })}</tbody></table>
          ) : <div className="gp-vazio">Sem histórico de backup ainda.</div>}
        </div>
        <div className="gp-card">
          <div className="gp-sec">📣 LISTA DE COBRANÇA <span className="r">quem falta, do mais atrasado</span></div>
          {cobr.length ? (
            <>
              <table className="gp-t"><thead><tr><th>Jogador</th><th className="c">Semanas</th><th className="r">Crédito</th><th className="c">Tipo</th></tr></thead>
                <tbody>{cobr.map((p) => (
                  <tr key={p.nome}>
                    <td className="name">{p.nome}<div className="sm">{p.cargo}</div></td>
                    <td className="c" style={{ color: p.semanas ? "var(--gp-txt)" : "var(--gp-no)" }}>{p.semanas}</td>
                    <td className="r" style={{ color: p.credito >= d.meta ? "var(--gp-ok)" : "var(--gp-mut)" }}>{fmt(p.credito)}{p.credito >= d.meta ? " ✓" : ""}</td>
                    <td className="c"><span className={`gp-pill ${TIPO[p.tipo] || "blue"}`}>{p.tipo || "—"}</span></td>
                  </tr>
                ))}</tbody></table>
              <div className="gp-foot" style={{ marginTop: 8 }}>💡 Quem tem crédito ✓ dá para quitar no bloco de crédito da planilha com "Pagar EXP".</div>
            </>
          ) : <div className="gp-vazio">Ninguém faltando 🎉</div>}
        </div>
        <div className="gp-card">
          <div className="gp-sec">👥 POR CARGO</div>
          <table className="gp-t"><thead><tr><th>Cargo</th><th className="c">Doaram</th><th className="r">Gold</th><th style={{ width: "38%" }}>Adesão</th></tr></thead>
            <tbody>{porCargo.map(([nome, c]) => {
              const t = c.doaram / c.pessoas;
              return (
                <tr key={nome}>
                  <td className="name">{nome}</td><td className="c">{c.doaram}/{c.pessoas}</td>
                  <td className="r" style={{ color: "var(--gp-gold)" }}>{fmt(c.gold)}</td>
                  <td><div className="gp-mini"><Barra pct={t * 100} cor={corAdesao(t)} fina /><span>{Math.round(t * 100)}%</span></div></td>
                </tr>
              );
            })}</tbody></table>
          <div className="gp-sec" style={{ marginTop: 16 }}>⚔ MAIN × ALT</div>
          <div className="gp-mini" style={{ marginBottom: 8 }}><b className="lbl">Main</b><Barra pct={pct(mainsOk, mains.length)} cor="var(--gp-ok)" /><span>{mainsOk}/{mains.length}</span></div>
          <div className="gp-mini"><b className="lbl">Alt</b><Barra pct={pct(altsOk, alts.length)} cor="var(--gp-roxo)" /><span>{altsOk}/{alts.length}</span></div>
          <div className="gp-sec" style={{ marginTop: 16 }}>🧾 ÚLTIMOS MOVIMENTOS DE CRÉDITO</div>
          {d.movimentos.length ? (
            <div className="gp-hist">{d.movimentos.map((m, i) => (
              <div key={i}><span><b>{m.nome}</b> <span className="sm">{m.acao}</span></span><span className={m.valor >= 0 ? "up" : "down"}>{m.valor >= 0 ? "+" : "−"}{fmt(Math.abs(m.valor))}</span><span className="sm">saldo {fmt(m.saldo)} · {m.quando}</span></div>
            ))}</div>
          ) : <div className="gp-vazio" style={{ padding: "12px 0" }}>Sem movimentos ainda.</div>}
        </div>
      </div>

      <div className="gp-grid gp-row4">
        <div className="gp-card">
          <div className="gp-sec">📋 ELENCO <span className="r"><span className="gp-pill ok">{lista.filter((p) => p.doou).length} ✓</span> <span className="gp-pill no">{lista.filter((p) => !p.doou).length} ✕</span> <span className="gp-pill gold">{lista.filter((p) => p.tipo === "Sem cadastro").length} s/ cad.</span></span></div>
          {lista.length ? (
            <div className="gp-scroll"><table className="gp-t"><thead><tr><th>Nome</th><th className="c">Tipo</th><th className="r">Crédito</th><th className="r">Gold</th><th className="c">Doação</th></tr></thead>
              <tbody>{lista.map((p) => (
                <tr key={p.nome}>
                  <td className="name">{p.nome}<div className="sm">{p.cargo}</div></td>
                  <td className="c"><span className={`gp-pill ${TIPO[p.tipo]}`}>{p.tipo === "Sem cadastro" ? "S/ cad." : p.tipo}</span></td>
                  <td className="r" style={{ color: p.credito ? "var(--gp-blue)" : "var(--gp-mut)" }}>{fmt(p.credito)}</td>
                  <td className="r" style={{ color: p.gold && p.gold < d.meta ? "var(--gp-warn)" : "var(--gp-txt)" }}>{p.gold ? fmt(p.gold) + (p.gold < d.meta ? " ⚠" : "") : "—"}</td>
                  <td className="c"><span className={`gp-pill ${p.doou ? "ok" : "no"}`}>{p.doou ? "SIM" : "NÃO"}</span></td>
                </tr>
              ))}</tbody></table></div>
          ) : <div className="gp-vazio">Ninguém neste filtro.</div>}
        </div>
        <div className="gp-card">
          <div className="gp-sec">🖨 PRINTS DO CLÃ <span className="r"><span className="gp-pill gold">{prints.length} prints</span></span></div>
          {prints.length ? (
            <div className="gp-scroll"><table className="gp-t"><thead><tr><th>Servidor</th><th className="r">Gold</th><th className="c">Quando</th><th className="c">Situação</th><th className="c">Print</th></tr></thead>
              <tbody>{prints.map((p, i) => (
                <tr key={`${p.link}-${i}`}>
                  <td className="name">{p.servidor}<div className="sm">{p.discord}</div></td>
                  <td className="r" style={{ color: p.gold < d.meta ? "var(--gp-warn)" : "var(--gp-gold)" }}>{fmt(p.gold)}</td>
                  <td className="c">{p.data} {p.hora}</td>
                  <td className="c"><span className={`gp-pill ${PILULA[p.situacao] || "gold"}`}>{p.situacao}</span></td>
                  <td className="c">{/^https:\/\//.test(p.link) ? <a className="gp-link" href={p.link} target="_blank" rel="noopener noreferrer">abrir ↗</a> : "—"}</td>
                </tr>
              ))}</tbody></table></div>
          ) : <div className="gp-vazio">Nenhuma print neste filtro.</div>}
        </div>
      </div>
    </div>
  );
}

function Barra({ pct: p, cor, fina }: { pct: number; cor: string; fina?: boolean }) {
  return <div className={`gp-bar ${fina ? "fina" : ""}`}><i style={{ width: `${Math.max(0, Math.min(100, p))}%`, background: cor }} /></div>;
}

function Kpi({ cor, rotulo, badge, badgeTom, valor, barra, foot }: {
  cor: string; rotulo: string; badge?: string; badgeTom?: string; valor: React.ReactNode; barra?: number; foot: React.ReactNode;
}) {
  return (
    <div className="gp-card">
      <div className="gp-stripe" style={{ background: cor }} />
      <div className="gp-lbl"><span>{rotulo}</span>{badge ? <span className={`gp-badge ${badgeTom}`}>{badge}</span> : null}</div>
      <div className="gp-val md" style={{ color: cor }}>{valor}</div>
      {barra !== undefined ? <Barra pct={barra} cor={cor} /> : null}
      <div className="gp-foot">{foot}</div>
    </div>
  );
}

const CSS = `
.gp{--gp-canvas:#0a0c11;--gp-s1:#131720;--gp-s2:#1a1f2c;--gp-s3:#242b3d;--gp-line:#283044;--gp-txt:#eef0f4;--gp-mut:#8a91a3;
--gp-gold:#e8b84a;--gp-gold2:#f6d58a;--gp-goldbg:#2a2312;--gp-ok:#5fd19a;--gp-okbg:#11261c;--gp-no:#ef7f7a;--gp-nobg:#2c1617;
--gp-warn:#f0a94a;--gp-warnbg:#2b2113;--gp-blue:#7aa7ff;--gp-bluebg:#141d33;--gp-roxo:#a78bfa;--gp-roxobg:#211a38;
background:var(--gp-canvas);color:var(--gp-txt);font-size:13px;border:1px solid #1a1f2b;border-radius:14px;overflow:hidden}
.gp *{box-sizing:border-box}
.gp-hdr{position:relative;overflow:hidden;min-height:150px;display:flex;align-items:center;gap:18px;padding:16px 22px;border-bottom:2px solid var(--gp-gold);flex-wrap:wrap}
.gp-hdr>*{position:relative;z-index:1}
.gp-hdr .gp-banner{position:absolute;inset:0;width:100%;height:100%;z-index:0}
.gp-logo{width:58px;height:58px;border-radius:14px;background:radial-gradient(circle at 35% 30%,#ffe7a6,#c8901f 70%);display:grid;place-items:center;box-shadow:0 0 24px #e8b84a55;flex:none}
.gp-hdr h1{font-size:30px;letter-spacing:5px;font-family:Georgia,"Times New Roman",serif;text-shadow:0 2px 10px #000;margin:0;font-weight:700}
.gp-hdr h1 span{color:var(--gp-gold);font-size:20px;letter-spacing:3px}
.gp-sub{color:var(--gp-mut);font-size:12px;margin-top:3px}
.gp-tags{display:flex;gap:6px;margin-top:8px;flex-wrap:wrap}
.gp-tags span{font-size:10px;font-weight:800;letter-spacing:1px;color:var(--gp-gold2);background:#0a0c11cc;border:1px solid #5a4718;border-radius:20px;padding:3px 9px}
.gp-status{margin-left:auto;display:flex;gap:10px;flex-wrap:wrap}
.gp-stbox{background:#0a0c11cc;border:1px solid var(--gp-line);border-radius:8px;padding:7px 12px;font-size:10.5px;color:var(--gp-mut);text-align:right;letter-spacing:.5px}
.gp-stbox b{display:block;color:var(--gp-txt);font-size:13px;margin-top:2px;letter-spacing:0}
.gp-stbox.live b{color:var(--gp-ok)}
.gp-dot{display:inline-block;width:7px;height:7px;border-radius:50%;background:var(--gp-ok);box-shadow:0 0 8px var(--gp-ok);margin-right:5px}
.gp-filtros{display:flex;gap:16px;align-items:center;padding:12px 22px;background:var(--gp-s1);border-bottom:1px solid var(--gp-line);flex-wrap:wrap}
.gp-f{display:flex;align-items:center;gap:8px;font-size:10.5px;color:var(--gp-mut);font-weight:700;letter-spacing:1px}
.gp-inp{background:var(--gp-s2);border:1px solid var(--gp-line);border-radius:6px;padding:7px 11px;color:var(--gp-txt);font-size:12.5px;outline:none}
.gp-inp:focus{border-color:var(--gp-gold)}
input.gp-inp{min-width:210px}
.gp-seg{display:flex;background:var(--gp-s2);border:1px solid var(--gp-line);border-radius:6px;overflow:hidden}
.gp-seg button{padding:7px 12px;font-size:12px;color:var(--gp-mut);background:none;border:0;cursor:pointer}
.gp-seg button.on{background:var(--gp-gold);color:#2b1d00;font-weight:800}
.gp-body{padding:16px 22px 26px}
.gp-grid{display:grid;gap:14px;margin-top:14px}
.gp-grid:first-child{margin-top:0}
.gp-kpis{grid-template-columns:1.45fr 1fr 1fr 1fr 1fr}
.gp-row2{grid-template-columns:1.35fr 1fr 1fr}
.gp-row3{grid-template-columns:1fr 1.15fr 1fr}
.gp-row4{grid-template-columns:1fr 1.25fr}
.gp-card{background:var(--gp-s1);border:1px solid var(--gp-line);border-radius:10px;padding:15px 17px;position:relative;overflow:hidden;min-width:0}
.gp-card.accent{border-color:#5a4718;background:linear-gradient(160deg,#1e1809 0%,var(--gp-s1) 60%)}
.gp-stripe{position:absolute;left:0;top:0;bottom:0;width:4px}
.gp-lbl{font-size:10.5px;color:var(--gp-mut);font-weight:700;letter-spacing:1.3px;display:flex;justify-content:space-between;align-items:center;gap:6px}
.gp-val{font-size:38px;font-weight:800;margin-top:7px;letter-spacing:-1px}
.gp-val.md{font-size:30px}
.gp-val small{font-size:16px;color:var(--gp-mut);letter-spacing:0}
.gp-foot{font-size:11.5px;color:var(--gp-mut);margin-top:5px;line-height:1.4}
.gp .up{color:var(--gp-ok);font-weight:700}.gp .down{color:var(--gp-no);font-weight:700}
.gp-bar{height:7px;background:var(--gp-s3);border-radius:6px;margin-top:11px;overflow:hidden;flex:1}
.gp-bar.fina{height:6px;margin-top:0}
.gp-bar i{display:block;height:100%;border-radius:6px;transition:width .4s}
.gp-badge,.gp-pill{display:inline-block;padding:3px 9px;border-radius:20px;font-size:10.5px;font-weight:800;text-align:center}
.gp-pill{font-size:10px;min-width:40px}
.gp .ok{background:var(--gp-okbg);color:var(--gp-ok)}.gp .no{background:var(--gp-nobg);color:var(--gp-no)}.gp .gold{background:var(--gp-goldbg);color:var(--gp-gold)}
.gp .warn{background:var(--gp-warnbg);color:var(--gp-warn)}.gp .blue{background:var(--gp-bluebg);color:var(--gp-blue)}.gp .roxo{background:var(--gp-roxobg);color:var(--gp-roxo)}
.gp-sec{font-size:12.5px;font-weight:800;letter-spacing:1px;display:flex;align-items:center;gap:7px;margin-bottom:12px}
.gp-sec .r{margin-left:auto;font-size:11px;color:var(--gp-mut);font-weight:400;letter-spacing:0}
.gp-chart{display:flex;align-items:flex-end;gap:12px;height:180px;padding:0 4px;border-bottom:1px solid var(--gp-line);position:relative}
.gp-col{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;height:100%}
.gp-col .v{font-size:11.5px;font-weight:700;color:var(--gp-gold2);margin-bottom:4px}
.gp-col .pair{display:flex;gap:3px;width:100%;max-width:62px;align-items:flex-end;height:86%}
.gp-col .b{flex:1;border-radius:5px 5px 0 0;background:linear-gradient(180deg,#f6d58a,#c8901f);min-height:2px}
.gp-col .p{flex:.6;border-radius:4px 4px 0 0;background:#3a4560;min-height:2px}
.gp-col.today .b{background:linear-gradient(180deg,#fff0c4,#e8b84a);box-shadow:0 0 14px #e8b84a55}
.gp-avg{position:absolute;left:0;right:0;border-top:1px dashed #f6d58a88;pointer-events:none}
.gp-avg span{position:absolute;right:0;top:-16px;font-size:10px;color:var(--gp-gold2)}
.gp-days{display:flex;gap:12px;padding:7px 4px 0}
.gp-days div{flex:1;text-align:center;font-size:10.5px;color:var(--gp-mut)}.gp-days b{display:block;color:var(--gp-txt);font-size:11.5px}
.gp-legend{display:flex;gap:14px;font-size:11px;color:var(--gp-mut);margin-top:9px}
.gp-legend i{display:inline-block;width:10px;height:10px;border-radius:2px;margin-right:5px;vertical-align:-1px}
.gp-vazio{color:var(--gp-mut);font-size:12px;padding:24px 0;text-align:center}
.gp-erro{margin:30px auto;max-width:640px;background:var(--gp-nobg);color:var(--gp-no);border:1px solid #5a2a2a;border-radius:10px;padding:18px;text-align:center}
.gp-t{width:100%;border-collapse:collapse;font-size:12px}
.gp-t th{font-size:10px;color:var(--gp-mut);letter-spacing:1px;text-align:left;padding:7px 9px;background:var(--gp-s2);font-weight:700;position:sticky;top:0}
.gp-t .r{text-align:right}.gp-t .c{text-align:center}
.gp-t td{padding:7px 9px;border-bottom:1px solid #1c2130;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:220px}
.gp-t tr:nth-child(even) td{background:#10131b}
.gp .name{font-weight:700}.gp .sm{color:var(--gp-mut);font-size:10.5px;font-weight:400}
.gp-mini{display:flex;align-items:center;gap:7px}.gp-mini span{font-size:10.5px;min-width:44px;text-align:right;color:var(--gp-mut)}
.gp-mini .lbl{min-width:36px;font-size:12px}
.gp-link{color:var(--gp-gold);font-weight:700;text-decoration:none}.gp-link:hover{text-decoration:underline}
.gp-medal{display:inline-grid;place-items:center;width:20px;height:20px;border-radius:50%;font-size:10.5px;font-weight:900;margin-right:6px}
.gp-medal.m1{background:#e8b84a;color:#2b1d00}.gp-medal.m2{background:#c7ccd8;color:#1b1f2a}.gp-medal.m3{background:#c07a3f;color:#22120a}.gp-medal.mx{background:var(--gp-s3);color:var(--gp-mut)}
.gp .streak{color:var(--gp-warn);font-weight:800}
.gp-scroll{max-height:420px;overflow:auto;border-radius:6px}
.gp-alert{display:flex;gap:10px;align-items:center;padding:9px 11px;border-radius:8px;background:var(--gp-s2);margin-bottom:8px;font-size:12px;border-left:3px solid}
.gp-alert .t{font-weight:800}.gp-alert .d{color:var(--gp-mut);font-size:11px;margin-top:2px}
.gp-alert .n{margin-left:auto;font-weight:800;font-size:16px}.gp-alert.zero{opacity:.45}
.gp-heat{display:grid;grid-template-columns:38px repeat(5,1fr);gap:4px;font-size:10px;color:var(--gp-mut)}
.gp-heat div{height:26px;border-radius:4px;display:grid;place-items:center;font-weight:700;color:#2b1d00}
.gp-heat .h{background:none;height:auto;color:var(--gp-mut);font-weight:400}
.gp-hist div{display:flex;justify-content:space-between;gap:8px;font-size:11.5px;padding:7px 0;border-bottom:1px dashed #262c3d}
@media (max-width:1100px){.gp-kpis,.gp-row2,.gp-row3,.gp-row4{grid-template-columns:1fr 1fr}}
@media (max-width:700px){.gp-kpis,.gp-row2,.gp-row3,.gp-row4{grid-template-columns:1fr}.gp-status{margin-left:0}}
`;
