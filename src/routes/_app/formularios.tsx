import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import {
  AlertTriangle, ArrowDownUp, Check, CircleSlash, Clock, Copy, Crown, Flag, History, Pencil, Power, RotateCcw, Shield, Sparkles,
  Swords, UserCheck, UserMinus, Users, X, Zap,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { useRoles } from "@/hooks/use-roles";
import {
  Avatar, BarrasH, BotaoCsv, Busca, Card, Escolha, FotosProvider, InfoFiltro, Kpi, Limpar, Nome, Pagina, Pill, Seg, Vazio,
  contem, fmt, pct, useStaff, usePainel,
} from "@/components/painel/base";

export const Route = createFileRoute("/_app/formularios")({
  head: () => ({ meta: [{ title: "Formulários — Utopia" }] }),
  component: FormulariosPage,
});

type Conta = {
  linha: number; tipo: "Main" | "Alt"; discord: string; id: string; conta: string; cla: string; poder: number; level: number;
  classe: string; atualizado: string; ativo: boolean;
};
type Dados = { atualizado: string; colunas: string[]; contas: Conta[]; clas?: string[]; fotos?: Record<string, string> };
type Pedido = {
  id: number; criado_em: string; autor: string | null; acao: "ativar" | "desativar" | "editar"; conta: string;
  dados: Record<string, unknown>; status: "pendente" | "feito" | "erro"; resposta: string | null;
};
type Ordem = "poder" | "level" | "conta" | "atualizado";
type Aviso = { tipo: "ok" | "erro"; texto: string };

const DIAS_VELHO = 30;
function diasDesde(texto: string) {
  const m = String(texto || "").match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (!m) return null;
  const d = new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]));
  return Math.max(0, Math.floor((Date.now() - d.getTime()) / 86400000));
}
const chaveDiscord = (c: Conta) => c.id || c.discord.toLowerCase();
const quando = (iso: string) =>
  new Date(iso).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).replace(",", "");
const DESCRICAO: Record<string, string> = {
  "Ficha antiga": `atualizada há mais de ${DIAS_VELHO} dias`,
  "Alt sem main": "alt ativa sem main do mesmo Discord",
  "Nome repetido": "a mesma conta aparece mais de uma vez",
  "Sem clã ou classe": "faltam dados na ficha",
  "Sem poder": "poder vazio ou zero",
};
const ACAO = { ativar: "Reativar", desativar: "Desativar", editar: "Editar" } as const;
const enviadosAgora = new Set<number>();

/* ---------- pedidos (owner/admin) ---------- */
function usePedidos(ativo: boolean) {
  const [pedidos, setPedidos] = useState<Pedido[]>([]);
  useEffect(() => {
    if (!ativo) return;
    let vivo = true;
    const ler = async () => {
      const { data } = await supabase
        .from("cadastro_pedidos" as never)
        .select("id,criado_em,autor,acao,conta,dados,status,resposta")
        .order("criado_em", { ascending: false })
        .limit(40);
      if (vivo) setPedidos(((data as Pedido[] | null) ?? []).filter((p) => (p.dados as { tipo?: string })?.tipo !== "chance-sorteio"));
    };
    ler();
    const canal = supabase
      .channel(`cad-pedidos-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "cadastro_pedidos" }, () => ler())
      .subscribe();
    return () => {
      vivo = false;
      supabase.removeChannel(canal);
    };
  }, [ativo]);
  return pedidos;
}

async function pedir(
  user: { id: string; email?: string | null; user_metadata?: Record<string, unknown> } | null,
  linhas: { acao: Pedido["acao"]; conta: Conta; dados?: Record<string, unknown> }[],
) {
  const meta = (user?.user_metadata ?? {}) as Record<string, unknown>;
  const autor = String(meta.full_name || meta.name || meta.user_name || meta.preferred_username || user?.email || "staff").slice(0, 60);
  const { data, error } = await supabase
    .from("cadastro_pedidos" as never)
    .insert(linhas.map((l) => ({ acao: l.acao, conta: l.conta.conta, linha: l.conta.linha, dados: l.dados ?? {}, autor })) as never)
    .select("id");
  if (error) throw new Error(/row-level security/i.test(error.message) ? "Só owner e admin podem alterar o cadastro." : error.message);
  for (const r of (data as { id: number }[] | null) ?? []) enviadosAgora.add(r.id);
  return linhas.length;
}

/* ---------- página ---------- */
function FormulariosPage() {
  const { staff } = useStaff();
  const { user } = useAuth();
  const { roles } = useRoles();
  const podeEditar = !!user && (roles[user.id] ?? []).some((r) => r === "owner" || r === "admin");
  const { dados, recebidoEm, carregado } = usePainel<Dados>("cadastro", staff);
  const pedidos = usePedidos(staff);
  const [busca, setBusca] = useState("");
  const [cla, setCla] = useState("Todos");
  const [classe, setClasse] = useState("Todas");
  const [tipo, setTipo] = useState("Todos");
  const [status, setStatus] = useState("Ativos");
  const [alerta, setAlerta] = useState("");
  const ativo = !!busca.trim() || cla !== "Todos" || classe !== "Todas" || tipo !== "Todos" || status !== "Ativos" || !!alerta;
  const clas = useMemo(() => ["Todos", ...[...new Set<string>((dados?.contas ?? []).map((c) => c.cla).filter(Boolean))].sort((a, b) => a.localeCompare(b, "pt"))], [dados]);
  const classes = useMemo(() => ["Todas", ...[...new Set<string>((dados?.contas ?? []).map((c) => c.classe).filter(Boolean))].sort((a, b) => a.localeCompare(b, "pt"))], [dados]);
  const limpar = () => { setBusca(""); setCla("Todos"); setClasse("Todas"); setTipo("Todos"); setStatus("Ativos"); setAlerta(""); };

  return (
    <Pagina
      cfgId="cadastro" temaPadrao="pergaminho"
      titulo="Utopia" destaque="Formulários" eyebrow="Clã 014QHGF022 · MIR4" acento="#7ca6ff"
      sub={podeEditar ? "Cadastro de contas do clã · você pode editar, ativar e desativar" : "Cadastro de contas do clã · mains, alts, poder e classe"}
      recebidoEm={recebidoEm} carregado={carregado} temDados={!!dados}
      meta={[{ rotulo: "Contas no formulário", valor: dados ? String(dados.contas.length) : "" }]}
      filtros={
        <>
          <Busca valor={busca} onChange={setBusca} placeholder="Buscar conta ou Discord" />
          <Escolha rotulo="Clã" opcoes={clas} valor={cla} onChange={setCla} />
          <Escolha rotulo="Classe" opcoes={classes} valor={classe} onChange={setClasse} />
          <Seg rotulo="Tipo" opcoes={["Todos", "Main", "Alt"]} valor={tipo} onChange={setTipo} />
          <Seg rotulo="Status" opcoes={["Ativos", "Desativados", "Todos"]} valor={status} onChange={setStatus} />
          <Limpar visivel={ativo} onClick={limpar} />
        </>
      }
    >
      {dados ? (
        <FotosProvider value={dados.fotos ?? {}}>
          <style>{CSS_FORM}</style>
          <Corpo d={dados} f={{ busca, cla, classe, tipo, status, alerta }}
            setAlerta={(a) => { setAlerta(a); if (a) setStatus("Todos"); }}
            ativo={ativo} podeEditar={podeEditar} pedidos={pedidos} />
        </FotosProvider>
      ) : null}
    </Pagina>
  );
}

type Filtros = { busca: string; cla: string; classe: string; tipo: string; status: string; alerta: string };

function Corpo({ d, f, setAlerta, ativo, podeEditar, pedidos }: {
  d: Dados; f: Filtros; setAlerta: (a: string) => void; ativo: boolean; podeEditar: boolean; pedidos: Pedido[];
}) {
  const [ordem, setOrdem] = useState<Ordem>("poder");
  const [aba, setAba] = useState("Todas");
  const [aberta, setAberta] = useState<Conta | null>(null);
  const [selecao, setSelecao] = useState<Set<number>>(new Set());
  const [confirmar, setConfirmar] = useState<null | { acao: "ativar" | "desativar"; contas: Conta[] }>(null);
  const [aviso, setAviso] = useState<Aviso | null>(null);

  const familias = useMemo(() => {
    const m = new Map<string, Conta[]>();
    for (const c of d.contas) { const k = chaveDiscord(c); if (k) m.set(k, [...(m.get(k) ?? []), c]); }
    return m;
  }, [d.contas]);
  const repetidas = useMemo(() => {
    const cont = new Map<string, number>();
    d.contas.forEach((c) => cont.set(c.conta.toLowerCase(), (cont.get(c.conta.toLowerCase()) ?? 0) + 1));
    return new Set([...cont].filter(([, n]) => n > 1).map(([k]) => k));
  }, [d.contas]);
  const problemas: Record<string, (c: Conta) => boolean> = {
    "Ficha antiga": (c) => c.ativo && (diasDesde(c.atualizado) ?? 0) > DIAS_VELHO,
    "Alt sem main": (c) => c.ativo && c.tipo === "Alt" && !(familias.get(chaveDiscord(c)) ?? []).some((o) => o.tipo === "Main"),
    "Nome repetido": (c) => repetidas.has(c.conta.toLowerCase()),
    "Sem clã ou classe": (c) => c.ativo && (!c.cla || !c.classe),
    "Sem poder": (c) => c.ativo && !c.poder,
  };

  const base = d.contas.filter((c) =>
    (contem(c.conta, f.busca) || contem(c.discord, f.busca)) &&
    (f.cla === "Todos" || c.cla === f.cla) &&
    (f.classe === "Todas" || c.classe === f.classe) &&
    (f.tipo === "Todos" || c.tipo === f.tipo) &&
    (!f.alerta || !!problemas[f.alerta]?.(c)));
  const lista = base.filter((c) => f.status === "Todos" || (f.status === "Ativos" ? c.ativo : !c.ativo));
  const vivos = lista.filter((c) => c.ativo);
  const mainsVivas = vivos.filter((c) => c.tipo === "Main");
  const altsVivas = vivos.filter((c) => c.tipo === "Alt");
  const poderMains = mainsVivas.reduce((s, c) => s + c.poder, 0);
  const media = (xs: Conta[], k: "poder" | "level") => (xs.length ? xs.reduce((s, c) => s + c[k], 0) / xs.length : 0);
  const desativados = base.filter((c) => !c.ativo);
  const fonte = f.status === "Desativados" ? lista : vivos;

  const porCla = Object.entries(fonte.reduce<Record<string, Conta[]>>((m, c) => { (m[c.cla || "Sem clã"] ||= []).push(c); return m; }, {}))
    .sort((a, b) => b[1].length - a[1].length);
  const maxCla = Math.max(1, ...porCla.map(([, xs]) => xs.length));
  const porClasse = Object.entries(fonte.reduce<Record<string, number>>((m, c) => { const k = c.classe || "Sem classe"; m[k] = (m[k] || 0) + 1; return m; }, {}))
    .sort((a, b) => b[1] - a[1]);
  const top = [...fonte].sort((a, b) => b.poder - a.poder).slice(0, 8);
  const maxPoder = Math.max(1, ...top.map((c) => c.poder));

  const tabela = lista
    .filter((c) => aba === "Todas" || (aba === "Mains" ? c.tipo === "Main" : c.tipo === "Alt"))
    .sort((a, b) => {
      if (ordem === "conta") return a.conta.localeCompare(b.conta, "pt");
      if (ordem === "atualizado") return (diasDesde(b.atualizado) ?? -1) - (diasDesde(a.atualizado) ?? -1);
      const k = ordem as "poder" | "level";
      return Number(b.ativo) - Number(a.ativo) || b[k] - a[k];
    });
  const pendentePor = new Map(pedidos.filter((p) => p.status === "pendente").map((p) => [p.conta.toLowerCase(), p]));

  // avisa quando um pedido enviado daqui termina
  const [vistos] = useState(() => new Set<number>());
  useEffect(() => {
    for (const p of pedidos) {
      if (p.status === "pendente" || vistos.has(p.id)) continue;
      vistos.add(p.id);
      if (enviadosAgora.has(p.id)) setAviso({ tipo: p.status === "feito" ? "ok" : "erro", texto: p.resposta || (p.status === "feito" ? "Feito." : "Deu erro.") });
    }
  }, [pedidos, vistos]);
  useEffect(() => {
    if (!aviso) return;
    const t = setTimeout(() => setAviso(null), 6000);
    return () => clearTimeout(t);
  }, [aviso]);

  const alternar = (linha: number) => setSelecao((s) => { const n = new Set(s); if (n.has(linha)) n.delete(linha); else n.add(linha); return n; });
  const selecionadas = tabela.filter((c) => selecao.has(c.linha));

  return (
    <>
      {ativo ? <InfoFiltro mostrando={lista.length} total={d.contas.length} rotulo="contas" /> : null}
      {f.alerta ? (
        <div className="gf-chip-filtro"><AlertTriangle size={14} /> Mostrando só: <b>{f.alerta}</b><button type="button" onClick={() => setAlerta("")} aria-label="Tirar filtro"><X size={12} /></button></div>
      ) : null}

      <section className="gp-kpis">
        <Kpi destaque icone={<Users size={16} />} cor="var(--gp-acc)" rotulo="Contas ativas" valor={fmt(vivos.length)}
          chip={vivos.length ? `${pct(mainsVivas.length, vivos.length)}% mains` : undefined}
          rodape={`${new Set(vivos.map((c) => c.cla).filter(Boolean)).size} clãs · ${new Set(vivos.map((c) => c.classe).filter(Boolean)).size} classes · ${new Set(vivos.map(chaveDiscord)).size} pessoas`} />
        <Kpi icone={<Swords size={16} />} cor="var(--gp-gold)" rotulo="Mains" valor={mainsVivas.length} rodape={`poder médio ${fmt(media(mainsVivas, "poder"))}`} />
        <Kpi icone={<Sparkles size={16} />} cor="var(--gp-roxo)" rotulo="Alts" valor={altsVivas.length}
          rodape={mainsVivas.length ? `${(altsVivas.length / mainsVivas.length).toFixed(1).replace(".", ",")} alts por main` : "sem main"} />
        <Kpi icone={<Zap size={16} />} cor="var(--gp-ok)" rotulo="Poder das mains" valor={fmt(poderMains)} rodape={`level médio ${fmt(media(mainsVivas, "level"))}`} />
        <Kpi icone={<UserMinus size={16} />} cor="var(--gp-no)" rotulo="Desativados" valor={desativados.length} rodape="ficha fica na planilha, sai do clã ativo" />
      </section>

      <section className="gp-row-3">
        <Card icone={<AlertTriangle size={15} />} titulo="Saúde do cadastro" meta="clique para filtrar">
          <ul className="gf-saude">
            {Object.entries(problemas).map(([nome, teste]) => {
              const n = d.contas.filter(teste).length;
              const on = f.alerta === nome;
              return (
                <li key={nome}>
                  <button type="button" className={`${n ? "" : "zero"} ${on ? "on" : ""}`} disabled={!n} onClick={() => setAlerta(on ? "" : nome)}>
                    <span className="tx"><strong>{nome}</strong><small>{DESCRICAO[nome]}</small></span>
                    <span className="n num">{n}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </Card>
        <Card icone={<Flag size={15} />} titulo="Por clã" meta={`${porCla.length} clãs`}>
          {porCla.length ? (
            <ul className="gf-clas">
              {porCla.map(([nome, xs]) => {
                const m = xs.filter((c) => c.tipo === "Main").length;
                return (
                  <li key={nome}>
                    <div className="linha"><strong>{nome}</strong><span className="num"><b>{xs.length}</b> contas · {fmt(xs.reduce((s, c) => s + c.poder, 0))}</span></div>
                    <div className="gf-barra-dupla">
                      <i className="m" style={{ width: `${(m / maxCla) * 100}%` }} />
                      <i className="a" style={{ width: `${((xs.length - m) / maxCla) * 100}%` }} />
                    </div>
                    <small>{m} mains · {xs.length - m} alts · poder médio {fmt(media(xs, "poder"))}</small>
                  </li>
                );
              })}
            </ul>
          ) : <Vazio texto="Sem contas neste filtro." />}
        </Card>
        <Card icone={<Shield size={15} />} titulo="Por classe">
          <BarrasH itens={porClasse.map(([rotulo, valor]) => ({ rotulo, valor, extra: `${valor} · ${pct(valor, fonte.length)}%` }))} />
        </Card>
      </section>

      <section className="gf-dupla">
        <Card icone={<Users size={15} />} titulo="Contas"
          meta={
            <span className="gp-chips">
              <span className="gp-seg gf-abas">{["Todas", "Mains", "Alts"].map((a) => <button key={a} type="button" className={a === aba ? "on" : ""} onClick={() => setAba(a)}>{a}</button>)}</span>
              <label className="gf-ordem"><ArrowDownUp size={12} />
                <select value={ordem} onChange={(e) => setOrdem(e.target.value as Ordem)} aria-label="Ordenar por">
                  <option value="poder">Poder</option><option value="level">Level</option><option value="conta">Nome</option><option value="atualizado">Mais antigas</option>
                </select>
              </label>
              <BotaoCsv nome="cadastro" linhas={[["Linha", "Tipo", "Conta", "Discord", "Clã", "Poder", "Level", "Classe", "Atualizado", "Ativo"], ...tabela.map((c) => [c.linha, c.tipo, c.conta, c.discord, c.cla, c.poder, c.level, c.classe, c.atualizado, c.ativo ? "Sim" : "Não"])]} />
            </span>
          }>
          {podeEditar && selecionadas.length ? (
            <div className="gf-lote">
              <b>{selecionadas.length}</b> selecionada{selecionadas.length > 1 ? "s" : ""}
              <button type="button" className="gp-btn" onClick={() => setConfirmar({ acao: "desativar", contas: selecionadas.filter((c) => c.ativo) })} disabled={!selecionadas.some((c) => c.ativo)}><Power size={13} /> Desativar</button>
              <button type="button" className="gp-btn" onClick={() => setConfirmar({ acao: "ativar", contas: selecionadas.filter((c) => !c.ativo) })} disabled={!selecionadas.some((c) => !c.ativo)}><UserCheck size={13} /> Reativar</button>
              <button type="button" className="gp-btn" onClick={() => setSelecao(new Set())}>Limpar seleção</button>
            </div>
          ) : null}
          {tabela.length ? (
            <div className="gp-tablewrap alto">
              <table className="gp-t gf-t">
                <thead>
                  <tr>
                    {podeEditar ? (
                      <th className="c" style={{ width: 28 }}>
                        <input type="checkbox" aria-label="Selecionar todas" checked={tabela.length > 0 && tabela.every((c) => selecao.has(c.linha))}
                          onChange={(e) => setSelecao(e.target.checked ? new Set(tabela.map((c) => c.linha)) : new Set())} />
                      </th>
                    ) : null}
                    <th>Conta</th><th>Clã</th><th className="r">Poder</th><th className="r">Level</th><th>Classe</th><th className="c">Status</th><th />
                  </tr>
                </thead>
                <tbody>
                  {tabela.map((c) => {
                    const pend = pendentePor.get(c.conta.toLowerCase());
                    const dias = diasDesde(c.atualizado);
                    return (
                      <tr key={`${c.linha}-${c.conta}`} className={c.ativo ? "" : "fora"} onClick={() => setAberta(c)}>
                        {podeEditar ? (
                          <td className="c" onClick={(e) => e.stopPropagation()}>
                            <input type="checkbox" checked={selecao.has(c.linha)} onChange={() => alternar(c.linha)} aria-label={`Selecionar ${c.conta}`} />
                          </td>
                        ) : null}
                        <td><Nome nome={c.conta} sub={`${c.tipo} · ${c.discord || "—"}`} id={c.id} /></td>
                        <td className="dim">{c.cla || "—"}</td>
                        <td className="r num gf-poder">{fmt(c.poder)}</td>
                        <td className="r num dim">{c.level || "—"}</td>
                        <td>{c.classe || "—"}</td>
                        <td className="c">
                          {pend ? <Pill tom="warn"><Clock size={11} /> aguardando</Pill> : <Pill tom={c.ativo ? "ok" : "no"}>{c.ativo ? "Ativo" : "Fora"}</Pill>}
                          {dias !== null && dias > DIAS_VELHO && c.ativo ? <span className="gf-velho" title={`Ficha atualizada há ${dias} dias`}><Clock size={11} /> {dias}d</span> : null}
                        </td>
                        <td className="c"><span className="gf-abrir">{podeEditar ? <Pencil size={13} /> : "ver"}</span></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : <Vazio texto="Nenhuma conta neste filtro." />}
        </Card>

        <div className="gp-stack">
          <Card icone={<Crown size={15} />} titulo="Mais poder" meta="top 8">
            {top.length ? (
              <ol className="gp-rank">
                {top.map((c, i) => (
                  <li key={`${c.linha}-${i}`} onClick={() => setAberta(c)} style={{ cursor: "pointer" }}>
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
          <Card icone={<History size={15} />} titulo="Alterações pelo site" meta={pedidos.length ? `${Math.min(12, pedidos.length)} últimas` : undefined}>
            {pedidos.length ? <Historico pedidos={pedidos.slice(0, 12)} comConta /> : <Vazio texto={podeEditar ? "Nenhuma alteração feita pelo site ainda." : "Só owner e admin alteram o cadastro pelo site."} />}
          </Card>
        </div>
      </section>

      {aberta ? (
        <Ficha
          conta={d.contas.find((c) => c.linha === aberta.linha && c.conta === aberta.conta) ?? aberta}
          familia={(familias.get(chaveDiscord(aberta)) ?? []).filter((o) => o.linha !== aberta.linha)}
          clas={[...new Set([...(d.clas ?? []), ...d.contas.map((c) => c.cla).filter(Boolean)])]}
          classes={[...new Set(d.contas.map((c) => c.classe).filter(Boolean))].sort((a, b) => a.localeCompare(b, "pt"))}
          podeEditar={podeEditar}
          pedidos={pedidos.filter((p) => p.conta.toLowerCase() === aberta.conta.toLowerCase())}
          pendente={pendentePor.has(aberta.conta.toLowerCase())}
          onAbrir={setAberta} onFechar={() => setAberta(null)}
          onConfirmar={(acao) => setConfirmar({ acao, contas: [aberta] })}
          onAviso={setAviso} />
      ) : null}

      {confirmar ? (
        <Confirmar dados={confirmar} familias={familias} onFechar={() => setConfirmar(null)}
          onFeito={(n) => { setConfirmar(null); setSelecao(new Set()); setAviso({ tipo: "ok", texto: `${n} pedido${n > 1 ? "s" : ""} enviado${n > 1 ? "s" : ""}. O bot aplica em uns 15 segundos.` }); }}
          onErro={(t) => setAviso({ tipo: "erro", texto: t })} />
      ) : null}

      {aviso && typeof document !== "undefined"
        ? createPortal(<div className={`gf-toast ${aviso.tipo}`}>{aviso.tipo === "ok" ? <Check size={15} /> : <AlertTriangle size={15} />}{aviso.texto}</div>, document.body)
        : null}
    </>
  );
}

function Historico({ pedidos, comConta }: { pedidos: Pedido[]; comConta?: boolean }) {
  return (
    <ul className="gf-hist">
      {pedidos.map((p) => (
        <li key={p.id}>
          <span className={`gf-hist-ic ${p.status}`}>{p.status === "pendente" ? <Clock size={12} /> : p.status === "feito" ? <Check size={12} /> : <X size={12} />}</span>
          <span className="tx">
            <strong>{p.resposta || `${ACAO[p.acao]}${comConta ? ` ${p.conta}` : ""}`}</strong>
            <small>{p.autor || "staff"} · {quando(p.criado_em)}{p.status === "pendente" ? " · aguardando o bot" : ""}</small>
          </span>
        </li>
      ))}
    </ul>
  );
}

/* ---------- janelas ---------- */
function Gaveta({ titulo, onFechar, children }: { titulo: ReactNode; onFechar: () => void; children: ReactNode }) {
  if (typeof document === "undefined") return null;
  return createPortal(
    <div className="gp gp-solto">
      <div className="gp-cfg-fundo" onClick={onFechar}>
        <aside className="gp-cfg" onClick={(e) => e.stopPropagation()} role="dialog">
          <div className="gp-cfg-h">{titulo}<button type="button" className="gp-x" onClick={onFechar} aria-label="Fechar"><X size={14} /></button></div>
          {children}
        </aside>
      </div>
    </div>,
    document.body,
  );
}

function Ficha({ conta, familia, clas, classes, podeEditar, pedidos, pendente, onAbrir, onFechar, onConfirmar, onAviso }: {
  conta: Conta; familia: Conta[]; clas: string[]; classes: string[]; podeEditar: boolean; pedidos: Pedido[]; pendente: boolean;
  onAbrir: (c: Conta) => void; onFechar: () => void; onConfirmar: (a: "ativar" | "desativar") => void; onAviso: (a: Aviso) => void;
}) {
  const { user } = useAuth();
  const inicial = () => ({ tipo: conta.tipo, discord: conta.discord, conta: conta.conta, cla: conta.cla, poder: String(conta.poder || ""), level: String(conta.level || ""), classe: conta.classe });
  const [editando, setEditando] = useState(false);
  const [form, setForm] = useState(inicial);
  const [enviando, setEnviando] = useState(false);
  useEffect(() => { setEditando(false); setForm(inicial()); }, [conta.linha, conta.conta]); // eslint-disable-line react-hooks/exhaustive-deps
  const dias = diasDesde(conta.atualizado);

  const salvar = async () => {
    const mudou: Record<string, unknown> = {};
    if (form.tipo !== conta.tipo) mudou.tipo = form.tipo;
    if (form.discord.trim() !== conta.discord) mudou.discord = form.discord.trim();
    if (form.conta.trim() !== conta.conta) mudou.conta = form.conta.trim();
    if (form.cla !== conta.cla) mudou.cla = form.cla;
    if (form.poder.replace(/\D/g, "") !== String(conta.poder || "")) mudou.poder = form.poder;
    if (form.level.replace(/\D/g, "") !== String(conta.level || "")) mudou.level = form.level;
    if (form.classe.trim() !== conta.classe) mudou.classe = form.classe.trim();
    if (!Object.keys(mudou).length) { setEditando(false); return; }
    if (mudou.conta !== undefined && String(mudou.conta).length < 2) { onAviso({ tipo: "erro", texto: "Nome da conta muito curto." }); return; }
    setEnviando(true);
    try {
      await pedir(user, [{ acao: "editar", conta, dados: mudou }]);
      onAviso({ tipo: "ok", texto: "Edição enviada. O bot grava na planilha em uns 15 segundos." });
      setEditando(false);
    } catch (e) {
      onAviso({ tipo: "erro", texto: e instanceof Error ? e.message : "Não deu para enviar." });
    } finally {
      setEnviando(false);
    }
  };
  const campo = (rotulo: string, el: ReactNode) => <label className="gf-campo"><span>{rotulo}</span>{el}</label>;

  return (
    <Gaveta onFechar={onFechar} titulo={<><Users size={16} /><h2>Ficha da conta</h2></>}>
      <div className="gf-ficha-topo">
        <Avatar nome={conta.conta} id={conta.id} tamanho={64} />
        <div>
          <h3>{conta.conta}</h3>
          <p>
            {conta.discord || "—"}
            {conta.id ? <button type="button" className="gf-copiar" onClick={() => navigator.clipboard?.writeText(conta.id)} title="Copiar ID do Discord"><Copy size={11} /> ID</button> : null}
          </p>
          <div className="gp-chips">
            <Pill tom={conta.tipo === "Main" ? "gold" : "roxo"}>{conta.tipo}</Pill>
            <Pill tom={conta.ativo ? "ok" : "no"}>{conta.ativo ? "Ativo" : "Fora do clã"}</Pill>
            {pendente ? <Pill tom="warn"><Clock size={11} /> pedido aguardando</Pill> : null}
          </div>
        </div>
      </div>

      {!editando ? (
        <div className="gf-ficha-grid">
          <div><span>Clã</span><b>{conta.cla || "—"}</b></div>
          <div><span>Classe</span><b>{conta.classe || "—"}</b></div>
          <div><span>Poder</span><b className="num">{fmt(conta.poder)}</b></div>
          <div><span>Level</span><b className="num">{conta.level || "—"}</b></div>
          <div><span>Atualizado</span><b>{conta.atualizado || "—"}{dias !== null ? <small> · há {dias}d</small> : null}</b></div>
          <div><span>Linha na planilha</span><b className="num">{conta.linha}</b></div>
        </div>
      ) : (
        <div className="gf-form">
          {campo("Tipo", <div className="gp-seg">{(["Main", "Alt"] as const).map((t) => <button key={t} type="button" className={form.tipo === t ? "on" : ""} onClick={() => setForm({ ...form, tipo: t })}>{t}</button>)}</div>)}
          {campo("Conta (nick no jogo)", <input value={form.conta} onChange={(e) => setForm({ ...form, conta: e.target.value })} maxLength={40} />)}
          {campo("Discord", <input value={form.discord} onChange={(e) => setForm({ ...form, discord: e.target.value })} maxLength={40} />)}
          {campo("Clã", (
            <select value={form.cla} onChange={(e) => setForm({ ...form, cla: e.target.value })}>
              {[...new Set([conta.cla, ...clas])].filter(Boolean).map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          ))}
          <div className="gf-form-2">
            {campo("Poder", <input value={form.poder} onChange={(e) => setForm({ ...form, poder: e.target.value })} inputMode="numeric" placeholder="120500 ou 120k" />)}
            {campo("Level", <input value={form.level} onChange={(e) => setForm({ ...form, level: e.target.value })} inputMode="numeric" />)}
          </div>
          {campo("Classe", (
            <>
              <input list="gf-classes" value={form.classe} onChange={(e) => setForm({ ...form, classe: e.target.value })} maxLength={30} />
              <datalist id="gf-classes">{classes.map((c) => <option key={c} value={c} />)}</datalist>
            </>
          ))}
          <p className="gp-cfg-dica">A mudança vai para a planilha pelo bot. Trocar o nome da conta também troca o nome na Doação Gold.</p>
        </div>
      )}

      {podeEditar ? (
        <div className="gf-acoes">
          {editando ? (
            <>
              <button type="button" className="gp-btn" onClick={() => { setEditando(false); setForm(inicial()); }}><RotateCcw size={13} /> Cancelar</button>
              <button type="button" className="gp-btn gp-btn-pri" onClick={salvar} disabled={enviando || pendente}>{enviando ? "Enviando…" : "Salvar na planilha"}</button>
            </>
          ) : (
            <>
              <button type="button" className="gp-btn" onClick={() => setEditando(true)} disabled={pendente}><Pencil size={13} /> Editar ficha</button>
              {conta.ativo
                ? <button type="button" className="gp-btn gf-perigo" onClick={() => onConfirmar("desativar")} disabled={pendente}><Power size={13} /> Desativar</button>
                : <button type="button" className="gp-btn gf-bom" onClick={() => onConfirmar("ativar")} disabled={pendente}><UserCheck size={13} /> Reativar</button>}
            </>
          )}
        </div>
      ) : <p className="gp-cfg-dica" style={{ marginTop: 14 }}><CircleSlash size={11} /> Só owner e admin podem editar, ativar ou desativar.</p>}

      <section>
        <h3>Outras contas do mesmo Discord</h3>
        {familia.length ? (
          <div className="gf-familia">
            {familia.map((o) => (
              <button key={o.linha} type="button" onClick={() => onAbrir(o)}>
                <Nome nome={o.conta} sub={`${o.tipo} · ${o.cla || "—"} · ${fmt(o.poder)}`} id={o.id} />
                <Pill tom={o.ativo ? "ok" : "no"}>{o.ativo ? "Ativo" : "Fora"}</Pill>
              </button>
            ))}
          </div>
        ) : <p className="gp-cfg-dica">Nenhuma outra conta.</p>}
      </section>

      <section>
        <h3>Histórico pelo site</h3>
        {pedidos.length ? <Historico pedidos={pedidos} /> : <p className="gp-cfg-dica">Nada alterado pelo site.</p>}
      </section>
    </Gaveta>
  );
}

function Confirmar({ dados, familias, onFechar, onFeito, onErro }: {
  dados: { acao: "ativar" | "desativar"; contas: Conta[] }; familias: Map<string, Conta[]>;
  onFechar: () => void; onFeito: (n: number) => void; onErro: (t: string) => void;
}) {
  const { user } = useAuth();
  const [levarAlts, setLevarAlts] = useState(true);
  const [enviando, setEnviando] = useState(false);
  const desativar = dados.acao === "desativar";
  const mains = dados.contas.filter((c) => c.tipo === "Main");
  const altsJunto = mains.flatMap((m) => (familias.get(chaveDiscord(m)) ?? []).filter((o) => o.tipo === "Alt" && (desativar ? o.ativo : !o.ativo)));
  const ir = async () => {
    setEnviando(true);
    try {
      onFeito(await pedir(user, dados.contas.map((c) => ({ acao: dados.acao, conta: c, dados: { levarAlts } }))));
    } catch (e) {
      onErro(e instanceof Error ? e.message : "Não deu para enviar.");
      setEnviando(false);
    }
  };
  if (typeof document === "undefined") return null;
  return createPortal(
    <div className="gp gp-solto">
      <div className="gp-cfg-fundo gf-centro" onClick={onFechar}>
        <div className="gf-modal" role="dialog" onClick={(e) => e.stopPropagation()}>
          <h2>{desativar ? <Power size={18} /> : <UserCheck size={18} />} {desativar ? "Desativar" : "Reativar"} {dados.contas.length === 1 ? dados.contas[0].conta : `${dados.contas.length} contas`}?</h2>
          <p>{desativar
            ? "A ficha continua na planilha, mas a conta sai do clã ativo, das listas e da Doação Gold."
            : "A conta volta para o clã ativo e para a Doação Gold."}</p>
          {dados.contas.length > 1 ? <div className="gf-modal-lista">{dados.contas.map((c) => <span key={c.linha}>{c.conta}</span>)}</div> : null}
          {mains.length ? (
            <label className="gf-check">
              <input type="checkbox" checked={levarAlts} onChange={(e) => setLevarAlts(e.target.checked)} />
              {desativar ? "Desativar também as alts do mesmo Discord" : "Reativar também as alts do mesmo Discord"}
              {altsJunto.length ? <small>({altsJunto.map((a) => a.conta).join(", ")})</small> : null}
            </label>
          ) : null}
          <div className="gf-acoes">
            <button type="button" className="gp-btn" onClick={onFechar}>Cancelar</button>
            <button type="button" className={`gp-btn ${desativar ? "gf-perigo-cheio" : "gp-btn-pri"}`} onClick={ir} disabled={enviando}>
              {enviando ? "Enviando…" : desativar ? "Sim, desativar" : "Sim, reativar"}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}

const CSS_FORM = `
.gf-chip-filtro{display:inline-flex;align-items:center;gap:8px;padding:8px 12px;border-radius:10px;background:#eea64a14;border:1px solid #eea64a40;color:var(--gp-warn);font-size:12.5px;justify-self:start}
.gf-chip-filtro b{color:var(--gp-txt)}
.gf-chip-filtro button{display:grid;place-items:center;width:20px;height:20px;border:0;border-radius:6px;background:#0003;color:inherit;cursor:pointer}
.gf-saude{list-style:none;margin:0;padding:0;display:grid;gap:7px}
.gf-saude button{display:flex;align-items:center;gap:10px;width:100%;padding:9px 12px;border-radius:10px;border:1px solid var(--gp-line);background:var(--gp-s2);color:inherit;font:inherit;text-align:left;cursor:pointer;transition:.15s}
.gf-saude button:hover:not(:disabled){border-color:var(--gp-warn)}
.gf-saude button.on{border-color:var(--gp-warn);background:#eea64a14}
.gf-saude button.zero{opacity:.45;cursor:default}
.gf-saude .tx{display:flex;flex-direction:column;min-width:0}
.gf-saude strong{font-size:12.5px}.gf-saude small{font-size:11px;color:var(--gp-mut)}
.gf-saude .n{margin-left:auto;font-size:18px;font-weight:800;color:var(--gp-warn)}
.gf-saude button.zero .n{color:var(--gp-dim)}
.gf-clas{list-style:none;margin:0;padding:0;display:grid;gap:12px}
.gf-clas .linha{display:flex;justify-content:space-between;gap:10px;font-size:12.5px}
.gf-clas .linha span{color:var(--gp-mut)}.gf-clas .linha b{color:var(--gp-txt)}
.gf-clas small{font-size:11px;color:var(--gp-dim)}
.gf-barra-dupla{display:flex;height:7px;margin:6px 0 4px;border-radius:99px;background:var(--gp-s3);overflow:hidden}
.gf-barra-dupla i{display:block;height:100%}
.gf-barra-dupla .m{background:var(--gp-gold)}.gf-barra-dupla .a{background:var(--gp-roxo)}
.gf-dupla{display:grid;gap:16px;grid-template-columns:1.7fr 1fr}
.gf-abas{padding:2px}.gf-abas button{height:24px;padding:0 10px;font-size:11.5px}
.gf-ordem{display:inline-flex;align-items:center;gap:5px;height:28px;padding:0 4px 0 8px;border-radius:8px;border:1px solid var(--gp-line2);background:var(--gp-bg);color:var(--gp-mut)}
.gf-ordem select{background:none;border:0;color:var(--gp-txt);font-size:11.5px;outline:none}
.gf-t tbody tr{cursor:pointer}
.gf-t tbody tr.fora td{opacity:.55}
.gf-t input[type=checkbox]{accent-color:var(--gp-acc);width:15px;height:15px;cursor:pointer}
.gf-poder{color:var(--gp-gold2);font-weight:700}
.gf-velho{display:inline-flex;align-items:center;gap:3px;margin-left:6px;font-size:10.5px;color:var(--gp-warn)}
.gf-abrir{display:inline-grid;place-items:center;min-width:26px;height:26px;padding:0 6px;border-radius:7px;border:1px solid var(--gp-line);color:var(--gp-mut);font-size:11px}
.gf-t tbody tr:hover .gf-abrir{border-color:var(--gp-acc);color:var(--gp-acc)}
.gf-lote{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px;padding:8px 10px;border-radius:10px;background:color-mix(in oklab,var(--gp-acc) 12%,transparent);border:1px solid color-mix(in oklab,var(--gp-acc) 35%,transparent);font-size:12.5px}
.gf-lote b{color:var(--gp-acc);font-size:14px}
.gf-hist{list-style:none;margin:0;padding:0;display:grid;gap:8px}
.gf-hist li{display:flex;gap:10px;align-items:flex-start}
.gf-hist .tx{display:flex;flex-direction:column;min-width:0}
.gf-hist strong{font-size:12.5px;font-weight:600}
.gf-hist small{font-size:11px;color:var(--gp-mut)}
.gf-hist-ic{display:grid;place-items:center;flex:none;width:22px;height:22px;border-radius:50%;margin-top:1px}
.gf-hist-ic.feito{background:#4fc9951f;color:var(--gp-ok)}.gf-hist-ic.erro{background:#ec7a741f;color:var(--gp-no)}.gf-hist-ic.pendente{background:#eea64a1f;color:var(--gp-warn)}
.gf-ficha-topo{display:flex;gap:16px;align-items:center;margin:16px 0 6px}
.gf-ficha-topo .av{display:grid;place-items:center;border-radius:50%;overflow:hidden;flex:none;font-weight:700;color:var(--gp-gold2);background:linear-gradient(145deg,#2a2312,#1a1d28);border:2px solid var(--gp-blue)}
.gf-ficha-topo .av img{width:100%;height:100%;object-fit:cover}
.gf-ficha-topo h3{margin:0;font-size:19px}
.gf-ficha-topo p{margin:2px 0 8px;color:var(--gp-mut);font-size:12.5px;display:flex;align-items:center;gap:8px}
.gf-copiar{display:inline-flex;align-items:center;gap:3px;height:20px;padding:0 7px;border-radius:6px;border:1px solid var(--gp-line2);background:none;color:var(--gp-mut);font-size:10.5px;cursor:pointer}
.gf-ficha-grid{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:12px}
.gf-ficha-grid div{padding:10px 12px;border-radius:10px;background:var(--gp-s2);border:1px solid var(--gp-line)}
.gf-ficha-grid span{display:block;font-size:10.5px;letter-spacing:.1em;text-transform:uppercase;color:var(--gp-mut)}
.gf-ficha-grid b{font-size:14px}.gf-ficha-grid small{color:var(--gp-mut);font-weight:400}
.gf-form{display:grid;gap:10px;margin-top:14px}
.gf-form-2{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.gf-campo{display:grid;gap:5px}
.gf-campo>span{font-size:10.5px;letter-spacing:.1em;text-transform:uppercase;color:var(--gp-mut)}
.gf-campo input,.gf-campo select{height:36px;padding:0 10px;border-radius:9px;border:1px solid var(--gp-line2);background:var(--gp-bg);color:var(--gp-txt);font-size:13px;outline:none}
.gf-campo input:focus,.gf-campo select:focus{border-color:var(--gp-blue)}
.gf-acoes{display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap;margin-top:16px}
.gf-acoes .gp-btn{height:34px;padding:0 14px;font-size:12.5px}
.gf-perigo{color:var(--gp-no)!important;border-color:#ec7a7455!important}
.gf-bom{color:var(--gp-ok)!important;border-color:#4fc99555!important}
.gf-perigo-cheio{background:var(--gp-no)!important;color:#2a0b09!important;border-color:var(--gp-no)!important;font-weight:700}
.gp-btn:disabled{opacity:.5;cursor:not-allowed}
.gf-familia{display:grid;gap:6px}
.gf-familia button{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px 10px;border-radius:10px;border:1px solid var(--gp-line);background:var(--gp-s2);color:inherit;font:inherit;cursor:pointer;text-align:left}
.gf-familia button:hover{border-color:var(--gp-blue)}
.gf-centro{justify-content:center!important;align-items:center}
.gf-modal{width:min(460px,92vw);padding:22px 24px;border-radius:16px;background:#0f1118;border:1px solid var(--gp-line2);box-shadow:0 30px 80px -30px #000;color:var(--gp-txt)}
.gf-modal h2{display:flex;align-items:center;gap:10px;margin:0 0 8px;font-size:17px}
.gf-modal p{margin:0;color:var(--gp-mut);font-size:13px}
.gf-modal-lista{display:flex;flex-wrap:wrap;gap:6px;margin-top:12px;max-height:120px;overflow:auto}
.gf-modal-lista span{padding:3px 9px;border-radius:999px;background:var(--gp-s2);font-size:12px}
.gf-check{display:flex;align-items:center;flex-wrap:wrap;gap:8px;margin-top:14px;font-size:13px;cursor:pointer}
.gf-check small{color:var(--gp-mut);font-size:11.5px}
.gf-check input{accent-color:var(--gp-blue);width:16px;height:16px}
.gf-toast{position:fixed;right:22px;bottom:22px;z-index:2147483600;display:flex;align-items:center;gap:10px;max-width:min(420px,90vw);padding:12px 16px;border-radius:12px;font:500 13px/1.4 system-ui,sans-serif;box-shadow:0 18px 50px -18px #000}
.gf-toast.ok{background:#0f2a1f;color:#7fe0b4;border:1px solid #2d6b51}
.gf-toast.erro{background:#2c1413;color:#f3a29d;border:1px solid #6b2d2a}
@container (max-width:1100px){.gf-dupla{grid-template-columns:1fr}}
`;
