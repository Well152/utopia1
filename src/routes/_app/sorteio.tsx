import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { BarChart3, Crown, Gift, History, PartyPopper, Ticket, Trophy, Users } from "lucide-react";
import {
  Avatar, Barras, BotaoCsv, Busca, Card, FotosProvider, InfoFiltro, Kpi, Limpar, Nome, Pagina, Pill, Seg, Vazio,
  contem, fmt, useStaff, usePainel,
} from "@/components/painel/base";

export const Route = createFileRoute("/_app/sorteio")({
  head: () => ({ meta: [{ title: "Painel Sorteio — Utopia" }] }),
  component: SorteioPage,
});

type Participante = { id: string; nome: string; wins: number; situacao: "na frente" | "espera" | "ganhou" | "participou" };
type Dados = {
  atualizado: string;
  foco: null | {
    status: "ativo" | "sorteando" | "encerrado"; titulo: string; premio: string; fim: number; premios: number; autor: string; link: string;
    participantes: Participante[]; naFrente: number; espera: number; chance: number;
  };
  placar: { id: string; nome: string; wins: number; historico?: number; entrou: number; agora: string }[];
  historico: { titulo: string; premio: string; ganhadores: { id: string; nome: string }[]; participantes: number; premios: number; fim: number; link: string; doCanal?: boolean }[];
  grafico: { rotulo: string; participantes: number }[];
  graficoMes?: { rotulo: string; sorteios: number }[];
  totais: { sorteios: number; abertos: number; pessoas: number; vitorias: number };
  fotos?: Record<string, string>;
};

const TOM: Record<string, "ok" | "no" | "warn" | "gold" | "blue" | "roxo"> = {
  "na frente": "ok", espera: "warn", ganhou: "gold", participou: "blue", fora: "roxo",
};
const quando = (ms: number) =>
  ms ? new Date(ms).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).replace(",", " às") : "—";

function useRelogio() {
  const [agora, setAgora] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setAgora(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  return agora;
}

function restante(fim: number, agora: number) {
  const ms = fim - agora;
  if (ms <= 0) return "sorteando…";
  const s = Math.floor(ms / 1000);
  const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60), seg = s % 60;
  if (d) return `${d}d ${h}h ${m}min`;
  if (h) return `${h}h ${String(m).padStart(2, "0")}min`;
  return `${m}min ${String(seg).padStart(2, "0")}s`;
}

function SorteioPage() {
  const { staff } = useStaff();
  const { dados, recebidoEm, carregado } = usePainel<Dados>("sorteio", staff);
  const [busca, setBusca] = useState("");
  const [quem, setQuem] = useState("Todos");
  const ativo = !!busca.trim() || quem !== "Todos";

  return (
    <Pagina
      cfgId="sorteio" temaPadrao="sorteio"
      titulo="Utopia" destaque="Painel Sorteio" eyebrow="Clã 014QHGF022 · MIR4" acento="#a48bf6"
      sub="Sorteios do Discord · quem já ganhou espera a vez de quem ainda não ganhou"
      recebidoEm={recebidoEm} carregado={carregado} temDados={!!dados}
      meta={[{ rotulo: "Sorteios feitos", valor: dados ? String(dados.totais.sorteios) : "" }]}
      filtros={
        <>
          <Busca valor={busca} onChange={setBusca} placeholder="Buscar participante" />
          <Seg rotulo="Mostrar" opcoes={["Todos", "Já ganharam", "Nunca ganharam", "No sorteio atual"]} valor={quem} onChange={setQuem} />
          <Limpar visivel={ativo} onClick={() => { setBusca(""); setQuem("Todos"); }} />
        </>
      }
    >
      {dados ? (
        <FotosProvider value={dados.fotos ?? {}}>
          <style>{CSS_SORTEIO}</style>
          <Corpo d={dados} busca={busca} quem={quem} ativo={ativo} />
        </FotosProvider>
      ) : null}
    </Pagina>
  );
}

function UltimosGanhadores({ historico }: { historico: Dados["historico"] }) {
  const ultimos = historico.filter((h) => h.ganhadores.length).slice(0, 6);
  if (!ultimos.length) return null;
  return (
    <Card icone={<Crown size={15} />} titulo="Últimos ganhadores" meta={`${historico.length} sorteios no histórico`}>
      <div className="gs-ganhadores">
        {ultimos.map((h, i) => (
          <div key={`${h.fim}-${i}`} className={`gs-ganhou ${i === 0 ? "novo" : ""}`}>
            <div className="gs-avs">
              {h.ganhadores.slice(0, 3).map((g) => <Avatar key={g.id} nome={g.nome} id={g.id} tamanho={i === 0 ? 58 : 46} />)}
            </div>
            <div className="gs-tx">
              {i === 0 ? <span className="gs-selo">Mais recente</span> : null}
              <strong>{h.ganhadores.map((g) => g.nome).join(", ")}</strong>
              <small className="gs-premio">{h.titulo}</small>
              <small>{quando(h.fim)}{h.link ? <> · <a className="gp-link" href={h.link} target="_blank" rel="noopener noreferrer">ver no Discord</a></> : null}</small>
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
}

const CSS_SORTEIO = `
.gs-ganhadores{display:grid;gap:10px;grid-template-columns:repeat(auto-fill,minmax(240px,1fr))}
.gs-ganhou{display:flex;align-items:center;gap:14px;padding:12px 14px;border-radius:12px;background:var(--gp-s2);border:1px solid var(--gp-line);min-width:0}
.gs-ganhou.novo{grid-column:1/-1;padding:16px 18px;background:radial-gradient(120% 160% at 0% 0%,color-mix(in oklab,var(--gp-acc) 22%,transparent),transparent 60%),var(--gp-s2);border-color:color-mix(in oklab,var(--gp-acc) 45%,transparent)}
.gs-avs{display:flex;flex:none}
.gs-avs .av{display:grid;place-items:center;border-radius:50%;overflow:hidden;font-weight:700;color:var(--gp-gold2);background:linear-gradient(145deg,#2a2312,#1a1d28);border:2px solid var(--gp-acc);box-shadow:0 0 0 3px var(--gp-s2)}
.gs-avs .av+.av{margin-left:-14px}
.gs-avs .av img{width:100%;height:100%;object-fit:cover}
.gs-tx{display:flex;flex-direction:column;gap:2px;min-width:0}
.gs-tx strong{font-size:14px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.gs-ganhou.novo .gs-tx strong{font-size:18px}
.gs-tx small{font-size:11.5px;color:var(--gp-mut)}
.gs-premio{color:var(--gp-gold2)!important;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.gs-selo{align-self:flex-start;padding:2px 8px;border-radius:999px;font-size:10px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;color:var(--gp-acc);background:color-mix(in oklab,var(--gp-acc) 16%,transparent)}
`;

function Corpo({ d, busca, quem, ativo }: { d: Dados; busca: string; quem: string; ativo: boolean }) {
  const agora = useRelogio();
  const f = d.foco;
  const noAtual = new Set((f?.participantes ?? []).map((p) => p.id));
  const placar = d.placar.filter((p) =>
    contem(p.nome, busca) &&
    (quem === "Todos" || (quem === "Já ganharam" && p.wins > 0) || (quem === "Nunca ganharam" && p.wins === 0) || (quem === "No sorteio atual" && noAtual.has(p.id))));
  const participantes = (f?.participantes ?? []).filter((p) =>
    contem(p.nome, busca) && (quem !== "Já ganharam" || p.wins > 0) && (quem !== "Nunca ganharam" || p.wins === 0));
  const historico = d.historico.filter((h) => !busca.trim() || contem(h.titulo, busca) || h.ganhadores.some((g) => contem(g.nome, busca)));
  const maxWins = Math.max(1, ...d.placar.map((p) => p.wins));
  const aoVivo = f && f.status !== "encerrado";

  return (
    <>
      {ativo ? <InfoFiltro mostrando={placar.length} total={d.placar.length} rotulo="pessoas" /> : null}
      <section className="gp-kpis">
        <Kpi destaque icone={<Gift size={16} />} cor="var(--gp-acc)" rotulo="Sorteio atual"
          valor={aoVivo ? restante(f!.fim, agora) : f ? "Encerrado" : "Nenhum"}
          rodape={f ? `${f.titulo} · ${f.premios} ${f.premios > 1 ? "prêmios" : "prêmio"}` : "Nenhum sorteio no bot ainda"} />
        <Kpi icone={<Users size={16} />} cor="var(--gp-blue)" rotulo="Participando" valor={f?.participantes.length ?? 0}
          rodape={aoVivo ? `${f!.naFrente} na frente · ${f!.espera} esperando a vez` : "no último sorteio"} />
        <Kpi icone={<Ticket size={16} />} cor="var(--gp-ok)" rotulo="Chance de quem está na frente"
          valor={aoVivo && f!.chance ? `${Math.round(f!.chance * 100)}%` : "—"} rodape="quem nunca ganhou tem prioridade" />
        <Kpi icone={<Trophy size={16} />} cor="var(--gp-gold)" rotulo="Vitórias distribuídas" valor={fmt(d.totais.vitorias)}
          rodape={`${d.totais.pessoas} pessoas já participaram`} />
        <Kpi icone={<PartyPopper size={16} />} cor="var(--gp-roxo)" rotulo="Sorteios feitos" valor={fmt(d.totais.sorteios)}
          rodape={`${d.totais.abertos} aberto${d.totais.abertos === 1 ? "" : "s"} agora`} />
      </section>

      <UltimosGanhadores historico={historico} />

      {f ? (
        <Card icone={<Gift size={15} />} titulo={aoVivo ? "Sorteio em andamento" : "Último sorteio"}
          meta={<span className="gp-chips"><Pill tom={f.status === "ativo" ? "ok" : f.status === "sorteando" ? "warn" : "blue"}>{f.status}</Pill>{f.link ? <a className="gp-link" href={f.link} target="_blank" rel="noopener noreferrer">Abrir no Discord</a> : null}</span>}>
          <div className="gp-foco">
            <div>
              <p className="gp-eyebrow">{f.autor ? `por ${f.autor}` : "Sorteio"}</p>
              <h3>{f.titulo}</h3>
              <p>{f.premio || "—"}</p>
              <p style={{ marginTop: 8 }}>Termina {quando(f.fim)}</p>
            </div>
            <div className="gp-cont">
              <div><b className="num">{aoVivo ? restante(f.fim, agora) : "—"}</b><span>Falta</span></div>
              <div><b className="num">{f.participantes.length}</b><span>Pessoas</span></div>
              <div><b className="num">{f.premios}</b><span>Prêmios</span></div>
            </div>
          </div>
          <div style={{ marginTop: 16 }}>
            {participantes.length ? (
              <div className="gp-av-grid">
                {participantes.map((p) => (
                  <div key={p.id} className="pessoa">
                    <Nome nome={p.nome} id={p.id} sub={`${p.wins} vitória${p.wins === 1 ? "" : "s"}`} />
                    <span style={{ marginLeft: "auto" }}><Pill tom={TOM[p.situacao]}>{p.situacao}</Pill></span>
                  </div>
                ))}
              </div>
            ) : <Vazio texto="Ninguém neste filtro." />}
          </div>
        </Card>
      ) : null}

      <section className="gp-row-3">
        <Card icone={<Trophy size={15} />} titulo="Placar de vitórias"
          meta={<span className="gp-chips"><Pill tom="roxo">{placar.length} pessoas</Pill><BotaoCsv nome="placar-sorteio" linhas={[["Nome", "ID", "Vitórias", "Ganhou no histórico", "Participou", "Agora"], ...placar.map((p) => [p.nome, p.id, p.wins, p.historico ?? 0, p.entrou, p.agora])]} /></span>}>
          {placar.length ? (
            <div className="gp-tablewrap alto">
              <table className="gp-t">
                <thead><tr><th>#</th><th>Pessoa</th><th className="r" title="Vitórias que o bot conta para a fila de prioridade">Vitórias</th><th className="r" title="Vezes que aparece como ganhador no canal">Histórico</th><th className="r" title="Sorteios em que a pessoa entrou">Participou</th><th className="c">Agora</th></tr></thead>
                <tbody>
                  {placar.map((p) => (
                    <tr key={p.id}>
                      <td className="num dim">{d.placar.filter((o) => o.wins > p.wins).length + 1}</td>
                      <td><Nome nome={p.nome} id={p.id} /></td>
                      <td className="r num">
                        <span style={{ color: "var(--gp-gold2)", fontWeight: 700 }}>{p.wins}</span>
                        <div className="gp-bar fina" style={{ width: 60, marginLeft: "auto" }}><i style={{ width: `${(p.wins / maxWins) * 100}%`, background: "var(--gp-roxo)" }} /></div>
                      </td>
                      <td className="r num dim">{p.historico ?? 0}</td>
                      <td className="r num">{p.entrou}</td>
                      <td className="c"><Pill tom={TOM[p.agora] ?? "roxo"}>{p.agora}</Pill></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <Vazio texto="Ninguém neste filtro." />}
        </Card>

        <Card icone={<History size={15} />} titulo="Histórico" meta={`${historico.length} sorteios`}>
          {historico.length ? (
            <ul className="gp-hist">
              {historico.map((h, i) => (
                <li key={`${h.fim}-${i}`}>
                  <span><strong>{h.titulo}</strong><br /><small>{quando(h.fim)}{h.participantes ? ` · ${h.participantes} pessoas` : ""}</small></span>
                  {h.link ? <a className="gp-link" href={h.link} target="_blank" rel="noopener noreferrer">Abrir</a> : <span />}
                  <div className="quem">
                    {h.ganhadores.length ? h.ganhadores.map((g) => <span key={g.id} className="gp-nome"><Avatar nome={g.nome} id={g.id} tamanho={22} /><small style={{ color: "var(--gp-gold2)" }}>{g.nome}</small></span>) : <small>Sem ganhador</small>}
                  </div>
                </li>
              ))}
            </ul>
          ) : <Vazio texto="Nenhum sorteio encerrado ainda." />}
        </Card>

        {d.grafico.length >= 2 || !(d.graficoMes ?? []).length ? (
          <Card icone={<BarChart3 size={15} />} titulo="Participação por sorteio">
            <Barras rotulos={d.grafico.map((g) => g.rotulo)} series={[{ nome: "Pessoas", cor: "var(--gp-roxo)", valores: d.grafico.map((g) => g.participantes) }]} />
          </Card>
        ) : (
          <Card icone={<BarChart3 size={15} />} titulo="Sorteios por mês">
            <Barras rotulos={(d.graficoMes ?? []).map((g) => g.rotulo)} series={[{ nome: "Sorteios", cor: "var(--gp-roxo)", valores: (d.graficoMes ?? []).map((g) => g.sorteios) }]} />
          </Card>
        )}
      </section>
    </>
  );
}
