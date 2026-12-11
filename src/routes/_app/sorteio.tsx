import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { BarChart3, Crown, Gift, History, PartyPopper, Ticket, Trophy, Users } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { useRoles } from "@/hooks/use-roles";
import {
  Avatar, Barras, BotaoCsv, Busca, Card, FotosProvider, InfoFiltro, Kpi, Limpar, Nome, Pagina, Pill, Seg, Vazio,
  contem, fmt, useStaff, usePainel,
} from "@/components/painel/base";

export const Route = createFileRoute("/_app/sorteio")({
  head: () => ({ meta: [{ title: "Painel Sorteio — Utopia" }] }),
  component: SorteioPage,
});

type Participante = { id: string; nome: string; wins: number; chance?: number; odds?: number; situacao: "na frente" | "espera" | "ganhou" | "participou" | "sem" };
type Pessoa = { id: string; nome: string; wins: number; historico?: number; entrou: number; chance?: number; agora: string };
type Dados = {
  atualizado: string;
  foco: null | {
    status: "ativo" | "sorteando" | "encerrado"; titulo: string; premio: string; fim: number; premios: number; autor: string; link: string;
    participantes: Participante[]; naFrente: number; espera: number; chance: number;
  };
  placar: Pessoa[];
  historico: { titulo: string; premio: string; ganhadores: { id: string; nome: string }[]; participantes: number; premios: number; fim: number; link: string; doCanal?: boolean }[];
  grafico: { rotulo: string; participantes: number }[];
  graficoMes?: { rotulo: string; sorteios: number }[];
  totais: { sorteios: number; abertos: number; pessoas: number; vitorias: number };
  fotos?: Record<string, string>;
};

const TOM: Record<string, "ok" | "no" | "warn" | "gold" | "blue" | "roxo"> = {
  "na frente": "ok", espera: "warn", ganhou: "gold", participou: "blue", fora: "roxo", sem: "no",
};
const CHANCE = [
  { n: 0, rotulo: "Sem" },
  { n: 1, rotulo: "1x" },
  { n: 2, rotulo: "2x" },
  { n: 3, rotulo: "3x" },
] as const;
const rotuloChance = (n: number) => (n <= 0 ? "Sem chance" : n === 2 ? "Dobrada" : n >= 3 ? "Tripla" : "Normal");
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
      sub="Só os sorteios que o bot fez · quem tem menos vitórias entra na frente"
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
.gs-nome-kpi{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:22px;letter-spacing:0;font-weight:750}
.gs-nota{margin:-4px 0 2px;font-size:12.5px;color:var(--gp-mut)}
.gs-chance{display:inline-flex;align-items:center;gap:3px;padding:3px;border-radius:999px;background:var(--gp-s2);border:1px solid var(--gp-line)}
.gs-chance button{border:0;background:transparent;color:var(--gp-mut);font:inherit;font-size:11px;font-weight:700;padding:4px 8px;border-radius:999px;cursor:pointer}
.gs-chance button.on{color:#1a1428;background:var(--gp-acc)}
.gs-chance button:disabled{opacity:.55;cursor:wait}
.gs-chance small{margin-left:6px;font-size:10.5px;color:var(--gp-mut);max-width:90px}
.gs-peso{font-size:12px;font-weight:750}
.gs-peso.c0{color:var(--gp-mut)}
.gs-peso.c2{color:var(--gp-gold2)}
.gs-peso.c3{color:var(--gp-acc)}
`;

function EditorChance({ pessoa }: { pessoa: Pessoa }) {
  const { user } = useAuth();
  const atual = Math.max(0, Math.min(3, pessoa.chance ?? 1));
  const [escolha, setEscolha] = useState(atual);
  const [msg, setMsg] = useState("");
  const [ocupado, setOcupado] = useState(false);
  useEffect(() => setEscolha(atual), [atual]);
  async function salvar(n: number) {
    if (n === escolha || ocupado) return;
    const anterior = escolha;
    setEscolha(n);
    setOcupado(true);
    setMsg("");
    const meta = (user?.user_metadata ?? {}) as Record<string, unknown>;
    const autor = String(meta.full_name || meta.name || meta.user_name || meta.preferred_username || user?.email || "owner").slice(0, 60);
    let { error } = await supabase
      .from("sorteio_pedidos" as never)
      .insert({ user_id: pessoa.id, nome: pessoa.nome, chance: n, autor } as never);
    if (error && /does not exist|schema cache|relation|404/i.test(error.message)) {
      const reserva = await supabase.from("cadastro_pedidos" as never).insert({
        acao: "editar",
        conta: pessoa.nome,
        dados: { tipo: "chance-sorteio", user_id: pessoa.id, chance: n },
        autor,
      } as never);
      error = reserva.error;
    }
    setOcupado(false);
    if (error) {
      setEscolha(anterior);
      setMsg(/row-level security|permission/i.test(error.message) ? "só o owner" : "não salvou");
      return;
    }
    setMsg("no próximo");
  }
  return (
    <span className="gs-chance" title="Chance no próximo sorteio, entre quem tem o mesmo número de vitórias">
      {CHANCE.map((c) => (
        <button key={c.n} type="button" className={c.n === escolha ? "on" : ""} disabled={ocupado} onClick={() => salvar(c.n)}>{c.rotulo}</button>
      ))}
      {msg ? <small>{msg}</small> : null}
    </span>
  );
}

function Corpo({ d, busca, quem, ativo }: { d: Dados; busca: string; quem: string; ativo: boolean }) {
  const { user } = useAuth();
  const { roles } = useRoles();
  const owner = !!user && (roles[user.id] ?? []).includes("owner");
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
  const ultimo = historico.find((h) => h.ganhadores.length);

  return (
    <>
      {ativo ? <InfoFiltro mostrando={placar.length} total={d.placar.length} rotulo="pessoas" /> : null}
      <section className="gp-kpis">
        <Kpi destaque icone={aoVivo ? <Gift size={16} /> : <Crown size={16} />} cor="var(--gp-acc)" rotulo={aoVivo ? "Sorteio atual" : "Último ganhador"}
          valor={aoVivo ? restante(f!.fim, agora) : ultimo ? <span className="gs-nome-kpi">{ultimo.ganhadores.map((g) => g.nome).join(", ")}</span> : "Nenhum"}
          rodape={aoVivo && f ? `${f.titulo} · ${f.premios} ${f.premios > 1 ? "prêmios" : "prêmio"}` : ultimo ? `${ultimo.titulo} · ${quando(ultimo.fim)}` : "Nenhum sorteio do bot ainda"} />
        <Kpi icone={<Users size={16} />} cor="var(--gp-blue)" rotulo={aoVivo ? "Participando" : "Pessoas"} valor={aoVivo ? f!.participantes.length : fmt(d.totais.pessoas)}
          rodape={aoVivo ? `${f!.naFrente} na frente · ${f!.espera} esperando a vez` : "já entraram em sorteio do bot"} />
        <Kpi icone={<Ticket size={16} />} cor="var(--gp-ok)" rotulo="Chance de quem está na frente"
          valor={aoVivo && f!.chance ? `${Math.round(f!.chance * 100)}%` : "—"} rodape={aoVivo ? "peso 1x entre quem ainda não ganhou" : "aparece quando um sorteio está aberto"} />
        <Kpi icone={<Trophy size={16} />} cor="var(--gp-gold)" rotulo="Vitórias" valor={fmt(d.totais.vitorias)}
          rodape="contadas só nos sorteios do bot" />
        <Kpi icone={<PartyPopper size={16} />} cor="var(--gp-roxo)" rotulo="Sorteios do bot" valor={fmt(d.totais.sorteios)}
          rodape={`${d.totais.abertos} aberto${d.totais.abertos === 1 ? "" : "s"} agora`} />
      </section>
      <p className="gs-nota">{owner ? "Você é o owner: a chance vale no próximo sorteio, entre quem tem o mesmo número de vitórias. Sem tira a pessoa da fila." : "Quem tem menos vitórias entra na frente. Com o mesmo número, a chance decide."}</p>

      <UltimosGanhadores historico={historico} />

      {aoVivo && f ? (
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
                    <Nome nome={p.nome} id={p.id} sub={`${p.wins} vitória${p.wins === 1 ? "" : "s"}${p.odds ? ` · ${Math.round(p.odds * 100)}%` : p.chance && p.chance !== 1 ? ` · ${rotuloChance(p.chance)}` : ""}`} />
                    <span style={{ marginLeft: "auto" }}><Pill tom={TOM[p.situacao]}>{p.situacao}</Pill></span>
                  </div>
                ))}
              </div>
            ) : <Vazio texto="Ninguém neste filtro." />}
          </div>
        </Card>
      ) : null}

      <section className="gp-row-3">
        <Card icone={<Trophy size={15} />} titulo="Placar"
          meta={<span className="gp-chips"><Pill tom="roxo">{placar.length} pessoas</Pill><BotaoCsv nome="placar-sorteio" linhas={[["Nome", "ID", "Vitórias", "Participou", "Chance", "Agora"], ...placar.map((p) => [p.nome, p.id, p.wins, p.entrou, rotuloChance(p.chance ?? 1), p.agora])]} /></span>}>
          {placar.length ? (
            <div className="gp-tablewrap alto">
              <table className="gp-t">
                <thead><tr><th>#</th><th>Pessoa</th><th className="r">Vitórias</th><th className="r">Participou</th><th className="c">Chance</th><th className="c">Situação</th></tr></thead>
                <tbody>
                  {placar.map((p) => (
                    <tr key={p.id}>
                      <td className="num dim">{d.placar.filter((o) => o.wins > p.wins).length + 1}</td>
                      <td><Nome nome={p.nome} id={p.id} /></td>
                      <td className="r num">
                        <span style={{ color: "var(--gp-gold2)", fontWeight: 700 }}>{p.wins}</span>
                        <div className="gp-bar fina" style={{ width: 60, marginLeft: "auto" }}><i style={{ width: `${(p.wins / maxWins) * 100}%`, background: "var(--gp-roxo)" }} /></div>
                      </td>
                      <td className="r num">{p.entrou}</td>
                      <td className="c">{owner ? <EditorChance pessoa={p} /> : <span className={`gs-peso c${Math.max(0, Math.min(3, p.chance ?? 1))}`}>{rotuloChance(p.chance ?? 1)}</span>}</td>
                      <td className="c"><Pill tom={TOM[p.agora] ?? "roxo"}>{p.agora}</Pill></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <Vazio texto="Ninguém neste filtro." />}
        </Card>

        <Card icone={<History size={15} />} titulo="Sorteios do bot" meta={`${historico.length} sorteios`}>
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
          <Card icone={<BarChart3 size={15} />} titulo="Sorteios do bot por mês">
            <Barras rotulos={(d.graficoMes ?? []).map((g) => g.rotulo)} series={[{ nome: "Sorteios", cor: "var(--gp-roxo)", valores: (d.graficoMes ?? []).map((g) => g.sorteios) }]} />
          </Card>
        )}
      </section>
    </>
  );
}
