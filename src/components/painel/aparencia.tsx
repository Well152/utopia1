// Aparência dos painéis da staff: banner temático, cor de destaque e logo.
// A configuração fica na tabela painel_config (uma linha por painel) e vale para toda a staff.
import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Check, ImagePlus, Link2, Palette, RotateCcw, Settings2, Trash2, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";

export type Tema = "ouro" | "war" | "sorteio" | "pergaminho" | "montanhas" | "aurora";
export type Aparencia = {
  cor?: string;
  logo?: string; // data URL ou https
  tema?: Tema;
  bannerImg?: string; // data URL ou https
  escurecer?: number; // 0–85 (%)
};

export const TEMAS: { id: Tema; nome: string }[] = [
  { id: "ouro", nome: "Tesouro" },
  { id: "war", nome: "Campo de batalha" },
  { id: "sorteio", nome: "Festa" },
  { id: "pergaminho", nome: "Pergaminho" },
  { id: "montanhas", nome: "Montanhas" },
  { id: "aurora", nome: "Aurora" },
];
const CORES = ["#e5b54a", "#ef7f7a", "#a48bf6", "#7ca6ff", "#4fc995", "#f0a94a", "#ec5fa0", "#38bdf8"];

const imagemOk = (u?: string) => !!u && (/^data:image\/(png|jpe?g|webp|gif);base64,/.test(u) || /^https:\/\/[^\s"'<>]+$/.test(u));
const corOk = (c?: string) => !!c && /^#[0-9a-f]{6}$/i.test(c);

/* ---------- dados ---------- */
export function usePainelConfig(id: string, ativo: boolean) {
  const [config, setConfig] = useState<Aparencia>({});
  const [info, setInfo] = useState<{ em: string } | null>(null);
  useEffect(() => {
    if (!ativo) return;
    let vivo = true;
    const ler = async () => {
      const { data } = await supabase.from("painel_config" as never).select("config,atualizado_em").eq("id", id).maybeSingle();
      if (!vivo) return;
      const linha = data as { config: Aparencia; atualizado_em: string } | null;
      setConfig(linha?.config ?? {});
      setInfo(linha ? { em: linha.atualizado_em } : null);
    };
    ler();
    const canal = supabase
      .channel(`painel-config-${id}-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "painel_config", filter: `id=eq.${id}` }, () => ler())
      .subscribe();
    return () => {
      vivo = false;
      supabase.removeChannel(canal);
    };
  }, [id, ativo]);
  return { config, setConfig, info };
}

/** Reduz a imagem no navegador antes de salvar (economiza a cota do Supabase). */
async function reduzir(arquivo: File, largura: number, altura: number, modo: "cobrir" | "caber", tipo: string, qualidade: number) {
  const url = URL.createObjectURL(arquivo);
  try {
    const img = await new Promise<HTMLImageElement>((ok, erro) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = () => erro(new Error("Não consegui abrir essa imagem."));
      i.src = url;
    });
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Navegador sem suporte a imagem.");
    if (modo === "cobrir") {
      canvas.width = largura;
      canvas.height = altura;
      const escala = Math.max(largura / img.width, altura / img.height);
      const w = img.width * escala, h = img.height * escala;
      ctx.drawImage(img, (largura - w) / 2, (altura - h) / 2, w, h);
    } else {
      const escala = Math.min(1, largura / img.width, altura / img.height);
      canvas.width = Math.round(img.width * escala);
      canvas.height = Math.round(img.height * escala);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    }
    let q = qualidade;
    let saida = canvas.toDataURL(tipo, q);
    while (saida.length > 280_000 && q > 0.45) {
      q -= 0.1;
      saida = canvas.toDataURL(tipo, q);
    }
    if (saida.length > 380_000) throw new Error("Imagem muito pesada. Tente uma menor.");
    return saida;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/* ---------- arte dos banners ---------- */
export function BannerArte({ tema, cor, className }: { tema: Tema; cor: string; className?: string }) {
  const uid = useId().replace(/:/g, "");
  const g = (n: string) => `${n}-${uid}`;
  const fundo = (
    <defs>
      <linearGradient id={g("bg")} x1="0" x2="1" y1="0" y2="1">
        <stop offset="0" stopColor={cor} stopOpacity=".22" />
        <stop offset=".45" stopColor="#0e1018" />
        <stop offset="1" stopColor="#090a0f" />
      </linearGradient>
      <radialGradient id={g("brilho")} cx=".5" cy=".5" r=".5">
        <stop offset="0" stopColor="#fff6dc" stopOpacity=".95" />
        <stop offset=".5" stopColor={cor} stopOpacity=".45" />
        <stop offset="1" stopColor={cor} stopOpacity="0" />
      </radialGradient>
      <linearGradient id={g("metal")} x1="0" x2="1">
        <stop offset="0" stopColor={cor} stopOpacity=".55" />
        <stop offset=".5" stopColor="#fff3d0" />
        <stop offset="1" stopColor={cor} stopOpacity=".55" />
      </linearGradient>
      <linearGradient id={g("fade")} x1="0" x2="1">
        <stop offset="0" stopColor="#090a0f" stopOpacity=".95" />
        <stop offset=".42" stopColor="#090a0f" stopOpacity=".4" />
        <stop offset="1" stopColor="#090a0f" stopOpacity=".2" />
      </linearGradient>
      <pattern id={g("grade")} width="28" height="28" patternUnits="userSpaceOnUse">
        <path d="M28 0H0V28" fill="none" stroke={cor} strokeOpacity=".09" strokeWidth="1" />
      </pattern>
    </defs>
  );
  const montes = (
    <>
      <path d="M560 160 L680 78 L740 112 L830 46 L920 118 L1000 70 L1100 128 L1190 62 L1290 126 L1380 82 L1460 120 L1460 160 Z" fill="#141824" />
      <path d="M460 160 L600 104 L690 138 L800 92 L900 146 L1020 100 L1140 148 L1260 108 L1380 148 L1460 118 L1460 160 Z" fill="#0f121a" />
    </>
  );
  let arte: ReactNode = null;
  if (tema === "ouro") {
    const moeda = (x: number, y: number, r: number, o = 1) => (
      <g key={`${x}-${y}`} opacity={o}>
        <ellipse cx={x} cy={y} rx={r} ry={r * 0.32} fill={cor} />
        <ellipse cx={x} cy={y - 3} rx={r} ry={r * 0.32} fill={`url(#${g("metal")})`} />
      </g>
    );
    arte = (
      <>
        <circle cx="1120" cy="70" r="120" fill={`url(#${g("brilho")})`} opacity=".5" />
        {[0, 1, 2, 3, 4, 5].map((i) => moeda(1010, 140 - i * 9, 34))}
        {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => moeda(1100, 142 - i * 9, 38))}
        {[0, 1, 2, 3].map((i) => moeda(1185, 144 - i * 9, 30))}
        {[0, 1, 2, 3, 4, 5, 6].map((i) => moeda(1270, 146 - i * 9, 34, 0.85))}
        {[[880, 40], [940, 96], [1330, 34], [1390, 92], [780, 70], [1220, 24]].map(([x, y], i) => (
          <path key={i} d={`M${x} ${y - 9} L${x + 2.5} ${y - 2.5} L${x + 9} ${y} L${x + 2.5} ${y + 2.5} L${x} ${y + 9} L${x - 2.5} ${y + 2.5} L${x - 9} ${y} L${x - 2.5} ${y - 2.5} Z`} fill="#fff3d0" opacity=".75" />
        ))}
      </>
    );
  } else if (tema === "war") {
    arte = (
      <>
        {montes}
        <circle cx="1110" cy="78" r="110" fill={`url(#${g("brilho")})`} opacity=".4" />
        <g transform="translate(1110 82)" stroke={`url(#${g("metal")})`} strokeLinecap="round" fill="none">
          <g transform="rotate(40)"><path d="M0 -92 L0 52" strokeWidth="7" /><path d="M-20 52 L20 52" strokeWidth="6" /><path d="M0 52 L0 78" strokeWidth="8" /></g>
          <g transform="rotate(-40)"><path d="M0 -92 L0 52" strokeWidth="7" /><path d="M-20 52 L20 52" strokeWidth="6" /><path d="M0 52 L0 78" strokeWidth="8" /></g>
        </g>
        {Array.from({ length: 26 }, (_, i) => (
          <circle key={i} cx={700 + ((i * 97) % 760)} cy={20 + ((i * 53) % 120)} r={1 + (i % 3)} fill={i % 2 ? cor : "#ffd9a8"} opacity={0.35 + (i % 4) * 0.15} />
        ))}
        <path d="M640 150 L760 20" stroke={cor} strokeOpacity=".25" strokeWidth="2" />
        <path d="M1360 150 L1440 40" stroke={cor} strokeOpacity=".25" strokeWidth="2" />
      </>
    );
  } else if (tema === "sorteio") {
    const cores = [cor, "#f3d38a", "#7ca6ff", "#ef7f7a", "#4fc995", "#ffffff"];
    arte = (
      <>
        <circle cx="1120" cy="80" r="120" fill={`url(#${g("brilho")})`} opacity=".45" />
        <g transform="translate(1060 54)">
          <rect x="0" y="34" width="120" height="78" rx="8" fill={cor} opacity=".9" />
          <rect x="-8" y="16" width="136" height="26" rx="6" fill={cor} />
          <rect x="50" y="16" width="20" height="96" fill="#fff3d0" opacity=".85" />
          <path d="M60 16 C 30 -14, 6 6, 26 16 Z M60 16 C 90 -14, 114 6, 94 16 Z" fill="#fff3d0" opacity=".9" />
        </g>
        {Array.from({ length: 46 }, (_, i) => {
          const x = 640 + ((i * 131) % 820), y = 8 + ((i * 71) % 138);
          return <rect key={i} x={x} y={y} width={i % 3 ? 7 : 4} height={i % 3 ? 3 : 9} rx="1" fill={cores[i % cores.length]} opacity=".75" transform={`rotate(${(i * 37) % 180} ${x} ${y})`} />;
        })}
      </>
    );
  } else if (tema === "pergaminho") {
    arte = (
      <>
        <rect x="560" width="900" height="160" fill={`url(#${g("grade")})`} />
        <circle cx="1130" cy="70" r="110" fill={`url(#${g("brilho")})`} opacity=".35" />
        <g transform="translate(1040 22) rotate(-6)">
          <rect x="0" y="0" width="150" height="118" rx="10" fill="#151a26" stroke={cor} strokeOpacity=".6" />
          {[24, 44, 64, 84].map((y) => <rect key={y} x="22" y={y} width={y === 24 ? 70 : 106} height="7" rx="3.5" fill={y === 24 ? cor : "#2c3446"} />)}
          <circle cx="126" cy="98" r="12" fill="none" stroke={cor} strokeWidth="3" />
          <path d="M120 98 l4 4 l8 -9" stroke={cor} strokeWidth="3" fill="none" strokeLinecap="round" />
        </g>
        <g transform="translate(1220 44) rotate(8)" opacity=".7">
          <rect x="0" y="0" width="110" height="88" rx="9" fill="#121620" stroke={cor} strokeOpacity=".35" />
          {[20, 38, 56].map((y) => <rect key={y} x="16" y={y} width="78" height="6" rx="3" fill="#262d3d" />)}
        </g>
      </>
    );
  } else if (tema === "aurora") {
    arte = (
      <>
        {[0, 1, 2].map((i) => (
          <path key={i} d={`M${520 + i * 40} 160 C ${760 + i * 30} ${20 + i * 20}, ${980 - i * 40} ${150 - i * 10}, ${1460} ${30 + i * 26}`}
            fill="none" stroke={i === 1 ? "#7ca6ff" : cor} strokeOpacity={0.5 - i * 0.12} strokeWidth={40 - i * 10} strokeLinecap="round" />
        ))}
        {Array.from({ length: 30 }, (_, i) => <circle key={i} cx={600 + ((i * 113) % 860)} cy={6 + ((i * 41) % 90)} r={i % 5 ? 1 : 1.8} fill="#fff" opacity=".6" />)}
      </>
    );
  } else {
    arte = (
      <>
        <circle cx="1040" cy="56" r="74" fill={`url(#${g("brilho")})`} opacity=".55" />
        <circle cx="1040" cy="56" r="22" fill="#fff3d6" opacity=".6" />
        {montes}
        <path d="M760 118 C 820 70, 880 130, 940 88 S 1040 40, 1110 78 S 1200 120, 1260 70" fill="none" stroke={`url(#${g("metal")})`} strokeWidth="3.5" strokeLinecap="round" opacity=".75" />
      </>
    );
  }
  return (
    <svg className={className} viewBox="0 0 1460 160" preserveAspectRatio="xMaxYMid slice" aria-hidden="true">
      {fundo}
      <rect width="1460" height="160" fill={`url(#${g("bg")})`} />
      {arte}
      <rect width="1460" height="160" fill={`url(#${g("fade")})`} />
    </svg>
  );
}

/* ---------- cabeçalho com engrenagem ---------- */
export function Cabecalho({
  id, titulo, destaque, eyebrow, sub, temaPadrao, corPadrao, meta, aparencia, onAparencia,
}: {
  id: string; titulo: string; destaque: string; eyebrow: string; sub?: string; temaPadrao: Tema; corPadrao: string;
  meta: ReactNode; aparencia: Aparencia; onAparencia: (a: Aparencia) => void;
}) {
  const [aberto, setAberto] = useState(false);
  const cor = corOk(aparencia.cor) ? aparencia.cor! : corPadrao;
  const tema = aparencia.tema ?? temaPadrao;
  const escurecer = Math.max(0, Math.min(85, aparencia.escurecer ?? 35)) / 100;
  return (
    <header className="gp-hdr" style={{ "--gp-hdr-cor": cor } as CSSProperties}>
      {imagemOk(aparencia.bannerImg) ? (
        <>
          <img className="gp-banner gp-banner-img" src={aparencia.bannerImg} alt="" referrerPolicy="no-referrer" />
          <div className="gp-banner" style={{ background: `linear-gradient(90deg, rgba(9,10,15,${Math.min(0.95, escurecer + 0.35)}), rgba(9,10,15,${escurecer * 0.6}))` }} />
        </>
      ) : (
        <BannerArte className="gp-banner" tema={tema} cor={cor} />
      )}
      <div className="gp-brand">
        <div className={`gp-logo ${imagemOk(aparencia.logo) ? "img" : ""}`} aria-hidden="true">
          {imagemOk(aparencia.logo) ? (
            <img src={aparencia.logo} alt="" referrerPolicy="no-referrer" />
          ) : (
            <svg viewBox="0 0 40 40" width="26" height="26">
              <path d="M20 3 L35 11.5 L35 28.5 L20 37 L5 28.5 L5 11.5 Z" fill="none" stroke="#1a1204" strokeWidth="2.4" />
              <text x="20" y="26" textAnchor="middle" fontSize="15" fontWeight="900" fill="#1a1204" fontFamily="Georgia,serif">U</text>
            </svg>
          )}
        </div>
        <div>
          <p className="gp-eyebrow">{eyebrow}</p>
          <h1>{titulo} <span>{destaque}</span></h1>
          {sub ? <p className="gp-sub">{sub}</p> : null}
        </div>
      </div>
      <div className="gp-hdr-dir">
        {meta}
        <button type="button" className="gp-engrenagem" onClick={() => setAberto(true)} title="Aparência do painel">
          <Settings2 size={16} /> <span>Aparência</span>
        </button>
      </div>
      {aberto ? (
        <ConfigPainel id={id} atual={aparencia} temaPadrao={temaPadrao} corPadrao={corPadrao}
          onPrevia={onAparencia} onFechar={() => setAberto(false)} />
      ) : null}
    </header>
  );
}

/* ---------- painel de configuração ---------- */
function ConfigPainel({ id, atual, temaPadrao, corPadrao, onPrevia, onFechar }: {
  id: string; atual: Aparencia; temaPadrao: Tema; corPadrao: string; onPrevia: (a: Aparencia) => void; onFechar: () => void;
}) {
  const { user } = useAuth();
  const original = useRef(atual);
  const [rascunho, setRascunho] = useState<Aparencia>(atual);
  const [linkLogo, setLinkLogo] = useState("");
  const [linkBanner, setLinkBanner] = useState("");
  const [estado, setEstado] = useState<{ tipo: "ok" | "erro" | "info"; texto: string } | null>(null);
  const [salvando, setSalvando] = useState(false);
  const cor = corOk(rascunho.cor) ? rascunho.cor! : corPadrao;

  const ultimo = useRef<Aparencia>(atual);
  const mudar = (parcial: Partial<Aparencia>) => {
    const novo = { ...ultimo.current, ...parcial };
    for (const k of Object.keys(novo) as (keyof Aparencia)[]) if (novo[k] === undefined || novo[k] === "") delete novo[k];
    ultimo.current = novo;
    setRascunho(novo);
    onPrevia(novo); // prévia ao vivo no cabeçalho
  };
  const cancelar = () => {
    onPrevia(original.current);
    onFechar();
  };
  const enviar = async (arquivo: File | undefined, alvo: "logo" | "bannerImg") => {
    if (!arquivo) return;
    setEstado({ tipo: "info", texto: "Preparando a imagem…" });
    try {
      const dado = alvo === "logo"
        ? await reduzir(arquivo, 160, 160, "cobrir", "image/png", 0.92).then((png) => (png.length > 120_000 ? reduzir(arquivo, 160, 160, "cobrir", "image/webp", 0.9) : png))
        : await reduzir(arquivo, 1460, 200, "cobrir", "image/jpeg", 0.82);
      mudar(alvo === "logo" ? { logo: dado } : { bannerImg: dado });
      setEstado({ tipo: "ok", texto: `Imagem pronta (${Math.round(dado.length / 1024)} KB). Clique em Salvar.` });
    } catch (e) {
      setEstado({ tipo: "erro", texto: e instanceof Error ? e.message : "Não deu para usar essa imagem." });
    }
  };
  const usarLink = (link: string, alvo: "logo" | "bannerImg") => {
    const l = link.trim();
    if (!/^https:\/\/[^\s"'<>]+$/.test(l)) {
      setEstado({ tipo: "erro", texto: "Cole um link que comece com https://" });
      return;
    }
    mudar(alvo === "logo" ? { logo: l } : { bannerImg: l });
    setEstado({ tipo: "ok", texto: "Link aplicado. Clique em Salvar." });
  };
  const salvar = async () => {
    setSalvando(true);
    setEstado(null);
    const { error } = await supabase.from("painel_config" as never).upsert(
      { id, config: rascunho, atualizado_em: new Date().toISOString(), atualizado_por: user?.id ?? null } as never,
      { onConflict: "id" },
    );
    setSalvando(false);
    if (error) {
      setEstado({ tipo: "erro", texto: `Não salvou: ${error.message}` });
      return;
    }
    original.current = rascunho;
    setEstado({ tipo: "ok", texto: "Salvo! Vale para toda a staff." });
    setTimeout(onFechar, 700);
  };

  if (typeof document === "undefined") return null;
  return createPortal(
    <div className="gp gp-solto">
    <div className="gp-cfg-fundo" onClick={cancelar}>
      <aside className="gp-cfg" role="dialog" aria-label="Aparência do painel" onClick={(e) => e.stopPropagation()}>
        <div className="gp-cfg-h">
          <Palette size={16} />
          <h2>Aparência do painel</h2>
          <button type="button" className="gp-x" onClick={cancelar} aria-label="Fechar"><X size={14} /></button>
        </div>
        <p className="gp-cfg-nota">As mudanças aparecem na hora como prévia. Só ficam valendo para toda a staff depois de <b>Salvar</b>.</p>

        <section>
          <h3>Cor de destaque</h3>
          <div className="gp-cfg-cores">
            {CORES.map((c) => (
              <button key={c} type="button" className={c.toLowerCase() === cor.toLowerCase() ? "on" : ""} style={{ background: c }} onClick={() => mudar({ cor: c })} aria-label={`Cor ${c}`}>
                {c.toLowerCase() === cor.toLowerCase() ? <Check size={13} /> : null}
              </button>
            ))}
            <label className="gp-cfg-picker" title="Escolher outra cor">
              <input type="color" value={cor} onChange={(e) => mudar({ cor: e.target.value })} />
              <span>{cor.toUpperCase()}</span>
            </label>
          </div>
        </section>

        <section>
          <h3>Logo</h3>
          <div className="gp-cfg-logo">
            <div className={`gp-logo ${imagemOk(rascunho.logo) ? "img" : ""}`} style={{ "--gp-hdr-cor": cor } as CSSProperties}>
              {imagemOk(rascunho.logo) ? <img src={rascunho.logo} alt="" referrerPolicy="no-referrer" /> : <span className="gp-cfg-u">U</span>}
            </div>
            <div className="gp-cfg-acoes">
              <label className="gp-btn"><ImagePlus size={13} /> Enviar imagem<input type="file" accept="image/*" hidden onChange={(e) => enviar(e.target.files?.[0], "logo")} /></label>
              {rascunho.logo ? <button type="button" className="gp-btn" onClick={() => mudar({ logo: undefined })}><Trash2 size={13} /> Usar o padrão</button> : null}
            </div>
          </div>
          <div className="gp-cfg-link">
            <Link2 size={13} />
            <input value={linkLogo} onChange={(e) => setLinkLogo(e.target.value)} placeholder="ou cole o link de uma imagem (https://…)" />
            <button type="button" className="gp-btn" onClick={() => usarLink(linkLogo, "logo")}>Usar</button>
          </div>
        </section>

        <section>
          <h3>Banner</h3>
          <div className="gp-cfg-temas">
            {TEMAS.map((t) => {
              const ativo = !rascunho.bannerImg && (rascunho.tema ?? temaPadrao) === t.id;
              return (
                <button key={t.id} type="button" className={ativo ? "on" : ""} onClick={() => mudar({ tema: t.id, bannerImg: undefined })}>
                  <BannerArte tema={t.id} cor={cor} />
                  <span>{t.nome}{t.id === temaPadrao ? " · padrão" : ""}</span>
                </button>
              );
            })}
          </div>
          <div className="gp-cfg-acoes" style={{ marginTop: 10 }}>
            <label className="gp-btn"><ImagePlus size={13} /> Enviar imagem de banner<input type="file" accept="image/*" hidden onChange={(e) => enviar(e.target.files?.[0], "bannerImg")} /></label>
            {rascunho.bannerImg ? <button type="button" className="gp-btn" onClick={() => mudar({ bannerImg: undefined })}><Trash2 size={13} /> Tirar imagem</button> : null}
          </div>
          <div className="gp-cfg-link">
            <Link2 size={13} />
            <input value={linkBanner} onChange={(e) => setLinkBanner(e.target.value)} placeholder="ou cole o link de uma imagem (https://…)" />
            <button type="button" className="gp-btn" onClick={() => usarLink(linkBanner, "bannerImg")}>Usar</button>
          </div>
          {rascunho.bannerImg ? (
            <label className="gp-cfg-slider">
              <span>Escurecer a imagem <b>{rascunho.escurecer ?? 35}%</b></span>
              <input type="range" min={0} max={85} step={5} value={rascunho.escurecer ?? 35} onChange={(e) => mudar({ escurecer: Number(e.target.value) })} />
            </label>
          ) : null}
          <p className="gp-cfg-dica">Tamanho ideal do banner: 1460 × 200 px. A imagem é reduzida automaticamente antes de salvar.</p>
        </section>

        {estado ? <div className={`gp-cfg-msg ${estado.tipo}`}>{estado.texto}</div> : null}

        <div className="gp-cfg-pe">
          <button type="button" className="gp-btn" onClick={() => mudar({ cor: undefined, logo: undefined, tema: undefined, bannerImg: undefined, escurecer: undefined })}>
            <RotateCcw size={13} /> Restaurar padrão
          </button>
          <span style={{ flex: 1 }} />
          <button type="button" className="gp-btn" onClick={cancelar}>Cancelar</button>
          <button type="button" className="gp-btn gp-btn-pri" onClick={salvar} disabled={salvando}>{salvando ? "Salvando…" : "Salvar"}</button>
        </div>
      </aside>
    </div>
    </div>,
    document.body,
  );
}

export const APARENCIA_CSS = `
.gp-hdr .gp-banner-img{object-fit:cover}
.gp-hdr-dir{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.gp-hdr .gp-logo{background:linear-gradient(145deg,color-mix(in oklab,var(--gp-hdr-cor,#e5b54a) 35%,#fff),var(--gp-hdr-cor,#e5b54a));box-shadow:0 8px 24px -8px color-mix(in oklab,var(--gp-hdr-cor,#e5b54a) 60%,transparent),inset 0 1px 0 #fff6}
.gp-logo.img{background:#0b0c11!important;border:2px solid var(--gp-hdr-cor,#e5b54a);overflow:hidden;padding:0}
.gp-logo.img img{width:100%;height:100%;object-fit:cover;display:block}
.gp-hdr .gp-eyebrow{color:var(--gp-hdr-cor,#e5b54a)}
.gp-hdr h1 span{background:linear-gradient(90deg,color-mix(in oklab,var(--gp-hdr-cor,#e5b54a) 45%,#fff),var(--gp-hdr-cor,#e5b54a))!important;-webkit-background-clip:text!important;background-clip:text!important;color:transparent!important}
.gp-hdr::after{background:linear-gradient(90deg,transparent,var(--gp-hdr-cor,#e5b54a),transparent)!important}
.gp-engrenagem{display:inline-flex;align-items:center;gap:6px;height:38px;padding:0 14px;border-radius:11px;border:1px solid var(--gp-line2);background:#0b0c11cc;color:var(--gp-txt);font-size:12.5px;cursor:pointer;backdrop-filter:blur(6px);transition:.15s}
.gp-engrenagem:hover{border-color:var(--gp-hdr-cor,#e5b54a);color:var(--gp-hdr-cor,#e5b54a)}

.gp.gp-solto{position:static;border:0;border-radius:0;background:none;box-shadow:none;overflow:visible;container-type:normal}
.gp-cfg-fundo{position:fixed;inset:0;z-index:2147483000;background:#05060acc;backdrop-filter:blur(3px);display:flex;justify-content:flex-end}
.gp-cfg{width:min(440px,100vw);height:100%;overflow:auto;background:#0f1118;border-left:1px solid var(--gp-line2);padding:20px 22px 24px;color:var(--gp-txt);box-shadow:-30px 0 60px -30px #000;animation:gpEntra .2s ease-out}
@keyframes gpEntra{from{transform:translateX(30px);opacity:0}}
.gp-cfg-h{display:flex;align-items:center;gap:10px;color:var(--gp-gold)}
.gp-cfg-h h2{margin:0;font-size:16px;color:var(--gp-txt)}
.gp-cfg-h .gp-x{margin-left:auto;width:28px;height:28px}
.gp-cfg-nota{margin:8px 0 4px;color:var(--gp-mut);font-size:12px}
.gp-cfg section{padding:16px 0;border-bottom:1px solid var(--gp-line)}
.gp-cfg h3{margin:0 0 10px;font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:var(--gp-mut)}
.gp-cfg-cores{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.gp-cfg-cores>button{width:30px;height:30px;border-radius:50%;border:2px solid transparent;cursor:pointer;display:grid;place-items:center;color:#111;box-shadow:inset 0 0 0 1px #0004}
.gp-cfg-cores>button.on{border-color:#fff}
.gp-cfg-picker{display:inline-flex;align-items:center;gap:8px;height:32px;padding:0 10px 0 4px;border-radius:999px;border:1px solid var(--gp-line2);background:var(--gp-bg);cursor:pointer;font-size:12px;font-variant-numeric:tabular-nums}
.gp-cfg-picker input{width:24px;height:24px;border:0;padding:0;background:none;cursor:pointer}
.gp-cfg-logo{display:flex;align-items:center;gap:14px}
.gp-cfg-logo .gp-logo{width:56px;height:56px;border-radius:14px;display:grid;place-items:center;background:linear-gradient(145deg,color-mix(in oklab,var(--gp-hdr-cor) 35%,#fff),var(--gp-hdr-cor))}
.gp-cfg-u{font:900 22px Georgia,serif;color:#1a1204}
.gp-cfg-acoes{display:flex;flex-wrap:wrap;gap:8px}
.gp-cfg-acoes label.gp-btn{cursor:pointer}
.gp-cfg-link{display:flex;align-items:center;gap:8px;margin-top:10px;padding:0 4px 0 10px;height:34px;border-radius:9px;border:1px solid var(--gp-line2);background:var(--gp-bg);color:var(--gp-mut)}
.gp-cfg-link input{flex:1;min-width:0;background:none;border:0;outline:none;color:var(--gp-txt);font-size:12px}
.gp-cfg-temas{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.gp-cfg-temas button{padding:0;border-radius:10px;border:2px solid var(--gp-line);background:none;cursor:pointer;overflow:hidden;text-align:left;color:var(--gp-txt)}
.gp-cfg-temas button svg{display:block;width:100%;height:58px}
.gp-cfg-temas button span{display:block;padding:6px 8px;font-size:11.5px;background:var(--gp-s1)}
.gp-cfg-temas button.on{border-color:var(--gp-gold)}
.gp-cfg-slider{display:grid;gap:6px;margin-top:12px;font-size:12px;color:var(--gp-mut)}
.gp-cfg-slider b{color:var(--gp-txt)}
.gp-cfg-slider input{width:100%;accent-color:var(--gp-gold)}
.gp-cfg-dica{margin:10px 0 0;font-size:11px;color:var(--gp-dim)}
.gp-cfg-msg{margin-top:14px;padding:9px 12px;border-radius:9px;font-size:12.5px}
.gp-cfg-msg.ok{background:#4fc9951a;color:var(--gp-ok)}.gp-cfg-msg.erro{background:#ec7a741a;color:var(--gp-no)}.gp-cfg-msg.info{background:#7ca6ff1a;color:var(--gp-blue)}
.gp-cfg-pe{display:flex;align-items:center;gap:8px;margin-top:18px}
.gp-btn-pri{background:var(--gp-gold)!important;color:#241800!important;border-color:var(--gp-gold)!important;font-weight:700}
.gp-btn-pri:disabled{opacity:.6;cursor:wait}
@container (max-width:860px){.gp-hdr-dir{width:100%}.gp-hdr-dir .gp-meta{flex:1}}
`;
