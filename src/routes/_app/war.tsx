import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { BarChart3, ClipboardList, Coins, Gem, Image as ImageIcon, Swords, Trophy, UserX, Users } from "lucide-react";
import {
  Barras, BotaoCsv, Busca, Card, FotosProvider, InfoFiltro, Kpi, Limpar, Nome, Pagina, Pill, Seg, Vazio,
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

const COR_WAR = "#ec7a74";
const COR_CRY = "#7ca6ff";
const tomStatus = (s: string) => (s === "foi" ? "ok" : s === "pago" ? "blue" : "no");

function WarPage() {
  const { staff } = useStaff();
  const { dados, recebidoEm, carregado } = usePainel<Dados>("war", staff);
  const [busca, setBusca] = useState("");
  const [ver, setVer] = useState("Todos");
  const [pag, setPag] = useState("Todos");
  const ativo = !!busca.trim() || ver !== "Todos" || pag !== "Todos";

  return (
    <Pagina
      titulo="Utopia" destaque="Painel War" eyebrow="Clã 014QHGF022 · MIR4" acento="#ec7a74"
      sub={dados?.semana ? `Presença em war e crystal · semana ${dados.semana}` : "Presença em war e crystal"}
      recebidoEm={recebidoEm} carregado={carregado} temDados={!!dados}
      meta={[{ rotulo: "Semana", valor: dados?.semana ?? "" }]}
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
    (pag === "Todos" || (pag === "Pago" ? /^pago/i.test(p.pagamento) : !/^pago/i.test(p.pagamento)));
  const pessoas = d.pessoas.filter(passa);
  const nomes = new Set(pessoas.flatMap((p) => [p.nome.toLowerCase(), p.servidor.toLowerCase()]));
  const ids = new Set(pessoas.map((p) => p.id).filter(Boolean));
  const doFiltro = (nome: string, id: string) => !ativo || (id && ids.has(id)) || nomes.has(nome.toLowerCase()) || (!!busca.trim() && contem(nome, busca) && ver === "Todos" && pag === "Todos");
  const prints = d.prints.filter((p) =>
    doFiltro(p.nome, p.id) && (ver !== "War" || p.wars > 0) && (ver !== "Crystal" || p.crystal > 0));

  const total = pessoas.length;
  const foiWar = pessoas.filter((p) => p.war !== "falta").length;
  const foiCry = pessoas.filter((p) => p.crystalSt !== "falta").length;
  const faltam = pessoas.filter((p) => p.war === "falta" || p.crystalSt === "falta");
  const wars = ativo ? prints.reduce((s, p) => s + p.wars, 0) : d.totais.wars;
  const crys = ativo ? prints.reduce((s, p) => s + p.crystal, 0) : d.totais.crystal;
  const pontos = pessoas.reduce((s, p) => s + p.pontos, 0);
  const cotas = d.cotas.filter((c) => doFiltro(c.nome, c.id) || doFiltro(c.servidor, c.id));
  const maxPontos = Math.max(1, ...d.pessoas.map((p) => p.pontos));

  return (
    <>
      {ativo ? <InfoFiltro mostrando={total} total={d.pessoas.length} rotulo="jogadores" /> : null}
      <section className="gp-kpis">
        <Kpi destaque icone={<ImageIcon size={16} />} cor="var(--gp-acc)" rotulo="Prints" valor={fmt(prints.length)}
          rodape={`${fmt(pontos)} pontos no ranking · ${total} pessoas`} />
        <Kpi icone={<Swords size={16} />} cor={COR_WAR} rotulo="Wars" valor={fmt(wars)} chip={`${pct(foiWar, total)}%`} barra={pct(foiWar, total)}
          rodape={`${foiWar} de ${total} foram · ${total - foiWar} faltam`} />
        <Kpi icone={<Gem size={16} />} cor={COR_CRY} rotulo="Crystal" valor={fmt(crys)} chip={`${pct(foiCry, total)}%`} barra={pct(foiCry, total)}
          rodape={`${foiCry} de ${total} foram · ${total - foiCry} faltam`} />
        <Kpi icone={<UserX size={16} />} cor="var(--gp-warn)" rotulo="Faltando" valor={faltam.length}
          rodape={`${pessoas.filter((p) => p.war === "falta").length} sem war · ${pessoas.filter((p) => p.crystalSt === "falta").length} sem crystal`} />
        <Kpi icone={<Coins size={16} />} cor="var(--gp-gold)" rotulo="Cotas marcadas" valor={cotas.length}
          rodape={`${pessoas.filter((p) => /^pago/i.test(p.pagamento)).length} com pagamento feito`} />
      </section>

      <section className="gp-row-3">
        <Card icone={<BarChart3 size={15} />} titulo="Presença por dia" meta={`${d.dias.length} dias com print`}>
          <Barras rotulos={d.dias.map((x) => x.semana)} sub={d.dias.map((x) => x.dia)}
            series={[{ nome: "War", cor: COR_WAR, valores: d.dias.map((x) => x.war) }, { nome: "Crystal", cor: COR_CRY, valores: d.dias.map((x) => x.crystal) }]} />
        </Card>
        <Card icone={<UserX size={15} />} titulo="Quem falta" meta={`${faltam.length} pessoas`}>
          {faltam.length ? (
            <div className="gp-tablewrap">
              <table className="gp-t">
                <thead><tr><th>Jogador</th><th className="c">War</th><th className="c">Crystal</th></tr></thead>
                <tbody>
                  {faltam.map((p) => (
                    <tr key={`${p.nome}-${p.servidor}`}>
                      <td><Nome nome={p.nome} sub={p.servidor} id={p.id} /></td>
                      <td className="c"><Pill tom={tomStatus(p.war)}>{p.war}</Pill></td>
                      <td className="c"><Pill tom={tomStatus(p.crystalSt)}>{p.crystalSt}</Pill></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <Vazio texto="Ninguém faltando. 🎉" />}
        </Card>
        <Card icone={<Coins size={15} />} titulo="Cotas para pagar" meta={`${cotas.length} marcadas`}>
          {cotas.length ? (
            <ul className="gp-movs">
              {cotas.map((c) => (
                <li key={`${c.nome}-${c.servidor}`}>
                  <Nome nome={c.servidor || c.nome} sub={c.quando ? `${c.nome} · ${c.quando}` : c.nome} id={c.id} />
                  <span className="num">{fmt(c.pontos)}</span>
                  <span className="num dim">pts</span>
                </li>
              ))}
            </ul>
          ) : <Vazio texto="Nenhuma cota marcada." />}
        </Card>
      </section>

      <section className="gp-row-2">
        <Card icone={<Trophy size={15} />} titulo="Ranking desta semana"
          meta={<span className="gp-chips"><Pill tom="gold">{total} jogadores</Pill><BotaoCsv nome="ranking-war" linhas={[["Nome", "Servidor", "Pontos", "Wars", "Crystal", "War", "Crystal", "Pagamento"], ...pessoas.map((p) => [p.nome, p.servidor, p.pontos, p.wars, p.crystal, p.war, p.crystalSt, p.pagamento])]} /></span>}>
          {pessoas.length ? (
            <div className="gp-tablewrap alto">
              <table className="gp-t">
                <thead><tr><th>#</th><th>Jogador</th><th className="r">Pontos</th><th className="c">War</th><th className="c">Crystal</th><th className="c">Pagamento</th></tr></thead>
                <tbody>
                  {pessoas.map((p) => {
                    const pos = d.pessoas.filter((o) => o.pontos > p.pontos).length + 1;
                    return (
                      <tr key={`${p.nome}-${p.servidor}`}>
                        <td className="num dim">{pos}</td>
                        <td><Nome nome={p.nome} sub={p.servidor} id={p.id} /></td>
                        <td className="r num">
                          <span style={{ color: "var(--gp-gold2)", fontWeight: 700 }}>{fmt(p.pontos)}</span>
                          <div className="gp-bar fina" style={{ width: 70, marginLeft: "auto" }}><i style={{ width: `${(p.pontos / maxPontos) * 100}%` }} /></div>
                        </td>
                        <td className="c"><Pill tom={tomStatus(p.war)}>{p.wars ? `${p.wars}× ` : ""}{p.war}</Pill></td>
                        <td className="c"><Pill tom={tomStatus(p.crystalSt)}>{p.crystal ? `${p.crystal}× ` : ""}{p.crystalSt}</Pill></td>
                        <td className="c"><Pill tom={/^pago/i.test(p.pagamento) ? "ok" : "warn"}>{p.pagamento}</Pill></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : <Vazio texto="Ninguém neste filtro." />}
        </Card>

        <Card icone={<ClipboardList size={15} />} titulo="Prints desta semana" meta={`${prints.length} prints`}>
          {prints.length ? (
            <div className="gp-tablewrap alto">
              <table className="gp-t">
                <thead><tr><th>Jogador</th><th className="c">Tipo</th><th className="c">Quando</th><th /></tr></thead>
                <tbody>
                  {prints.map((p, i) => (
                    <tr key={`${p.id}-${p.data}-${p.hora}-${i}`}>
                      <td><Nome nome={p.nome} id={p.id} /></td>
                      <td className="c">
                        {p.wars ? <Pill tom="no">War{p.wars > 1 ? ` ×${p.wars}` : ""}</Pill> : null}{" "}
                        {p.crystal ? <Pill tom="blue">Crystal{p.crystal > 1 ? ` ×${p.crystal}` : ""}</Pill> : null}
                        {!p.wars && !p.crystal ? <Pill tom="gold">Print</Pill> : null}
                      </td>
                      <td className="c num dim">{p.data} {p.hora}</td>
                      <td className="c">{p.link ? <a className="gp-link" href={p.link} target="_blank" rel="noopener noreferrer">Abrir</a> : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <Vazio texto="Nenhuma print neste filtro." />}
        </Card>
      </section>

      <Card icone={<Users size={15} />} titulo="Presença do ranking">
        <ul className="gp-cargos">
          <li>
            <div className="linha"><strong>War</strong><span className="num">{foiWar}/{total} · <b style={{ color: COR_WAR }}>{pct(foiWar, total)}%</b></span></div>
            <div className="gp-bar fina"><i style={{ width: `${pct(foiWar, total)}%`, background: COR_WAR }} /></div>
          </li>
          <li>
            <div className="linha"><strong>Crystal</strong><span className="num">{foiCry}/{total} · <b style={{ color: COR_CRY }}>{pct(foiCry, total)}%</b></span></div>
            <div className="gp-bar fina"><i style={{ width: `${pct(foiCry, total)}%`, background: COR_CRY }} /></div>
          </li>
        </ul>
      </Card>
    </>
  );
}
