// Peças comuns dos painéis da staff (War, Sorteio, Formulários).
// Os dados chegam do bot pela tabela gold_painel (id = "war" | "sorteio" | "cadastro").
import { createContext, useContext, useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { AlertTriangle, Download, Search, ShieldAlert, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { useRoles, type AppRole } from "@/hooks/use-roles";

const STAFF: AppRole[] = ["owner", "admin", "gm", "mod"];

export const fmt = (n: number) => Math.round(Number(n) || 0).toLocaleString("pt-BR");
export const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);
export const igual = (a: string, b: string) => String(a ?? "").trim().toLowerCase() === String(b ?? "").trim().toLowerCase();
export const contem = (texto: string, termo: string) => !termo.trim() || String(texto ?? "").toLowerCase().includes(termo.trim().toLowerCase());

export function iniciais(nome: string) {
  const bruto = String(nome ?? "");
  const latino = bruto.replace(/[^A-Za-zÀ-ÿ0-9\s]/g, " ").trim();
  const limpo = latino || bruto.replace(/[^\p{L}\p{N}\s]/gu, " ").trim();
  const partes = limpo.split(/\s+/).filter(Boolean);
  const primeira = (t?: string) => (t ? Array.from(t)[0] : "");
  return ((primeira(partes[0]) || "?") + primeira(partes[1])).toUpperCase();
}

/* ---------- dados ao vivo ---------- */
export function usePainel<T>(id: string, ativo: boolean) {
  const [dados, setDados] = useState<T | null>(null);
  const [recebidoEm, setRecebidoEm] = useState("");
  const [carregado, setCarregado] = useState(false);
  useEffect(() => {
    if (!ativo) return;
    let vivo = true;
    const ler = async () => {
      const { data } = await supabase.from("gold_painel" as never).select("dados,atualizado_em").eq("id", id).maybeSingle();
      if (!vivo) return;
      const linha = data as { dados: T; atualizado_em: string } | null;
      setDados(linha?.dados ?? null);
      setRecebidoEm(linha?.atualizado_em ?? "");
      setCarregado(true);
    };
    ler();
    const canal = supabase
      .channel(`painel-${id}-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "gold_painel", filter: `id=eq.${id}` }, () => ler())
      .subscribe();
    const relogio = setInterval(ler, 3 * 60 * 1000);
    return () => {
      vivo = false;
      clearInterval(relogio);
      supabase.removeChannel(canal);
    };
  }, [id, ativo]);
  return { dados, recebidoEm, carregado };
}

export function useStaff() {
  const { user } = useAuth();
  const { roles, loaded } = useRoles();
  return { loaded, staff: !!user && (roles[user.id] ?? []).some((r) => STAFF.includes(r)) };
}

/* ---------- fotos do Discord ---------- */
const Fotos = createContext<Record<string, string>>({});
export const FotosProvider = Fotos.Provider;
const fotoOk = (u?: string) => !!u && /^https:\/\/(cdn|media)\.discordapp\.(com|net)\//.test(u);

export function Avatar({ nome, id, tamanho = 28 }: { nome: string; id?: string; tamanho?: number }) {
  const fotos = useContext(Fotos);
  const foto = (id && fotos[`id:${id}`]) || fotos[`nome:${String(nome ?? "").trim().toLowerCase()}`];
  const [falhou, setFalhou] = useState(false);
  return (
    <span className="av" style={{ width: tamanho, height: tamanho, fontSize: Math.round(tamanho * 0.38) }}>
      {fotoOk(foto) && !falhou ? <img src={foto} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setFalhou(true)} /> : iniciais(nome)}
    </span>
  );
}

export function Nome({ nome, sub, id }: { nome: string; sub?: string; id?: string }) {
  return (
    <span className="gp-nome">
      <Avatar nome={nome} id={id} />
      <span className="tx">
        <strong>{nome || "—"}</strong>
        {sub ? <small>{sub}</small> : null}
      </span>
    </span>
  );
}

/* ---------- moldura da página ---------- */
export function Pagina({
  titulo, destaque, eyebrow, sub, acento = "#e5b54a", recebidoEm, meta, filtros, aviso, carregado, temDados, children,
}: {
  titulo: string; destaque: string; eyebrow: string; sub?: string; acento?: string; recebidoEm: string;
  meta?: { rotulo: string; valor: string }[]; filtros?: ReactNode; aviso?: ReactNode; carregado: boolean; temDados: boolean; children?: ReactNode;
}) {
  const { loaded, staff } = useStaff();
  if (!loaded) return <div className="gp"><style>{PAINEL_CSS}</style><div className="gp-vazio">Carregando…</div></div>;
  if (!staff) {
    return (
      <div className="gp">
        <style>{PAINEL_CSS}</style>
        <div className="gp-aviso"><ShieldAlert size={18} /> Este painel é só para a staff do clã (owner, admin, GM e mod).</div>
      </div>
    );
  }
  const recebido = recebidoEm
    ? new Date(recebidoEm).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })
    : "—";
  const minutos = recebidoEm ? (Date.now() - new Date(recebidoEm).getTime()) / 60000 : Infinity;
  return (
    <div className="gp" style={{ "--gp-acc": acento } as CSSProperties}>
      <style>{PAINEL_CSS}</style>
      <header className="gp-hdr">
        <svg className="gp-banner" viewBox="0 0 1460 150" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <defs>
            <linearGradient id={`bg-${destaque}`} x1="0" x2="1" y1="0" y2="1">
              <stop offset="0" stopColor={acento} stopOpacity=".18" />
              <stop offset=".5" stopColor="#0d0f16" />
              <stop offset="1" stopColor="#0a0b10" />
            </linearGradient>
            <radialGradient id={`lua-${destaque}`} cx=".5" cy=".5" r=".5">
              <stop offset="0" stopColor="#fff3d6" />
              <stop offset=".55" stopColor={acento} stopOpacity=".4" />
              <stop offset="1" stopColor={acento} stopOpacity="0" />
            </radialGradient>
            <linearGradient id={`fade-${destaque}`} x1="0" x2="1">
              <stop offset="0" stopColor="#0a0b10" stopOpacity=".92" />
              <stop offset=".45" stopColor="#0a0b10" stopOpacity=".35" />
              <stop offset="1" stopColor="#0a0b10" stopOpacity=".55" />
            </linearGradient>
          </defs>
          <rect width="1460" height="150" fill={`url(#bg-${destaque})`} />
          <circle cx="1040" cy="56" r="70" fill={`url(#lua-${destaque})`} opacity=".55" />
          <circle cx="1040" cy="56" r="22" fill="#fff3d6" opacity=".55" />
          <path d="M520 150 L640 70 L700 105 L790 40 L880 110 L960 62 L1060 120 L1150 56 L1250 118 L1340 74 L1460 128 L1460 150 Z" fill="#151925" />
          <path d="M420 150 L560 96 L650 130 L760 84 L860 138 L980 92 L1100 140 L1220 100 L1340 140 L1460 110 L1460 150 Z" fill="#10131b" />
          <path d="M760 118 C 820 70, 880 130, 940 88 S 1040 40, 1110 78 S 1200 120, 1260 70" fill="none" stroke={acento} strokeWidth="3" strokeLinecap="round" opacity=".6" />
          <rect width="1460" height="150" fill={`url(#fade-${destaque})`} />
        </svg>
        <div className="gp-brand">
          <div className="gp-logo" aria-hidden="true">
            <svg viewBox="0 0 40 40" width="26" height="26">
              <path d="M20 3 L35 11.5 L35 28.5 L20 37 L5 28.5 L5 11.5 Z" fill="none" stroke="#1a1204" strokeWidth="2.4" />
              <text x="20" y="26" textAnchor="middle" fontSize="15" fontWeight="900" fill="#1a1204" fontFamily="Georgia,serif">U</text>
            </svg>
          </div>
          <div>
            <p className="gp-eyebrow">{eyebrow}</p>
            <h1>{titulo} <span>{destaque}</span></h1>
            {sub ? <p className="gp-sub">{sub}</p> : null}
          </div>
        </div>
        <dl className="gp-meta">
          {(meta ?? []).map((m) => (
            <div key={m.rotulo}><dt>{m.rotulo}</dt><dd title={m.valor}>{m.valor || "—"}</dd></div>
          ))}
          <div>
            <dt><span className={`gp-dot ${minutos <= 8 ? "" : "off"}`} />Sincronizado</dt>
            <dd>{recebido}</dd>
          </div>
        </dl>
      </header>
      {filtros ? <div className="gp-toolbar">{filtros}</div> : null}
      {!carregado ? (
        <div className="gp-body"><div className="gp-kpis">{Array.from({ length: 4 }, (_, i) => <div key={i} className="gp-card gp-skel" />)}</div></div>
      ) : !temDados ? (
        <div className="gp-aviso">
          <AlertTriangle size={18} />
          {aviso ?? "Ainda não chegou nenhum dado do bot. Reinicie o bot (iniciar.bat) e espere uns 2 minutos."}
        </div>
      ) : (
        <div className="gp-body">{children}</div>
      )}
    </div>
  );
}

/* ---------- peças ---------- */
export function Card({ icone, titulo, meta, children, className = "" }: { icone: ReactNode; titulo: string; meta?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <div className={`gp-card ${className}`}>
      <div className="gp-card-h">
        <span className="ic">{icone}</span>
        <h2>{titulo}</h2>
        {meta ? <span className="meta">{meta}</span> : null}
      </div>
      <div className="gp-card-b">{children}</div>
    </div>
  );
}

export function Kpi({ icone, cor, rotulo, valor, chip, barra, rodape, destaque }: {
  icone: ReactNode; cor: string; rotulo: string; valor: ReactNode; chip?: string; barra?: number; rodape: ReactNode; destaque?: boolean;
}) {
  return (
    <div className={`gp-card gp-kpi ${destaque ? "destaque" : ""}`} style={{ "--k": cor } as CSSProperties}>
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

export function Seg({ rotulo, opcoes, valor, onChange }: { rotulo: string; opcoes: string[]; valor: string; onChange: (v: string) => void }) {
  return (
    <div className="gp-field">
      <span>{rotulo}</span>
      <div className="gp-seg" role="tablist">
        {opcoes.map((o) => (
          <button key={o} type="button" role="tab" aria-selected={o === valor} className={o === valor ? "on" : ""} onClick={() => onChange(o)}>{o}</button>
        ))}
      </div>
    </div>
  );
}

export function Busca({ valor, onChange, placeholder }: { valor: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <label className="gp-search">
      <Search size={15} />
      <input value={valor} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} />
      {valor ? <button type="button" className="gp-x" aria-label="Limpar busca" onClick={() => onChange("")}><X size={13} /></button> : null}
    </label>
  );
}

export function Escolha({ rotulo, opcoes, valor, onChange }: { rotulo: string; opcoes: string[]; valor: string; onChange: (v: string) => void }) {
  return (
    <label className="gp-field">
      <span>{rotulo}</span>
      <select value={valor} onChange={(e) => onChange(e.target.value)}>
        {opcoes.map((c) => <option key={c} value={c}>{c}</option>)}
      </select>
    </label>
  );
}

export function Limpar({ visivel, onClick }: { visivel: boolean; onClick: () => void }) {
  if (!visivel) return null;
  return <button type="button" className="gp-btn gp-limpar" onClick={onClick}><X size={13} /> Limpar filtros</button>;
}

export function InfoFiltro({ mostrando, total, rotulo }: { mostrando: number; total: number; rotulo: string }) {
  return <div className="gp-filtro-info">Mostrando <b>{mostrando}</b> de {total} {rotulo} · os números abaixo seguem o filtro</div>;
}

export function Vazio({ texto }: { texto: string }) {
  return <div className="gp-vazio">{texto}</div>;
}

export function Pill({ tom, children }: { tom: "ok" | "no" | "warn" | "gold" | "blue" | "roxo"; children: ReactNode }) {
  return <span className={`gp-pill ${tom}`}>{children}</span>;
}

export function BotaoCsv({ nome, linhas }: { nome: string; linhas: (string | number)[][] }) {
  const baixar = () => {
    const csv = linhas.map((l) => l.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(";")).join("\n");
    const url = URL.createObjectURL(new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `${nome}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };
  return <button type="button" className="gp-btn" onClick={baixar}><Download size={13} /> CSV</button>;
}

/** Barras agrupadas por categoria. series: [{ nome, cor, valores }] */
export function Barras({ rotulos, sub, series, altura = 190 }: { rotulos: string[]; sub?: string[]; series: { nome: string; cor: string; valores: number[] }[]; altura?: number }) {
  if (!rotulos.length) return <Vazio texto="Sem dados ainda." />;
  const max = Math.max(1, ...series.flatMap((s) => s.valores));
  const passo = max <= 10 ? 1 : max <= 50 ? 5 : max <= 200 ? 25 : 100;
  const topo = Math.ceil(max / passo) * passo;
  return (
    <div className="gp-chart">
      <div className="area" style={{ height: altura }}>
        {[1, 0.5, 0].map((f) => <div key={f} className="grid" style={{ bottom: `${f * 100}%` }}><span>{fmt(topo * f)}</span></div>)}
        <div className="cols">
          {rotulos.map((r, i) => (
            <div key={`${r}-${i}`} className="col" title={`${r}: ${series.map((s) => `${s.nome} ${fmt(s.valores[i])}`).join(" · ")}`}>
              <span className="v num">{series.length === 1 ? fmt(series[0].valores[i]) : ""}</span>
              <div className="pair">
                {series.map((s) => <div key={s.nome} className="bx" style={{ height: `${(s.valores[i] / topo) * 100}%`, background: s.cor }} />)}
              </div>
            </div>
          ))}
        </div>
      </div>
      <div className="dias">{rotulos.map((r, i) => <div key={`${r}-${i}`}><b>{r}</b>{sub?.[i] ?? ""}</div>)}</div>
      {series.length > 1 ? (
        <div className="leg">{series.map((s) => <span key={s.nome}><i style={{ background: s.cor }} />{s.nome}</span>)}</div>
      ) : null}
    </div>
  );
}

/** Lista de barras horizontais (ex.: por clã, por classe). */
export function BarrasH({ itens, cor = "var(--gp-acc)" }: { itens: { rotulo: string; valor: number; extra?: string }[]; cor?: string }) {
  if (!itens.length) return <Vazio texto="Sem dados neste filtro." />;
  const max = Math.max(1, ...itens.map((i) => i.valor));
  return (
    <ul className="gp-cargos">
      {itens.map((i) => (
        <li key={i.rotulo}>
          <div className="linha"><strong>{i.rotulo}</strong><span className="num">{i.extra ?? fmt(i.valor)}</span></div>
          <div className="gp-bar fina"><i style={{ width: `${(i.valor / max) * 100}%`, background: cor }} /></div>
        </li>
      ))}
    </ul>
  );
}

export const PAINEL_CSS = `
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
.gp-chips{display:inline-flex;align-items:center;gap:6px}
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
@container (max-width:640px){.gp-kpis{grid-template-columns:1fr 1fr}.gp-kpis>:first-child{grid-column:span 2}.gp-row-a,.gp-row-b{grid-template-columns:1fr}.gp-row-a>:first-child,.gp-row-b>:first-child{grid-column:auto}.gp-hdr,.gp-toolbar,.gp-body{padding-left:16px;padding-right:16px}.gp-hdr h1{font-size:22px}.gp-hdr h1 span{display:block;margin:4px 0 0}}

/* extras dos painéis War / Sorteio / Formulários */
.gp{--gp-acc:#e5b54a}
.gp-x{display:grid;place-items:center;width:20px;height:20px;border:0;border-radius:6px;background:var(--gp-s3);color:var(--gp-mut);cursor:pointer}
.gp-chart .bx{flex:1;border-radius:5px 5px 2px 2px;min-height:2px;opacity:.95}
.gp-chart .leg i{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:6px;vertical-align:-1px}
.gp-av-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px}
.gp-av-grid .pessoa{display:flex;align-items:center;gap:8px;padding:8px 10px;border-radius:10px;background:var(--gp-s2);border:1px solid var(--gp-line);min-width:0}
.gp-av-grid .pessoa .gp-nome{max-width:100%}
.gp-foco{display:grid;gap:14px;grid-template-columns:1.3fr 1fr}
.gp-foco h3{margin:6px 0 4px;font-size:20px;font-weight:700}
.gp-foco p{margin:0;color:var(--gp-mut)}
.gp-cont{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}
.gp-cont div{padding:12px;border-radius:10px;background:var(--gp-s2);border:1px solid var(--gp-line);text-align:center}
.gp-cont b{display:block;font-size:22px;font-weight:750;color:var(--gp-acc);font-variant-numeric:tabular-nums}
.gp-cont span{font-size:10.5px;letter-spacing:.1em;text-transform:uppercase;color:var(--gp-mut)}
.gp-hist{list-style:none;margin:0;padding:0;display:grid;gap:8px}
.gp-hist li{display:grid;grid-template-columns:1fr auto;gap:4px 12px;padding:10px 12px;border-radius:10px;background:var(--gp-s2);border:1px solid var(--gp-line)}
.gp-hist strong{font-size:13px}
.gp-hist small{color:var(--gp-mut);font-size:11px}
.gp-hist .quem{grid-column:1/-1;display:flex;flex-wrap:wrap;gap:6px 14px}
.gp-row-2{display:grid;gap:16px;grid-template-columns:1fr 1fr}
.gp-row-3{display:grid;gap:16px;grid-template-columns:1.2fr 1fr 1fr}
@container (max-width:1180px){.gp-row-3{grid-template-columns:1fr 1fr}.gp-row-3>:first-child{grid-column:span 2}}
.gp-kpis.k4{grid-template-columns:1.3fr repeat(3,1fr)}
@container (max-width:1180px){.gp-kpis.k4{grid-template-columns:1fr 1fr}.gp-kpis.k4>:first-child{grid-column:auto}}
@container (max-width:860px){.gp-row-2,.gp-foco{grid-template-columns:1fr}}
@container (max-width:640px){.gp-row-3{grid-template-columns:1fr}.gp-row-3>:first-child{grid-column:auto}.gp-cont{grid-template-columns:1fr 1fr}}
`;
