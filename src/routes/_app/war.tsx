import { createFileRoute } from "@tanstack/react-router";
import { useState, type CSSProperties, type ReactNode } from "react";
import {
  BarChart3, CalendarDays, Check, Coins, Crown, ExternalLink, Gem, Image as ImageIcon, ListOrdered, Minus, Swords, Target, Trophy, UserX, X,
} from "lucide-react";
import {
  Avatar, Barras, BotaoCsv, Busca, Card, FotosProvider, InfoFiltro, Limpar, Nome, Pagina, Pill, Seg, Vazio,
  contem, fmt, pct, useStaff, usePainel,
} from "@/components/painel/base";

export const Route = createFileRoute("/_app/war")({
  head: () => ({ meta: [{ title: "Painel War — Utopia" }] }),
  component: WarPage,
});

type Pessoa = { nome: string; servidor: string; pontos: number; wars: number; crystal: number; war: string; crystalSt: string; pagamento: string; id: string };
type Print = { nome: string; id: string; pontos: number; wars: number; crystal: number; data: string; hora: string; link: string };
type Dados = {
  semana: string;
  atualizado: string;
  pessoas: Pessoa[];
  prints: Print[];
  dias: { dia: string; semana: string; war: number; crystal: number; prints: number }[];
  cotas: { nome: string; servidor: string; pontos: number; quando: string; id: string }[];
  totais: { prints: number; wars: number; crystal: number };
  fotos?: Record<string, string>;
};

const COR_WAR = "#ef7f7a";
const COR_CRY = "#7ca6ff";
const META_PRESENCA = 50; // meta de membros presentes na war por semana
const pago = (p: Pessoa) => /^pago/i.test(p.pagamento);

function WarPage() {
  const { staff } = useStaff();
  const { dados, recebidoEm, carregado } = usePainel<Dados>("war", staff);
  const [busca, setBusca] = useState("");
  const [ver, setVer] = useState("Todos");
  const [pag, setPag] = useState("Todos");
  const ativo = !!busca.trim() || ver !== "Todos" || pag !== "Todos";

  return (
    <Pagina
      cfgId="war" temaPadrao="war"
      titulo="Utopia" destaque="Painel War" eyebrow="Clã 014QHGF022 · MIR4" acento="#ef7f7a"
      sub="Presença em war e crystal do clã"
      recebidoEm={recebidoEm} carregado={carregado} temDados={!!dados}
      meta={[{ rotulo: "Semana", valor: dados?.semana ?? "" }, { rotulo: "Prints", valor: dados ? String(dados.totais.prints) : "" }]}
      filtros={
        <>
          <Busca valor={busca} onChange={setBusca} placeholder="Buscar por nome no Discord ou no jogo" />
          <Seg rotulo="Ver" opcoes={["Todos", "War", "Crystal", "Sem war", "Sem crystal"]} valor={ver} onChange={setVer} />
          <Seg rotulo="Pagamento" opcoes={["Todos", "Aberto", "Pago"]} valor={pag} onChange={setPag} />
          <Limpar visivel={ativo} onClick={() => { setBusca(""); setVer("Todos"); setPag("Todos"); }} />
        </>
      }
    >
      {dados ? (
        <FotosProvider value={dados.fotos ?? {}}>
          <style>{CSS_WAR}</style>
          <Corpo d={dados} busca={busca} ver={ver} pag={pag} ativo={ativo} />
        </FotosProvider>
      ) : null}
    </Pagina>
  );
}

function Corpo({ d, busca, ver, pag, ativo }: { d: Dados; busca: string; ver: string; pag: string; ativo: boolean }) {
  const passa = (p: Pessoa) =>
    (contem(p.nome, busca) || contem(p.servidor, busca)) &&
    (ver === "Todos" ||
      (ver === "War" && p.wars > 0) ||
      (ver === "Crystal" && p.crystal > 0) ||
      (ver === "Sem war" && p.war === "falta") ||
      (ver === "Sem crystal" && p.crystalSt === "falta")) &&
    (pag === "Todos" || (pag === "Pago" ? pago(p) : !pago(p)));
  const pessoas = d.pessoas.filter(passa);
  const nomes = new Set(pessoas.flatMap((p) => [p.nome.toLowerCase(), p.servidor.toLowerCase()]));
  const ids = new Set(pessoas.map((p) => p.id).filter(Boolean));
  const doFiltro = (nome: string, id: string) =>
    !ativo || (!!id && ids.has(id)) || nomes.has(nome.toLowerCase()) || (!!busca.trim() && ver === "Todos" && pag === "Todos" && contem(nome, busca));
  const prints = d.prints.filter((p) => doFiltro(p.nome, p.id) && (ver !== "War" || p.wars > 0) && (ver !== "Crystal" || p.crystal > 0));
  const cotas = d.cotas.filter((c) => doFiltro(c.nome, c.id) || doFiltro(c.servidor, c.id));

  const total = pessoas.length;
  const foiWar = pessoas.filter((p) => p.war !== "falta").length;
  const foiCry = pessoas.filter((p) => p.crystalSt !== "falta").length;
  const completos = pessoas.filter((p) => p.war !== "falta" && p.crystalSt !== "falta").length;
  const faltam = pessoas.filter((p) => p.war === "falta" || p.crystalSt === "falta");
  const wars = ativo ? prints.reduce((s, p) => s + p.wars, 0) : d.totais.wars;
  const crys = ativo ? prints.reduce((s, p) => s + p.crystal, 0) : d.totais.crystal;
  const pontos = pessoas.reduce((s, p) => s + p.pontos, 0);
  const posicao = (p: Pessoa) => d.pessoas.filter((o) => o.pontos > p.pontos).length + 1;
  const ordenados = [...pessoas].sort((a, b) => b.pontos - a.pontos);
  // pódio só faz sentido se não houver mais de 3 empatados no topo
  const podio = ordenados.length >= 4 && ordenados[3].pontos === ordenados[0].pontos ? [] : ordenados.slice(0, 3);
  const empatadosTopo = ordenados.filter((p) => p.pontos === ordenados[0]?.pontos).length;
  const maxPontos = Math.max(1, ...d.pessoas.map((p) => p.pontos));

  // prints agrupadas por dia (já vêm do mais novo para o mais antigo)
  const porDia: { dia: string; itens: Print[] }[] = [];
  for (const p of prints) {
    const ultimo = porDia[porDia.length - 1];
    if (ultimo && ultimo.dia === p.data) ultimo.itens.push(p);
    else porDia.push({ dia: p.data, itens: [p] });
  }
  const semanaDe = (dia: string) => d.dias.find((x) => x.dia === dia)?.semana ?? "";

  return (
    <>
      {ativo ? <InfoFiltro mostrando={total} total={d.pessoas.length} rotulo="jogadores" /> : null}

      {/* Resumo */}
      <section className="gw-resumo">
        <div className="gp-card gw-hero">
          <div className="gw-hero-tx">
            <p className="gp-eyebrow">Presença da semana</p>
            <div className="gw-big num">{pct(completos, total)}<small>%</small></div>
            <p className="gw-hero-sub"><b>{completos}</b> de {total} fizeram war e crystal</p>
            <div className="gw-legenda">
              <span><i style={{ background: COR_WAR }} /> War {foiWar}/{total}</span>
              <span><i style={{ background: COR_CRY }} /> Crystal {foiCry}/{total}</span>
            </div>
          </div>
          <div className="gw-aneis">
            <Anel valor={pct(foiWar, total)} cor={COR_WAR} rotulo="War" icone={<Swords size={14} />} />
            <Anel valor={pct(foiCry, total)} cor={COR_CRY} rotulo="Crystal" icone={<Gem size={14} />} />
          </div>
        </div>
        <div className="gw-stats">
          <Stat icone={<ImageIcon size={15} />} cor="var(--gp-gold)" rotulo="Prints" valor={fmt(prints.length)} sub={`${fmt(wars)} war · ${fmt(crys)} crystal`} />
          <Stat icone={<Target size={15} />} cor="var(--gp-ok)" rotulo="Pontos" valor={fmt(pontos)} sub={`média ${fmt(total ? pontos / total : 0)} por pessoa`} />
          <Stat icone={<UserX size={15} />} cor="var(--gp-warn)" rotulo="Faltando" valor={String(faltam.length)}
            sub={`${pessoas.filter((p) => p.war === "falta").length} sem war · ${pessoas.filter((p) => p.crystalSt === "falta").length} sem crystal`} />
          <Stat icone={<Coins size={15} />} cor="var(--gp-blue)" rotulo="Cotas" valor={String(cotas.length)}
            sub={`${pessoas.filter(pago).length} pagamentos feitos`} />
        </div>
      </section>

      <Meta d={d} />

      {/* Gráfico + faltando */}
      <section className="gw-dupla">
        <Card icone={<BarChart3 size={15} />} titulo="Presença por dia" meta={`${d.dias.length} ${d.dias.length === 1 ? "dia" : "dias"} com print`}>
          <Barras altura={210} rotulos={d.dias.map((x) => x.semana)} sub={d.dias.map((x) => x.dia)}
            series={[{ nome: "War", cor: COR_WAR, valores: d.dias.map((x) => x.war) }, { nome: "Crystal", cor: COR_CRY, valores: d.dias.map((x) => x.crystal) }]} />
        </Card>
        <Card icone={<UserX size={15} />} titulo="Quem falta" meta={faltam.length ? `${faltam.length} ${faltam.length === 1 ? "pessoa" : "pessoas"}` : "ninguém"}>
          {faltam.length ? (
            <ul className="gw-faltam">
              {faltam.map((p) => (
                <li key={`${p.nome}-${p.servidor}`}>
                  <Nome nome={p.nome} sub={p.servidor} id={p.id} />
                  <span className="gw-tags">
                    {p.war === "falta" ? <span className="gw-tag war">sem war</span> : null}
                    {p.crystalSt === "falta" ? <span className="gw-tag cry">sem crystal</span> : null}
                  </span>
                </li>
              ))}
            </ul>
          ) : <Vazio texto="Todo mundo foi. 🎉" />}
        </Card>
      </section>

      {/* Pódio */}
      {podio.length ? (
        <section className="gw-podio">
          {podio.map((p, i) => (
            <div key={`${p.nome}-${i}`} className={`gp-card gw-lugar l${posicao(p)}`}>
              <span className="gw-medalha">{posicao(p) === 1 ? <Crown size={14} /> : posicao(p)}</span>
              <Avatar nome={p.nome} id={p.id} tamanho={54} />
              <div className="gw-lugar-tx">
                <strong>{p.nome}</strong>
                <small>{p.servidor || "—"}</small>
              </div>
              <div className="gw-lugar-pts num">{fmt(p.pontos)}<small>pts</small></div>
              <div className="gw-lugar-st">
                <Status s={p.war} n={p.wars} tipo="War" />
                <Status s={p.crystalSt} n={p.crystal} tipo="Crystal" />
              </div>
            </div>
          ))}
        </section>
      ) : null}

      {!podio.length && empatadosTopo > 3 ? (
        <div className="gw-empate"><Crown size={15} /> <b>{empatadosTopo}</b> jogadores empatados em 1º com {fmt(ordenados[0].pontos)} pontos</div>
      ) : null}

      {/* Ranking + prints */}
      <section className="gw-dupla larga">
        <Card icone={<Trophy size={15} />} titulo="Ranking da semana"
          meta={<span className="gp-chips"><Pill tom="gold">{total} jogadores</Pill><BotaoCsv nome="ranking-war" linhas={[["Posição", "Nome", "Servidor", "Pontos", "Wars", "Crystal", "War", "Crystal", "Pagamento"], ...pessoas.map((p) => [posicao(p), p.nome, p.servidor, p.pontos, p.wars, p.crystal, p.war, p.crystalSt, p.pagamento])]} /></span>}>
          {pessoas.length ? (
            <div className="gp-tablewrap alto">
              <table className="gp-t gw-t">
                <thead><tr><th className="c">#</th><th>Jogador</th><th className="c">War</th><th className="c">Crystal</th><th className="r">Pontos</th><th className="c">Pagamento</th></tr></thead>
                <tbody>
                  {pessoas.map((p) => {
                    const pos = posicao(p);
                    return (
                      <tr key={`${p.nome}-${p.servidor}`}>
                        <td className="c"><span className={`gw-pos p${pos <= 3 ? pos : 0}`}>{pos}</span></td>
                        <td><Nome nome={p.nome} sub={p.servidor} id={p.id} /></td>
                        <td className="c"><Status s={p.war} n={p.wars} /></td>
                        <td className="c"><Status s={p.crystalSt} n={p.crystal} /></td>
                        <td className="r">
                          <div className="gw-pts">
                            <span className="num">{fmt(p.pontos)}</span>
                            <div className="gp-bar fina"><i style={{ width: `${(p.pontos / maxPontos) * 100}%` }} /></div>
                          </div>
                        </td>
                        <td className="c">
                          <span className={`gw-pag ${pago(p) ? "ok" : ""}`}>{pago(p) ? <Check size={12} /> : <Minus size={12} />}{p.pagamento}</span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : <Vazio texto="Ninguém neste filtro." />}
        </Card>

        <Card icone={<CalendarDays size={15} />} titulo="Prints da semana" meta={`${prints.length} prints`}>
          {porDia.length ? (
            <div className="gp-tablewrap alto">
              {porDia.map((g) => (
                <div key={g.dia} className="gw-dia">
                  <div className="gw-dia-h">
                    <b>{semanaDe(g.dia) || "Dia"}</b> {g.dia}
                    <span>{g.itens.reduce((s, p) => s + p.wars, 0)} war · {g.itens.reduce((s, p) => s + p.crystal, 0)} crystal</span>
                  </div>
                  <ul className="gw-linha">
                    {g.itens.map((p, i) => (
                      <li key={`${p.id}-${p.hora}-${i}`}>
                        <span className="gw-hora num">{p.hora || "—"}</span>
                        <Nome nome={p.nome} id={p.id} />
                        <span className="gw-tags">
                          {p.wars ? <span className="gw-tag war">War{p.wars > 1 ? ` ×${p.wars}` : ""}</span> : null}
                          {p.crystal ? <span className="gw-tag cry">Crystal{p.crystal > 1 ? ` ×${p.crystal}` : ""}</span> : null}
                        </span>
                        {p.link ? (
                          <a className="gw-abrir" href={p.link} target="_blank" rel="noopener noreferrer" title="Abrir print"><ExternalLink size={13} /></a>
                        ) : <span className="gw-abrir off" />}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          ) : <Vazio texto="Nenhuma print neste filtro." />}
        </Card>
      </section>

      <Card icone={<ListOrdered size={15} />} titulo="Cotas para pagar" meta={`${cotas.length} marcadas`}>
        {cotas.length ? (
          <div className="gp-av-grid">
            {cotas.map((c) => (
              <div key={`${c.nome}-${c.servidor}`} className="pessoa">
                <Nome nome={c.servidor || c.nome} sub={c.quando ? `${c.nome} · ${c.quando}` : c.nome} id={c.id} />
                <span className="num" style={{ marginLeft: "auto", color: "var(--gp-gold2)", fontWeight: 700 }}>{fmt(c.pontos)}</span>
              </div>
            ))}
          </div>
        ) : <Vazio texto="Nenhuma cota marcada nesta semana." />}
      </Card>
    </>
  );
}

/* ---------- peças do War ---------- */
function Meta({ d }: { d: Dados }) {
  // a meta é do clã inteiro: não muda com os filtros
  const war = d.pessoas.filter((p) => p.war !== "falta").length;
  const cry = d.pessoas.filter((p) => p.crystalSt !== "falta").length;
  const ambos = d.pessoas.filter((p) => p.war !== "falta" && p.crystalSt !== "falta").length;
  const linhas = [
    { rotulo: "War e crystal", n: ambos, cor: "linear-gradient(90deg,#ef7f7a,#7ca6ff)" },
    { rotulo: "War", n: war, cor: COR_WAR },
    { rotulo: "Crystal", n: cry, cor: COR_CRY },
  ];
  const falta = Math.max(0, META_PRESENCA - ambos);
  return (
    <div className="gp-card gw-meta">
      <div className="gw-meta-h">
        <span className="ic"><Target size={15} /></span>
        <div>
          <h2>Meta de presença</h2>
          <small>{META_PRESENCA} membros na war e no crystal por semana</small>
        </div>
        <span className={`gw-meta-chip ${falta ? "" : "ok"}`}>
          {falta ? <>Faltam <b>{falta}</b> para a meta</> : <><Check size={13} /> Meta batida</>}
        </span>
      </div>
      <div className="gw-meta-linhas">
        {linhas.map((l) => (
          <div key={l.rotulo} className="gw-meta-l">
            <div className="tx"><strong>{l.rotulo}</strong><span className="num"><b>{l.n}</b> / {META_PRESENCA} · {pct(l.n, META_PRESENCA)}%</span></div>
            <div className="gw-meta-barra">
              <i style={{ width: `${Math.min(100, pct(l.n, META_PRESENCA))}%`, background: l.cor }} />
            </div>
          </div>
        ))}
      </div>
      <p className="gw-meta-nota">Hoje o ranking da semana tem {d.pessoas.length} pessoas{d.pessoas.length < META_PRESENCA ? `, então faltam ${META_PRESENCA - d.pessoas.length} membros entrarem no ranking para dar para bater a meta` : ""}.</p>
    </div>
  );
}

function Anel({ valor, cor, rotulo, icone }: { valor: number; cor: string; rotulo: string; icone: ReactNode }) {
  const r = 34;
  const c = 2 * Math.PI * r;
  return (
    <div className="gw-anel">
      <svg viewBox="0 0 84 84" width="96" height="96" aria-hidden="true">
        <circle cx="42" cy="42" r={r} fill="none" stroke="var(--gp-s3)" strokeWidth="8" />
        <circle cx="42" cy="42" r={r} fill="none" stroke={cor} strokeWidth="8" strokeLinecap="round"
          strokeDasharray={`${(c * Math.max(0, Math.min(100, valor))) / 100} ${c}`} transform="rotate(-90 42 42)" />
      </svg>
      <div className="gw-anel-c">
        <b className="num">{valor}%</b>
        <span style={{ color: cor }}>{icone}{rotulo}</span>
      </div>
    </div>
  );
}

function Stat({ icone, cor, rotulo, valor, sub }: { icone: ReactNode; cor: string; rotulo: string; valor: string; sub: string }) {
  return (
    <div className="gp-card gw-stat" style={{ "--k": cor } as CSSProperties}>
      <div className="top"><span className="ic">{icone}</span><span className="rot">{rotulo}</span></div>
      <div className="val num">{valor}</div>
      <div className="sub">{sub}</div>
    </div>
  );
}

function Status({ s, n, tipo }: { s: string; n: number; tipo?: string }) {
  const classe = s === "foi" ? "ok" : s === "pago" ? "pago" : "no";
  const icone = s === "foi" ? <Check size={12} /> : s === "pago" ? <Coins size={12} /> : <X size={12} />;
  const texto = s === "foi" ? (n > 1 ? `${n}×` : "foi") : s === "pago" ? "cota" : "falta";
  return <span className={`gw-st ${classe}`} title={`${tipo ?? ""} ${s}`.trim()}>{icone}{tipo ? `${tipo} · ` : ""}{texto}</span>;
}

const CSS_WAR = `
.gw-resumo{display:grid;gap:16px;grid-template-columns:1.25fr 1fr}
.gw-hero{display:flex;align-items:center;justify-content:space-between;gap:20px;padding:22px 24px;position:relative;overflow:hidden;
background:radial-gradient(120% 140% at 0% 0%,#ef7f7a1f,transparent 55%),var(--gp-s1);border-color:#3a2427}
.gw-hero::before{content:"";position:absolute;inset:0 auto 0 0;width:3px;background:linear-gradient(180deg,#ef7f7a,#7ca6ff)}
.gw-big{font-size:58px;font-weight:800;letter-spacing:-.03em;line-height:1;margin:6px 0 4px}
.gw-big small{font-size:24px;font-weight:600;color:var(--gp-mut);margin-left:2px}
.gw-hero-sub{margin:0;color:var(--gp-mut);font-size:13px}.gw-hero-sub b{color:var(--gp-txt)}
.gw-legenda{display:flex;gap:16px;margin-top:14px;font-size:12px;color:var(--gp-mut)}
.gw-legenda i{display:inline-block;width:8px;height:8px;border-radius:50%;margin-right:6px}
.gw-aneis{display:flex;gap:14px}
.gw-anel{position:relative;width:96px;height:96px}
.gw-anel circle{transition:stroke-dasharray .6s}
.gw-anel-c{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px}
.gw-anel-c b{font-size:19px;font-weight:800}
.gw-anel-c span{display:inline-flex;align-items:center;gap:3px;font-size:8.5px;font-weight:700;letter-spacing:.08em;text-transform:uppercase}
.gw-stats{display:grid;grid-template-columns:1fr 1fr;gap:12px}
.gw-stat{padding:14px 16px;position:relative;overflow:hidden}
.gw-stat::before{content:"";position:absolute;inset:0 auto 0 0;width:3px;background:var(--k)}
.gw-stat .top{display:flex;align-items:center;gap:8px}
.gw-stat .ic{display:grid;place-items:center;width:26px;height:26px;border-radius:8px;color:var(--k);background:color-mix(in oklab,var(--k) 14%,transparent)}
.gw-stat .rot{font-size:10.5px;font-weight:600;letter-spacing:.12em;text-transform:uppercase;color:var(--gp-mut)}
.gw-stat .val{margin-top:8px;font-size:28px;font-weight:750;letter-spacing:-.02em;color:var(--k);line-height:1.05}
.gw-stat .sub{margin-top:4px;font-size:11.5px;color:var(--gp-mut);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}

.gw-dupla{display:grid;gap:16px;grid-template-columns:1.4fr 1fr}
.gw-dupla.larga{grid-template-columns:1.3fr 1fr}
.gw-faltam{list-style:none;margin:0;padding:0;display:grid;gap:6px;max-height:300px;overflow:auto}
.gw-faltam li{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:7px 10px;border-radius:10px;background:var(--gp-s2);border:1px solid var(--gp-line)}
.gw-tags{display:inline-flex;gap:5px;flex-wrap:wrap;justify-content:flex-end}
.gw-tag{padding:2px 8px;border-radius:999px;font-size:10.5px;font-weight:700;white-space:nowrap}
.gw-tag.war{color:#ef7f7a;background:#ef7f7a1c}.gw-tag.cry{color:#7ca6ff;background:#7ca6ff1c}

.gw-podio{display:grid;gap:14px;grid-template-columns:repeat(3,1fr)}
.gw-lugar{display:grid;grid-template-columns:auto 1fr auto;grid-template-areas:"av tx pts" "av st st";align-items:center;gap:6px 14px;padding:16px 18px;position:relative}
.gw-lugar .av{grid-area:av;display:grid;place-items:center;border-radius:50%;overflow:hidden;flex:none;font-weight:700;color:var(--gp-gold2);background:linear-gradient(145deg,#2a2312,#1a1d28);border:2px solid var(--gp-line2)}
.gw-lugar .av img{width:100%;height:100%;object-fit:cover}
.gw-lugar.l1{background:linear-gradient(150deg,#2a210c,var(--gp-s1) 60%);border-color:#4a3a14}
.gw-lugar.l1 .av{border-color:#e5b54a;box-shadow:0 0 0 4px #e5b54a22}
.gw-lugar.l2 .av{border-color:#b9c0cf}.gw-lugar.l3 .av{border-color:#c98a52}
.gw-empate{display:flex;align-items:center;gap:8px;padding:12px 16px;border-radius:12px;background:linear-gradient(90deg,#e5b54a1c,transparent);border:1px solid #4a3a14;color:var(--gp-gold2);font-size:13px}
.gw-empate b{font-size:15px}
.gw-medalha{position:absolute;top:52px;left:56px;border:2px solid var(--gp-s1);display:grid;place-items:center;width:22px;height:22px;border-radius:50%;font-size:11px;font-weight:800;background:var(--gp-s3);color:var(--gp-mut);z-index:1}
.gw-lugar.l1 .gw-medalha{background:linear-gradient(145deg,#ffe7a6,#c8901f);color:#2b1d00}
.gw-lugar.l2 .gw-medalha{background:linear-gradient(145deg,#eef0f5,#9ea5b5);color:#1b1f2a}
.gw-lugar.l3 .gw-medalha{background:linear-gradient(145deg,#e9a46b,#9c5a26);color:#22120a}
.gw-lugar-tx{grid-area:tx;min-width:0;display:flex;flex-direction:column}
.gw-lugar-tx strong{font-size:14px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.gw-lugar-tx small{color:var(--gp-mut);font-size:11.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.gw-lugar-pts{grid-area:pts;font-size:22px;font-weight:800;color:var(--gp-gold2);text-align:right}
.gw-lugar-pts small{font-size:11px;font-weight:600;color:var(--gp-mut);margin-left:3px}
.gw-lugar-st{grid-area:st;display:flex;gap:6px;flex-wrap:wrap}

.gw-st{display:inline-flex;align-items:center;gap:4px;padding:3px 9px;border-radius:999px;font-size:11px;font-weight:700;white-space:nowrap}
.gw-st.ok{color:var(--gp-ok);background:#4fc9951a}.gw-st.no{color:var(--gp-no);background:#ec7a7414}.gw-st.pago{color:var(--gp-blue);background:#7ca6ff1a}
.gw-pos{display:inline-grid;place-items:center;width:24px;height:24px;border-radius:50%;font-size:11px;font-weight:800;background:var(--gp-s3);color:var(--gp-mut)}
.gw-pos.p1{background:linear-gradient(145deg,#ffe7a6,#c8901f);color:#2b1d00}
.gw-pos.p2{background:linear-gradient(145deg,#eef0f5,#9ea5b5);color:#1b1f2a}
.gw-pos.p3{background:linear-gradient(145deg,#e9a46b,#9c5a26);color:#22120a}
.gw-pts{display:flex;flex-direction:column;align-items:flex-end;gap:4px}
.gw-pts .num{font-weight:750;color:var(--gp-gold2)}
.gw-pts .gp-bar{width:80px;margin:0}
.gw-pag{display:inline-flex;align-items:center;gap:4px;font-size:11.5px;color:var(--gp-mut)}
.gw-pag.ok{color:var(--gp-ok);font-weight:600}

.gw-dia+.gw-dia{margin-top:14px}
.gw-dia-h{display:flex;align-items:baseline;gap:6px;padding:0 2px 8px;font-size:12px;color:var(--gp-mut);border-bottom:1px solid var(--gp-line)}
.gw-dia-h b{color:var(--gp-txt);font-size:13px}
.gw-dia-h span{margin-left:auto;font-size:11px}
.gw-linha{list-style:none;margin:0;padding:6px 0 0 14px;position:relative}
.gw-linha::before{content:"";position:absolute;left:4px;top:10px;bottom:10px;width:2px;background:var(--gp-line)}
.gw-linha li{display:grid;grid-template-columns:42px 1fr auto 24px;align-items:center;gap:10px;padding:6px 0;position:relative}
.gw-linha li::before{content:"";position:absolute;left:-14px;top:50%;width:8px;height:8px;margin-top:-4px;border-radius:50%;background:var(--gp-acc);box-shadow:0 0 0 3px var(--gp-s1)}
.gw-hora{font-size:11.5px;color:var(--gp-mut)}
.gw-abrir{display:grid;place-items:center;width:24px;height:24px;border-radius:7px;color:var(--gp-mut);background:var(--gp-s2);border:1px solid var(--gp-line)}
.gw-abrir:hover{color:var(--gp-gold2);border-color:var(--gp-gold)}
.gw-abrir.off{visibility:hidden}

.gw-meta{padding:16px 20px}
.gw-meta-h{display:flex;align-items:center;gap:12px;flex-wrap:wrap}
.gw-meta-h .ic{display:grid;place-items:center;width:30px;height:30px;border-radius:9px;background:#4fc9951a;color:var(--gp-ok)}
.gw-meta-h h2{margin:0;font-size:14px;font-weight:650}
.gw-meta-h small{color:var(--gp-mut);font-size:11.5px}
.gw-meta-chip{margin-left:auto;display:inline-flex;align-items:center;gap:5px;padding:5px 12px;border-radius:999px;font-size:12px;color:var(--gp-warn);background:#eea64a1a;border:1px solid #eea64a40}
.gw-meta-chip b{font-size:14px}
.gw-meta-chip.ok{color:var(--gp-ok);background:#4fc9951a;border-color:#4fc99540}
.gw-meta-linhas{display:grid;grid-template-columns:repeat(3,1fr);gap:18px;margin-top:16px}
.gw-meta-l .tx{display:flex;justify-content:space-between;gap:10px;font-size:12.5px;margin-bottom:7px}
.gw-meta-l .tx span{color:var(--gp-mut)}.gw-meta-l .tx b{color:var(--gp-txt);font-size:14px}
.gw-meta-barra{position:relative;height:10px;border-radius:99px;background:var(--gp-s3);overflow:hidden}
.gw-meta-barra i{display:block;height:100%;border-radius:99px;transition:width .6s}
.gw-meta-nota{margin:12px 0 0;font-size:11.5px;color:var(--gp-mut)}
@container (max-width:860px){.gw-meta-linhas{grid-template-columns:1fr}}
@container (max-width:1100px){.gw-resumo,.gw-dupla,.gw-dupla.larga{grid-template-columns:1fr}}
@container (max-width:760px){.gw-podio{grid-template-columns:1fr}.gw-hero{flex-direction:column;align-items:flex-start}}
@container (max-width:520px){.gw-stats{grid-template-columns:1fr}.gw-big{font-size:46px}}
`;
