import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState, type ReactNode } from "react";
import { BarChart3, Crown, Flag, Shield, Sparkles, Swords, UserMinus, Users, Zap } from "lucide-react";
import {
  BarrasH, BotaoCsv, Busca, Card, Escolha, FotosProvider, InfoFiltro, Kpi, Limpar, Nome, Pagina, Pill, Seg, Vazio,
  contem, fmt, pct, useStaff, usePainel,
} from "@/components/painel/base";

export const Route = createFileRoute("/_app/formularios")({
  head: () => ({ meta: [{ title: "Formulários — Utopia" }] }),
  component: FormulariosPage,
});

type Conta = { tipo: "Main" | "Alt"; discord: string; id: string; conta: string; cla: string; poder: number; level: number; classe: string; extra: string; ativo: boolean };
type Dados = { atualizado: string; colunas: string[]; contas: Conta[]; fotos?: Record<string, string> };

function FormulariosPage() {
  const { staff } = useStaff();
  const { dados, recebidoEm, carregado } = usePainel<Dados>("cadastro", staff);
  const [busca, setBusca] = useState("");
  const [cla, setCla] = useState("Todos");
  const [classe, setClasse] = useState("Todas");
  const [tipo, setTipo] = useState("Todos");
  const [status, setStatus] = useState("Ativos");
  const ativo = !!busca.trim() || cla !== "Todos" || classe !== "Todas" || tipo !== "Todos" || status !== "Ativos";
  const clas = useMemo(() => ["Todos", ...[...new Set<string>((dados?.contas ?? []).map((c) => c.cla).filter(Boolean))].sort((a, b) => a.localeCompare(b, "pt"))], [dados]);
  const classes = useMemo(() => ["Todas", ...[...new Set<string>((dados?.contas ?? []).map((c) => c.classe).filter(Boolean))].sort((a, b) => a.localeCompare(b, "pt"))], [dados]);

  return (
    <Pagina
      cfgId="cadastro" temaPadrao="pergaminho"
      titulo="Utopia" destaque="Formulários" eyebrow="Clã 014QHGF022 · MIR4" acento="#7ca6ff"
      sub="Cadastro de contas do clã · mains, alts, poder e classe"
      recebidoEm={recebidoEm} carregado={carregado} temDados={!!dados}
      meta={[{ rotulo: "Contas no formulário", valor: dados ? String(dados.contas.length) : "" }]}
      filtros={
        <>
          <Busca valor={busca} onChange={setBusca} placeholder="Buscar conta ou Discord" />
          <Escolha rotulo="Clã" opcoes={clas} valor={cla} onChange={setCla} />
          <Escolha rotulo="Classe" opcoes={classes} valor={classe} onChange={setClasse} />
          <Seg rotulo="Tipo" opcoes={["Todos", "Main", "Alt"]} valor={tipo} onChange={setTipo} />
          <Seg rotulo="Status" opcoes={["Ativos", "Desativados", "Todos"]} valor={status} onChange={setStatus} />
          <Limpar visivel={ativo} onClick={() => { setBusca(""); setCla("Todos"); setClasse("Todas"); setTipo("Todos"); setStatus("Ativos"); }} />
        </>
      }
    >
      {dados ? (
        <FotosProvider value={dados.fotos ?? {}}>
          <Corpo d={dados} f={{ busca, cla, classe, tipo, status }} ativo={ativo} />
        </FotosProvider>
      ) : null}
    </Pagina>
  );
}

function Corpo({ d, f, ativo }: { d: Dados; f: { busca: string; cla: string; classe: string; tipo: string; status: string }; ativo: boolean }) {
  const base = d.contas.filter((c) =>
    (contem(c.conta, f.busca) || contem(c.discord, f.busca)) &&
    (f.cla === "Todos" || c.cla === f.cla) &&
    (f.classe === "Todas" || c.classe === f.classe) &&
    (f.tipo === "Todos" || c.tipo === f.tipo));
  const lista = base.filter((c) => f.status === "Todos" || (f.status === "Ativos" ? c.ativo : !c.ativo));
  const vivos = lista.filter((c) => c.ativo);
  const mains = lista.filter((c) => c.tipo === "Main");
  const alts = lista.filter((c) => c.tipo === "Alt");
  const mainsVivas = mains.filter((c) => c.ativo);
  const poderMains = mainsVivas.reduce((s, c) => s + c.poder, 0);
  const media = (xs: Conta[], k: "poder" | "level") => (xs.length ? xs.reduce((s, c) => s + c[k], 0) / xs.length : 0);
  const desativados = base.filter((c) => !c.ativo);
  const fontePor = f.status === "Desativados" ? lista : vivos;

  const porCla = Object.entries(
    fontePor.reduce<Record<string, Conta[]>>((m, c) => { (m[c.cla || "Sem clã"] ||= []).push(c); return m; }, {}),
  ).sort((a, b) => b[1].length - a[1].length);
  const porClasse = Object.entries(
    fontePor.reduce<Record<string, number>>((m, c) => { m[c.classe || "Sem classe"] = (m[c.classe || "Sem classe"] || 0) + 1; return m; }, {}),
  ).sort((a, b) => b[1] - a[1]);
  const top = [...fontePor].sort((a, b) => b.poder - a.poder).slice(0, 10);
  const maxPoder = Math.max(1, ...top.map((c) => c.poder));

  const tabela = (xs: Conta[], titulo: string, icone: ReactNode, nome: string) => (
    <Card icone={icone} titulo={titulo}
      meta={<span className="gp-chips"><Pill tom="ok">{xs.filter((c) => c.ativo).length} ativos</Pill>{xs.some((c) => !c.ativo) ? <Pill tom="no">{xs.filter((c) => !c.ativo).length} fora</Pill> : null}<BotaoCsv nome={nome} linhas={[["Conta", "Discord", "Clã", "Poder", "Level", "Classe", "Ativo"], ...xs.map((c) => [c.conta, c.discord, c.cla, c.poder, c.level, c.classe, c.ativo ? "Sim" : "Não"])]} /></span>}>
      {xs.length ? (
        <div className="gp-tablewrap alto">
          <table className="gp-t">
            <thead><tr><th>Conta</th><th>Clã</th><th className="r">Poder</th><th className="r">Level</th><th>Classe</th><th className="c">Ativo</th></tr></thead>
            <tbody>
              {[...xs].sort((a, b) => Number(b.ativo) - Number(a.ativo) || b.poder - a.poder).map((c, i) => (
                <tr key={`${c.conta}-${i}`} style={{ opacity: c.ativo ? 1 : 0.55 }}>
                  <td><Nome nome={c.conta} sub={c.discord} id={c.id} /></td>
                  <td className="dim">{c.cla || "—"}</td>
                  <td className="r num" style={{ color: "var(--gp-gold2)", fontWeight: 700 }}>{fmt(c.poder)}</td>
                  <td className="r num dim">{c.level || "—"}</td>
                  <td>{c.classe || "—"}</td>
                  <td className="c"><Pill tom={c.ativo ? "ok" : "no"}>{c.ativo ? "Sim" : "Não"}</Pill></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <Vazio texto={`Nenhuma ${titulo.toLowerCase().replace(/s$/, "")} neste filtro.`} />}
    </Card>
  );

  return (
    <>
      {ativo ? <InfoFiltro mostrando={lista.length} total={d.contas.length} rotulo="contas" /> : null}
      <section className="gp-kpis">
        <Kpi destaque icone={<Users size={16} />} cor="var(--gp-acc)" rotulo="Contas ativas" valor={fmt(vivos.length)}
          chip={vivos.length ? `${pct(vivos.filter((c) => c.tipo === "Main").length, vivos.length)}% mains` : undefined}
          rodape={`${new Set(vivos.map((c) => c.cla).filter(Boolean)).size} clãs · ${new Set(vivos.map((c) => c.classe).filter(Boolean)).size} classes`} />
        <Kpi icone={<Swords size={16} />} cor="var(--gp-gold)" rotulo="Mains" valor={mainsVivas.length} rodape={`poder médio ${fmt(media(mainsVivas, "poder"))}`} />
        <Kpi icone={<Sparkles size={16} />} cor="var(--gp-roxo)" rotulo="Alts" valor={alts.filter((c) => c.ativo).length}
          rodape={mainsVivas.length ? `${(alts.filter((c) => c.ativo).length / mainsVivas.length).toFixed(1).replace(".", ",")} alts por main` : "sem main"} />
        <Kpi icone={<Zap size={16} />} cor="var(--gp-ok)" rotulo="Poder das mains" valor={fmt(poderMains)} rodape={`level médio ${fmt(media(mainsVivas, "level"))}`} />
        <Kpi icone={<UserMinus size={16} />} cor="var(--gp-no)" rotulo="Desativados" valor={desativados.length} rodape="ficha fica na planilha, sai do clã ativo" />
      </section>

      <section className="gp-row-3">
        <Card icone={<Flag size={15} />} titulo="Por clã" meta={`${porCla.length} clãs`}>
          {porCla.length ? (
            <div className="gp-tablewrap">
              <table className="gp-t">
                <thead><tr><th>Clã</th><th className="r">Contas</th><th className="r">Mains</th><th className="r">Alts</th><th className="r">Média</th><th className="r">Poder</th></tr></thead>
                <tbody>
                  {porCla.map(([nome, xs]) => (
                    <tr key={nome}>
                      <td><strong>{nome}</strong></td>
                      <td className="r num">{xs.length}</td>
                      <td className="r num">{xs.filter((c) => c.tipo === "Main").length}</td>
                      <td className="r num dim">{xs.filter((c) => c.tipo === "Alt").length}</td>
                      <td className="r num dim">{fmt(media(xs, "poder"))}</td>
                      <td className="r num" style={{ color: "var(--gp-gold2)" }}>{fmt(xs.reduce((s, c) => s + c.poder, 0))}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <Vazio texto="Sem contas neste filtro." />}
        </Card>
        <Card icone={<Shield size={15} />} titulo="Por classe">
          <BarrasH itens={porClasse.map(([rotulo, valor]) => ({ rotulo, valor, extra: `${valor} · ${pct(valor, fontePor.length)}%` }))} />
        </Card>
        <Card icone={<Crown size={15} />} titulo="Mais poder" meta="top 10">
          {top.length ? (
            <ol className="gp-rank">
              {top.map((c, i) => (
                <li key={`${c.conta}-${i}`}>
                  <span className={`pos p${i < 3 ? i + 1 : 0}`}>{i + 1}</span>
                  <div className="info">
                    <div className="linha"><Nome nome={c.conta} sub={`${c.tipo} · ${c.classe || "—"}`} id={c.id} /><span className="ouro">{fmt(c.poder)}</span></div>
                    <div className="linha sub"><div className="gp-bar fina"><i style={{ width: `${(c.poder / maxPoder) * 100}%` }} /></div><span>lv {c.level || "—"}</span></div>
                  </div>
                </li>
              ))}
            </ol>
          ) : <Vazio texto="Sem contas neste filtro." />}
        </Card>
      </section>

      <section className="gp-row-2">
        {tabela(mains, "Mains", <Swords size={15} />, "mains")}
        {tabela(alts, "Alts", <Sparkles size={15} />, "alts")}
      </section>

      {f.status !== "Desativados" && desativados.length ? (
        <Card icone={<BarChart3 size={15} />} titulo="Fora do clã" meta={`${desativados.length} desativados`}>
          <div className="gp-av-grid">
            {desativados.map((c, i) => <div key={`${c.conta}-${i}`} className="pessoa"><Nome nome={c.conta} sub={`${c.tipo} · ${c.cla || "—"}`} id={c.id} /></div>)}
          </div>
        </Card>
      ) : null}
    </>
  );
}
