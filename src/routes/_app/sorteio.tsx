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
const ROTULO_AGORA: Record<string, string> = {
  "na frente": "na frente", espera: "fora até equilibrar", ganhou: "ganhou", participou: "participou", fora: "não entrou", sem: "sem chance",
};

/** Último pedido de chance que o owner fez pelo site, por pessoa. */
type PedidoChance = { chance: number; status: string; resposta: string; em: number };
function usePedidosChance(ativo: boolean) {
  const [mapa, setMapa] = useState<Record<string, PedidoChance>>({});
  const [versao, setVersao] = useState(0);
  useEffect(() => {
    if (!ativo) return;
    let vivo = true;
    supabase.from("cadastro_pedidos" as never).select("dados,status,resposta,criado_em")
      .eq("dados->>tipo" as never, "chance-sorteio" as never).order("criado_em", { ascending: false }).limit(300)
      .then(({ data }) => {
        if (!vivo) return;
        const m: Record<string, PedidoChance> = {};
        for (const r of (data ?? []) as { dados: { user_id?: string; chance?: number }; status: string; resposta: string | null; criado_em: string }[]) {
          const id = String(r.dados?.user_id ?? "");
          if (!id || m[id]) continue;
          m[id] = { chance: Number(r.dados?.chance ?? 1), status: r.status, resposta: r.resposta ?? "", em: new Date(r.criado_em).getTime() };
        }
        setMapa(m);
      });
    return () => { vivo = false; };
  }, [ativo, versao]);
  return { pedidos: mapa, recarregar: () => setVersao((v) => v + 1) };
}

/**
 * Corrige o que vem do bot: vitória conta também quem ganhou no histórico do canal,
 * e no sorteio aberto entra na frente quem tem MENOS vitórias (os outros ficam de fora até equilibrar).
 */
function normalizar(d: Dados, chanceDe: (id: string, padrao: number) => number): Dados {
  const ganhos: Record<string, number> = {};
  for (const h of d.historico) for (const g of h.ganhadores) ganhos[g.id] = (ganhos[g.id] ?? 0) + 1;
  const winsDe = (id: string, w: number, hist?: number) => Math.max(w || 0, hist || 0, ganhos[id] ?? 0);
  const f = d.foco;
  let foco = f;
  if (f) {
    const aoVivo = f.status !== "encerrado";
    const gente = f.participantes.map((p) => ({ ...p, wins: winsDe(p.id, p.wins), chance: chanceDe(p.id, p.chance ?? 1) }));
    const comChance = gente.filter((p) => (p.chance ?? 1) > 0);
    const piso = comChance.length ? Math.min(...comChance.map((p) => p.wins)) : 0;
    for (const p of gente) {
      if (aoVivo) p.situacao = (p.chance ?? 1) <= 0 ? "sem" : p.wins > piso ? "espera" : "na frente";
    }
    const frente = gente.filter((p) => p.situacao === "na frente");
    const soma = frente.reduce((a, p) => a + (p.chance ?? 1), 0);
    for (const p of gente) p.odds = p.situacao === "na frente" && soma ? Math.min(1, ((p.chance ?? 1) / soma) * Math.max(1, f.premios)) : 0;
    const ordem: Record<string, number> = { "na frente": 0, espera: 1, sem: 2, ganhou: 0, participou: 1 };
    gente.sort((a, b) => (ordem[a.situacao] ?? 9) - (ordem[b.situacao] ?? 9) || a.wins - b.wins || a.nome.localeCompare(b.nome, "pt"));
    foco = { ...f, participantes: gente, naFrente: frente.length, espera: gente.filter((p) => p.situacao === "espera").length, chance: aoVivo && soma ? Math.min(1, Math.max(1, f.premios) / soma) : 0 };
  }
  const agoraPor = new Map((foco?.participantes ?? []).map((p) => [p.id, p.situacao]));
  const placar = d.placar.map((p) => ({ ...p, wins: winsDe(p.id, p.wins, p.historico), chance: chanceDe(p.id, p.chance ?? 1), agora: agoraPor.get(p.id) ?? p.agora }))
    .sort((a, b) => b.wins - a.wins || b.entrou - a.entrou || a.nome.localeCompare(b.nome, "pt"));
  return { ...d, foco, placar, totais: { ...d.totais, vitorias: placar.reduce((a, p) => a + p.wins, 0) } };
}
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
          <Corpo bruto={dados} recebidoEm={recebidoEm} busca={busca} quem={quem} ativo={ativo} />
        </FotosProvider>
      ) : null}
    </Pagina>
  );
}

function idFoto(id: string) {
  return /^\d{15,22}$/.test(id) ? id : undefined;
}

function Podio({ pessoas, historico }: { pessoas: Pessoa[]; historico: Dados["historico"] }) {
  const top = [...pessoas].filter((p) => p.wins > 0).sort((a, b) => b.wins - a.wins || b.entrou - a.entrou).slice(0, 3);
  if (!top.length && !historico.some((h) => h.ganhadores.length)) return null;
  const ordem = top.length >= 3 ? [top[1], top[0], top[2]] : top.length === 2 ? [top[1], top[0]] : top;
  const total = pessoas.filter((p) => p.wins > 0).length;
  return (
    <Card icone={<Crown size={15} />} titulo="Pódio" meta={`${total} ganhador${total === 1 ? "" : "es"}`}>
      {ordem.length ? <div className={`gs-palco n${ordem.length}`}>
        {ordem.map((p) => {
          const lugar = top.indexOf(p) + 1;
          return (
            <div key={p.id} className={`gs-lugar l${lugar}`}>
              <span className="gs-medalha">{lugar}</span>
              <Avatar nome={p.nome} id={idFoto(p.id)} tamanho={lugar === 1 ? 88 : 66} />
              <strong>{p.nome}</strong>
              <em>{p.wins} vitória{p.wins === 1 ? "" : "s"}</em>
              <small>{p.entrou ? `entrou ${p.entrou} vez${p.entrou === 1 ? "" : "es"}` : "ganhador do bot"}</small>
              <i className="gs-base" />
            </div>
          );
        })}
      </div> : null}
      <Faixa historico={historico} />
    </Card>
  );
}

function Faixa({ historico }: { historico: Dados["historico"] }) {
  const lista = historico.filter((h) => h.ganhadores.length);
  if (!lista.length) return null;
  return (
    <div className="gs-faixa" aria-label="Todos os ganhadores">
      {lista.map((h, i) => {
        const corpo = (
          <>
            <span className="gs-avs">
              {h.ganhadores.slice(0, 2).map((g) => <Avatar key={g.id} nome={g.nome} id={idFoto(g.id)} tamanho={36} />)}
            </span>
            <span className="gs-tx">
              <strong>{h.ganhadores.map((g) => g.nome).join(", ")}</strong>
              <small>{h.titulo} · {quando(h.fim)}{h.participantes ? ` · ${h.participantes} pessoas` : ""}</small>
            </span>
          </>
        );
        return h.link ? (
          <a key={`${h.fim}-${i}`} className="gs-chip" href={h.link} target="_blank" rel="noopener noreferrer">{corpo}</a>
        ) : (
          <div key={`${h.fim}-${i}`} className="gs-chip">{corpo}</div>
        );
      })}
    </div>
  );
}

function Muro({ gente }: { gente: Pessoa[] }) {
  const ganharam = gente.filter((p) => p.wins > 0);
  const resto = gente.filter((p) => p.wins === 0);
  if (!gente.length) return null;
  const bloco = (titulo: string, lista: Pessoa[], ouro: boolean) => (
    <div>
      <p className="gs-grupo">{titulo} · {lista.length}</p>
      <div className="gs-muro">
        {lista.map((p) => (
          <div key={p.id} className={`gs-pessoa ${ouro ? "ouro" : ""}`}>
            <Avatar nome={p.nome} id={idFoto(p.id)} tamanho={36} />
            <span className="gs-tx">
              <strong>{p.nome}</strong>
              <small>{ouro ? `${p.wins} vitória${p.wins === 1 ? "" : "s"}` : "ainda não ganhou"}{p.entrou ? ` · ${p.entrou}x` : ""}</small>
            </span>
          </div>
        ))}
      </div>
    </div>
  );
  return (
    <Card icone={<Users size={15} />} titulo="Quem já participou" meta={`${gente.length} pessoas`}>
      <div className="gs-blocos">
        {ganharam.length ? bloco("Ganharam", ganharam, true) : null}
        {resto.length ? bloco("Entraram e ainda não ganharam", resto, false) : null}
      </div>
    </Card>
  );
}

const CSS_SORTEIO = `
.gs-palco{display:flex;align-items:flex-end;justify-content:center;gap:16px;padding:8px 8px 0}
.gs-lugar{display:flex;flex-direction:column;align-items:center;gap:6px;width:min(230px,32%);text-align:center;min-width:0}
.gs-lugar .av{display:grid;place-items:center;border-radius:50%;overflow:hidden;font-weight:800;color:#1a1428;background:linear-gradient(160deg,#2a2440,#16141f);border:3px solid #c9a24a;box-shadow:0 12px 28px #000a}
.gs-lugar .av img{width:100%;height:100%;object-fit:cover}
.gs-lugar.l1 .av{border-color:#f6e2a8;box-shadow:0 0 0 7px #e5b54a24,0 18px 40px #000c}
.gs-lugar.l2 .av{border-color:#d5dbe6}
.gs-lugar.l3 .av{border-color:#e0a06a}
.gs-medalha{width:30px;height:30px;border-radius:50%;display:grid;place-items:center;font-weight:800;font-size:14px}
.gs-lugar.l1 .gs-medalha{background:linear-gradient(180deg,#ffe7a3,#e5b54a);color:#3a2a08}
.gs-lugar.l2 .gs-medalha{background:linear-gradient(180deg,#f4f7fb,#9aa3b5);color:#1c2230}
.gs-lugar.l3 .gs-medalha{background:linear-gradient(180deg,#f0c09a,#b87333);color:#3a220c}
.gs-lugar strong{max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:15px}
.gs-lugar.l1 strong{font-size:20px}
.gs-lugar em{font-style:normal;color:var(--gp-gold2);font-weight:750;font-size:13px}
.gs-lugar small{color:var(--gp-mut);font-size:11.5px}
.gs-base{display:block;width:100%;border-radius:16px 16px 0 0;margin-top:8px}
.gs-lugar.l1 .gs-base{height:96px;background:linear-gradient(180deg,#b7a4ff,#6d5bd0)}
.gs-lugar.l2 .gs-base{height:68px;background:linear-gradient(180deg,#4a536c,#2c3346)}
.gs-lugar.l3 .gs-base{height:48px;background:linear-gradient(180deg,#8a5a38,#3e2b20)}
.gs-faixa{display:flex;gap:10px;overflow-x:auto;margin-top:16px;padding:2px 2px 8px}
.gs-chip{display:flex;align-items:center;gap:10px;flex:none;width:250px;padding:10px 12px;border-radius:14px;background:var(--gp-s2);border:1px solid var(--gp-line);color:inherit;text-decoration:none}
.gs-chip:hover{border-color:color-mix(in oklab,var(--gp-acc) 55%,transparent)}
.gs-avs{display:flex;flex:none}
.gs-avs .av{display:grid;place-items:center;border-radius:50%;overflow:hidden;font-weight:700;color:var(--gp-gold2);background:linear-gradient(145deg,#2a2312,#1a1d28);border:2px solid var(--gp-acc)}
.gs-avs .av+.av{margin-left:-12px}
.gs-avs .av img{width:100%;height:100%;object-fit:cover}
.gs-tx{display:flex;flex-direction:column;gap:2px;min-width:0}
.gs-tx strong{font-size:13.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.gs-tx small{font-size:11.5px;color:var(--gp-mut);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.gs-blocos{display:flex;flex-direction:column;gap:16px}
.gs-grupo{margin:0 0 8px;font-size:11px;font-weight:800;letter-spacing:.12em;text-transform:uppercase;color:var(--gp-mut)}
.gs-muro{display:flex;flex-wrap:wrap;gap:8px}
.gs-pessoa{display:flex;align-items:center;gap:8px;min-width:190px;max-width:260px;padding:8px 10px;border-radius:12px;background:var(--gp-s2);border:1px solid var(--gp-line)}
.gs-pessoa .av{display:grid;place-items:center;border-radius:50%;overflow:hidden;flex:none;font-weight:700;color:var(--gp-gold2);background:#221c33;border:1px solid var(--gp-line)}
.gs-pessoa .av img{width:100%;height:100%;object-fit:cover}
.gs-pessoa.ouro{border-color:#e5b54a66;background:linear-gradient(180deg,#2a2416,var(--gp-s2))}
.gs-nome-kpi{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:22px;letter-spacing:0;font-weight:750}
@media (max-width:720px){
  .gs-palco{flex-direction:column;align-items:stretch;min-height:0}
  .gs-lugar{width:100%;flex-direction:row;flex-wrap:wrap;justify-content:flex-start;text-align:left;gap:8px 10px}
  .gs-lugar .gs-base{display:none}
  .gs-lugar.l1{order:-1}
  .gs-pessoa{max-width:none;flex:1 1 160px}
}
.gs-nota{margin:-4px 0 2px;font-size:12.5px;color:var(--gp-mut)}
.gs-chance{display:inline-flex;align-items:center;gap:3px;padding:3px;border-radius:999px;background:var(--gp-s2);border:1px solid var(--gp-line)}
.gs-chance button{border:0;background:transparent;color:var(--gp-mut);font:inherit;font-size:11px;font-weight:700;padding:4px 8px;border-radius:999px;cursor:pointer}
.gs-chance button.on{color:#1a1428;background:var(--gp-acc)}
.gs-chance button:disabled{opacity:.55;cursor:wait}
.gs-chance small{margin-left:6px;font-size:10.5px;color:var(--gp-mut);max-width:90px}
.gs-peso{font-size:12px;font-weight:750}
.gs-placar{display:block}
.gs-placar .gp-t td,.gs-placar .gp-t th{white-space:nowrap}
.gs-dupla{display:grid;gap:16px;grid-template-columns:1.1fr 1fr}
@container (max-width:900px){.gs-dupla{grid-template-columns:1fr}}
.gs-gente{grid-template-columns:repeat(auto-fill,minmax(230px,1fr))!important}
.gs-gente .pessoa{padding:10px 12px}
.gs-gente .gp-nome{max-width:100%;min-width:0}
.gs-gente .gp-nome .tx{min-width:0;display:flex;flex-direction:column}
.gs-gente .gp-nome strong,.gs-gente .gp-nome b{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;display:block}
.gs-chance-box{display:inline-flex;flex-direction:column;align-items:center;gap:3px}
.gs-chance button.zero.on{background:#f0627a;color:#fff}
.gs-chance-box small{font-size:10.5px;font-weight:650;white-space:nowrap}
.gs-chance-box small.esp{color:var(--gp-gold2)}
.gs-chance-box small.err{color:#f0627a;cursor:help}
.gs-peso.c0{color:var(--gp-mut)}
.gs-peso.c2{color:var(--gp-gold2)}
.gs-peso.c3{color:var(--gp-acc)}
`;

function EditorChance({ pessoa, pedido, onSalvo }: { pessoa: Pessoa; pedido?: PedidoChance & { valendo: boolean }; onSalvo: () => void }) {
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
    setMsg("");
    onSalvo();
  }
  const estado = !pedido?.valendo ? null
    : pedido.status === "pendente" ? { cls: "esp", txt: "aguardando o bot", tip: "O bot aplica em até 15 segundos quando está ligado." }
    : pedido.status === "erro" || /não achei|nada mudou/i.test(pedido.resposta) ? { cls: "err", txt: "o bot não aplicou", tip: `Resposta do bot: ${pedido.resposta || "erro"}. O bot que está rodando parece desatualizado.` }
    : null;
  return (
    <span className="gs-chance-box">
      <span className="gs-chance" title="Chance no próximo sorteio, entre quem tem o mesmo número de vitórias">
        {CHANCE.map((c) => (
          <button key={c.n} type="button" className={`${c.n === escolha ? "on" : ""} ${c.n === 0 ? "zero" : ""}`} disabled={ocupado} onClick={() => salvar(c.n)}>{c.rotulo}</button>
        ))}
      </span>
      {msg ? <small className="err">{msg}</small> : estado ? <small className={estado.cls} title={estado.tip}>● {estado.txt}</small> : null}
    </span>
  );
}

function Corpo({ bruto, recebidoEm, busca, quem, ativo }: { bruto: Dados; recebidoEm: string; busca: string; quem: string; ativo: boolean }) {
  const { user } = useAuth();
  const { roles } = useRoles();
  const owner = !!user && (roles[user.id] ?? []).includes("owner");
  const { pedidos, recarregar } = usePedidosChance(owner);
  const painelEm = recebidoEm ? new Date(recebidoEm).getTime() : 0;
  // pedido do owner mais novo que o último envio do bot: mostra o que ele escolheu
  const pedidoDe = (id: string) => {
    const p = pedidos[id];
    return p ? { ...p, valendo: p.em > painelEm - 60_000 } : undefined;
  };
  const d = normalizar(bruto, (id, padrao) => {
    const p = pedidoDe(id);
    return p?.valendo && p.status !== "erro" ? p.chance : padrao;
  });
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

      <Podio pessoas={d.placar} historico={historico} />
      <Muro gente={placar} />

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
              <div className="gp-av-grid gs-gente">
                {participantes.map((p) => (
                  <div key={p.id} className="pessoa">
                    <Nome nome={p.nome} id={p.id} sub={`${p.wins} vitória${p.wins === 1 ? "" : "s"}${p.odds ? ` · ${Math.round(p.odds * 100)}%` : p.chance && p.chance !== 1 ? ` · ${rotuloChance(p.chance)}` : ""}`} />
                    <span style={{ marginLeft: "auto" }}><Pill tom={TOM[p.situacao]}>{ROTULO_AGORA[p.situacao] ?? p.situacao}</Pill></span>
                  </div>
                ))}
              </div>
            ) : <Vazio texto="Ninguém neste filtro." />}
          </div>
        </Card>
      ) : null}

      <section className="gs-placar">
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
                      <td className="c">{owner && idFoto(p.id) ? <EditorChance pessoa={p} pedido={pedidoDe(p.id)} onSalvo={recarregar} /> : <span className={`gs-peso c${Math.max(0, Math.min(3, p.chance ?? 1))}`}>{rotuloChance(p.chance ?? 1)}</span>}</td>
                      <td className="c"><Pill tom={TOM[p.agora] ?? "roxo"}>{ROTULO_AGORA[p.agora] ?? p.agora}</Pill></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <Vazio texto="Ninguém neste filtro." />}
        </Card>
      </section>

      <section className="gs-dupla">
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
