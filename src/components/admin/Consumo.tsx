import { useCallback, useEffect, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { ExternalLink, ImageDown, Loader2, RefreshCw, Save, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { reloadSiteSettings } from "@/hooks/use-site-settings";
import { aplicarConsumo, CONSUMO_PADRAO, type ConsumoConfig } from "@/hooks/use-consumo";

type Visual = "background_url" | "logo_url" | "login_bg_url";
type Dados = {
  db_bytes: number;
  tabelas: { name: string; bytes: number; rows: number }[];
  leituras: { name: string; calls: number }[];
  visual: Record<Visual, number> | null;
  fotos_bytes: number;
  fotos: { id: string; nome: string; bytes: number; gif: boolean }[];
  config: ConsumoConfig | null;
};

const LIMITE = 500 * 1024 * 1024;
const NOMES: Record<string, string> = {
  site_settings: "Aparência (fundo e logo)",
  profiles: "Membros e fotos",
  adventure_feed: "Avisos do jogo",
  adventure_saves: "Progresso do jogo",
  adventure_saves_backup: "Backup do jogo",
  adventure_gifts: "Presentes do jogo",
  arena_battles: "Batalhas da Arena",
  arena_invites: "Convites da Arena",
  market_listings: "Mercado do jogo",
  painel_config: "Aparência dos painéis",
  gold_painel: "Gold, Sorteio e Formulários",
  chat_messages: "Chat",
  direct_messages: "Mensagens privadas",
  neutropia_messages: "Mensagens da Neutropia",
  boss_kills: "Marcações de boss",
  boss_overrides: "Horários e imagens dos bosses",
  boss_invocations: "Invocações",
  custom_bosses: "Bosses criados",
  mir4_snapshots: "Histórico de nicks",
  cadastro_pedidos: "Pedidos de formulário",
  user_roles: "Cargos",
  region_settings: "Fusos",
};
const VISUAL: Record<Visual, string> = {
  background_url: "Fundo do site",
  logo_url: "Logo",
  login_bg_url: "Fundo do login",
};
const LIMPEZAS = [
  { tipo: "feed", nome: "Avisos do jogo" },
  { tipo: "arena", nome: "Batalhas da Arena" },
  { tipo: "convites", nome: "Convites da Arena" },
  { tipo: "chat", nome: "Mensagens do chat" },
  { tipo: "neutropia", nome: "Mensagens da Neutropia" },
  { tipo: "marcacoes", nome: "Marcações de boss" },
];
const IDADES = [7, 30, 90, 180];

const n = (v: number) => Math.round(v).toLocaleString("pt-BR");
const tam = (b: number) =>
  b >= 1024 * 1024
    ? `${(b / 1024 / 1024).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} MB`
    : `${n(b / 1024)} KB`;
const erro = (m: string) =>
  m.includes("sem_permissao")
    ? "Só admin pode fazer isso."
    : m.includes("Could not find the function")
      ? "Falta rodar no Supabase o arquivo 20261230010000_consumo_admin.sql."
      : m;

async function rpc<T>(nome: string, args?: Record<string, unknown>): Promise<T | null> {
  const { data, error } = await supabase.rpc(nome as never, args as never);
  if (error) {
    toast.error("Não deu certo", { description: erro(error.message) });
    return null;
  }
  return data as unknown as T;
}

/** GIF e WebP animado viram imagem parada se forem recomprimidos. */
function animada(url: string) {
  if (url.startsWith("data:image/gif")) return true;
  if (!url.startsWith("data:image/webp")) return false;
  try {
    return atob(url.slice(url.indexOf(",") + 1, url.indexOf(",") + 401)).includes("ANIM");
  } catch {
    return true;
  }
}

async function comprimir(url: string, lado: number) {
  const img = new Image();
  img.src = url;
  await img.decode();
  const escala = Math.min(1, lado / Math.max(img.naturalWidth, img.naturalHeight));
  const c = document.createElement("canvas");
  c.width = Math.round(img.naturalWidth * escala);
  c.height = Math.round(img.naturalHeight * escala);
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  const nova = c.toDataURL("image/webp", 0.78);
  if (nova.startsWith("data:image/webp")) return nova;
  // navegador sem WebP: JPEG perde a transparência, então não serve para o logo
  return lado > 1000 ? c.toDataURL("image/jpeg", 0.78) : url;
}

function Cartao({
  titulo,
  texto,
  children,
}: {
  titulo: string;
  texto?: string;
  children: ReactNode;
}) {
  return (
    <section className="panel p-4">
      <h2 className="font-semibold">{titulo}</h2>
      {texto && <p className="mt-1 text-xs text-muted-foreground">{texto}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

function Barras({ itens }: { itens: { nome: string; valor: number; texto: string }[] }) {
  const max = Math.max(...itens.map((i) => i.valor), 1);
  return (
    <ul className="space-y-3">
      {itens.map((i) => (
        <li key={i.nome}>
          <div className="mb-1 flex items-center justify-between gap-3 text-sm">
            <span className="truncate text-foreground">{i.nome}</span>
            <span className="shrink-0 tabular-nums text-muted-foreground">{i.texto}</span>
          </div>
          <span className="block h-1.5 overflow-hidden rounded-full bg-secondary">
            <span
              className="block h-full rounded-full bg-primary"
              style={{ width: `${Math.max(1, (i.valor / max) * 100)}%` }}
            />
          </span>
        </li>
      ))}
    </ul>
  );
}

function Limpeza({ aoLimpar }: { aoLimpar: () => void }) {
  const [tipo, setTipo] = useState("feed");
  const [dias, setDias] = useState(90);
  const [achou, setAchou] = useState<number | null>(null);
  const [palavra, setPalavra] = useState("");
  const [ocupado, setOcupado] = useState(false);
  useEffect(() => {
    setAchou(null);
    setPalavra("");
  }, [tipo, dias]);

  const contar = async () => {
    setOcupado(true);
    setAchou(await rpc<number>("consumo_limpar", { p_tipo: tipo, p_dias: dias, p_apagar: false }));
    setOcupado(false);
  };
  const apagar = async () => {
    setOcupado(true);
    const q = await rpc<number>("consumo_limpar", { p_tipo: tipo, p_dias: dias, p_apagar: true });
    setOcupado(false);
    if (q === null) return;
    toast.success(`${n(q)} registro(s) apagado(s)`);
    setAchou(null);
    setPalavra("");
    aoLimpar();
  };
  const campo =
    "h-10 rounded-md border border-border bg-secondary/40 px-3 text-sm outline-none focus:border-primary/60";
  return (
    <Cartao
      titulo="Limpar registros antigos"
      texto="Primeiro o site conta, depois você decide. As mensagens privadas não entram aqui."
    >
      <div className="flex flex-wrap gap-2">
        <select
          value={tipo}
          onChange={(e) => setTipo(e.target.value)}
          className={campo}
          aria-label="O que limpar"
          disabled={ocupado}
        >
          {LIMPEZAS.map((l) => (
            <option key={l.tipo} value={l.tipo}>
              {l.nome}
            </option>
          ))}
        </select>
        <select
          value={dias}
          onChange={(e) => setDias(Number(e.target.value))}
          className={campo}
          aria-label="Idade"
          disabled={ocupado}
        >
          {IDADES.map((d) => (
            <option key={d} value={d}>
              com mais de {d} dias
            </option>
          ))}
        </select>
        <button onClick={contar} disabled={ocupado} className="btn">
          Contar
        </button>
      </div>
      {achou === 0 && (
        <p className="mt-3 text-sm text-muted-foreground">Não há nada tão antigo para apagar.</p>
      )}
      {!!achou && (
        <div className="mt-3 rounded-lg border border-destructive/40 bg-destructive/10 p-3">
          <p className="text-sm text-foreground">
            Serão apagados <b>{n(achou)}</b> registros. Não dá para desfazer. Digite <b>LIMPAR</b>{" "}
            para confirmar.
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <input
              value={palavra}
              onChange={(e) => setPalavra(e.target.value)}
              className={campo}
              aria-label="Confirmação"
            />
            <button
              onClick={apagar}
              disabled={ocupado || palavra.trim().toUpperCase() !== "LIMPAR"}
              className="btn btn-danger"
            >
              <Trash2 className="h-4 w-4" /> Apagar
            </button>
          </div>
        </div>
      )}
    </Cartao>
  );
}

function Imagens({ dados, aoMudar }: { dados: Dados; aoMudar: () => void }) {
  const [ocupado, setOcupado] = useState<string | null>(null);

  const diminuir = async (campo: Visual) => {
    if (
      !confirm(`Diminuir "${VISUAL[campo]}"? A imagem original será baixada no seu aparelho antes.`)
    )
      return;
    setOcupado(campo);
    try {
      const { data, error } = await supabase.from("site_settings").select(campo).maybeSingle();
      if (error) throw error;
      const atual = (data as Record<string, string | null> | null)?.[campo];
      if (!atual?.startsWith("data:image/"))
        return void toast("Essa imagem é um link, não ocupa espaço no banco.");
      if (animada(atual))
        return void toast.error("É uma imagem animada", {
          description: "Diminuir tiraria a animação. Troque por uma menor em Aparência.",
        });
      const nova = await comprimir(atual, campo === "logo_url" ? 512 : 1920);
      if (nova.length > atual.length * 0.9) return void toast("Essa imagem já está bem leve.");
      const a = document.createElement("a");
      a.href = atual;
      a.download = `original-${campo}`;
      a.click();
      const r = await supabase
        .from("site_settings")
        .update({ [campo]: nova } as never)
        .eq("id", true)
        .select("id");
      if (r.error) throw r.error;
      if (!r.data?.length) throw new Error("O banco não aceitou a mudança.");
      toast.success(`${VISUAL[campo]}: de ${tam(atual.length)} para ${tam(nova.length)}`);
      await reloadSiteSettings();
      aoMudar();
    } catch (e) {
      toast.error("Não deu para diminuir", { description: (e as Error).message });
    } finally {
      setOcupado(null);
    }
  };

  const tirar = async (id: string, nome: string) => {
    if (!confirm(`Tirar a foto de ${nome}? A pessoa pode colocar outra depois, no perfil.`)) return;
    setOcupado(id);
    if (await rpc<boolean>("consumo_tirar_foto", { p_user: id })) {
      toast.success(`Foto de ${nome} removida`);
      aoMudar();
    }
    setOcupado(null);
  };

  const visuais = (Object.keys(VISUAL) as Visual[]).filter((c) => (dados.visual?.[c] ?? 0) > 2000);
  return (
    <Cartao
      titulo="Imagens pesadas"
      texto="O fundo e o logo são baixados por todo visitante novo. As fotos dos membros, uma vez por aparelho."
    >
      <ul className="divide-y divide-border/60">
        {visuais.map((c) => (
          <li key={c} className="flex items-center justify-between gap-3 py-2.5">
            <div>
              <p className="text-sm text-foreground">{VISUAL[c]}</p>
              <p className="text-xs tabular-nums text-muted-foreground">{tam(dados.visual![c])}</p>
            </div>
            <button onClick={() => diminuir(c)} disabled={!!ocupado} className="btn">
              {ocupado === c ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <ImageDown className="h-4 w-4" />
              )}{" "}
              Diminuir
            </button>
          </li>
        ))}
        {dados.fotos.map((f) => (
          <li key={f.id} className="flex items-center justify-between gap-3 py-2.5">
            <div className="min-w-0">
              <p className="truncate text-sm text-foreground">Foto de {f.nome}</p>
              <p className="text-xs tabular-nums text-muted-foreground">
                {tam(f.bytes)}
                {f.gif ? ", animada" : ""}
              </p>
            </div>
            <button
              onClick={() => tirar(f.id, f.nome)}
              disabled={!!ocupado}
              className="btn btn-danger"
            >
              <Trash2 className="h-4 w-4" /> Tirar foto
            </button>
          </li>
        ))}
        {!visuais.length && !dados.fotos.length && (
          <li className="py-2 text-sm text-muted-foreground">Nenhuma imagem pesada.</li>
        )}
      </ul>
    </Cartao>
  );
}

function Ajustes({ inicial }: { inicial: ConsumoConfig }) {
  const [c, setC] = useState(inicial);
  const [salvando, setSalvando] = useState(false);
  const salvar = async () => {
    setSalvando(true);
    if (
      await supabase
        .rpc("consumo_salvar" as never, { p_online: c.online_min, p_painel: c.painel_min } as never)
        .then(({ error }) => {
          if (error) toast.error("Não salvou", { description: erro(error.message) });
          return !error;
        })
    ) {
      aplicarConsumo(c);
      toast.success("Ajustes salvos", {
        description: "Os outros membros recebem quando recarregarem o site.",
      });
    }
    setSalvando(false);
  };
  const linha = (rotulo: string, ajuda: string, chave: keyof ConsumoConfig, opcoes: number[]) => (
    <label className="flex flex-wrap items-center justify-between gap-3 py-2.5">
      <span className="min-w-0 flex-1">
        <span className="block text-sm text-foreground">{rotulo}</span>
        <span className="block text-xs text-muted-foreground">{ajuda}</span>
      </span>
      <select
        value={c[chave]}
        onChange={(e) => setC({ ...c, [chave]: Number(e.target.value) })}
        className="h-10 rounded-md border border-border bg-secondary/40 px-3 text-sm outline-none focus:border-primary/60"
      >
        {[...new Set([...opcoes, c[chave]])]
          .sort((a, b) => a - b)
          .map((m) => (
            <option key={m} value={m}>
              a cada {m} min
            </option>
          ))}
      </select>
    </label>
  );
  return (
    <Cartao titulo="Ajustes de tráfego" texto="Quanto maior o intervalo, menos o site gasta.">
      <div className="divide-y divide-border/60">
        {linha(
          "Sinal de online",
          "De quanto em quanto tempo cada membro avisa que está no site.",
          "online_min",
          [1, 3, 5, 10],
        )}
        {linha(
          "Gold, Sorteio e Formulários",
          "Conferência de reserva. As mudanças ao vivo continuam na hora.",
          "painel_min",
          [3, 10, 30],
        )}
      </div>
      <button onClick={salvar} disabled={salvando} className="btn mt-3">
        <Save className="h-4 w-4" /> Salvar ajustes
      </button>
    </Cartao>
  );
}

export function Consumo() {
  const [dados, setDados] = useState<Dados | null>(null);
  const [falha, setFalha] = useState<string | null>(null);
  const [lendo, setLendo] = useState(true);
  const ler = useCallback(async () => {
    setLendo(true);
    const { data, error } = await supabase.rpc("consumo_ver" as never);
    setLendo(false);
    setFalha(error ? erro(error.message) : null);
    if (!error) setDados(data as unknown as Dados);
  }, []);
  useEffect(() => void ler(), [ler]);

  if (!dados)
    return (
      <section className="panel mb-6 grid min-h-40 place-items-center p-6 text-center text-sm text-muted-foreground">
        {falha ?? "Carregando o consumo…"}
      </section>
    );

  const uso = (dados.db_bytes / LIMITE) * 100;
  return (
    <div className="mb-6 space-y-4">
      <section className="panel p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-semibold">Espaço no banco</h2>
            <p className="mt-1 text-2xl font-semibold tabular-nums text-foreground">
              {tam(dados.db_bytes)}{" "}
              <span className="text-sm font-normal text-muted-foreground">
                de 500 MB do plano grátis
              </span>
            </p>
          </div>
          <button onClick={() => void ler()} disabled={lendo} className="btn">
            <RefreshCw className={`h-4 w-4 ${lendo ? "animate-spin" : ""}`} /> Atualizar
          </button>
        </div>
        <span className="mt-3 block h-2 overflow-hidden rounded-full bg-secondary">
          <span
            className={`block h-full rounded-full ${uso > 80 ? "bg-destructive" : "bg-primary"}`}
            style={{ width: `${Math.min(100, Math.max(1, uso))}%` }}
          />
        </span>
        <p className="mt-3 text-xs text-muted-foreground">
          O tráfego do mês (5 GB grátis) só aparece no Supabase.{" "}
          <a
            href="https://supabase.com/dashboard/org/_/usage"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-primary underline"
          >
            Ver o tráfego <ExternalLink className="h-3 w-3" />
          </a>
        </p>
      </section>

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Cartao titulo="O que ocupa mais espaço">
          <Barras
            itens={dados.tabelas.map((t) => ({
              nome: NOMES[t.name] ?? t.name,
              valor: t.bytes,
              texto: tam(t.bytes),
            }))}
          />
        </Cartao>
        <Cartao
          titulo="O que o site mais lê"
          texto="Número de pedidos ao banco desde que ele começou a contar."
        >
          {dados.leituras.length ? (
            <Barras
              itens={dados.leituras.map((t) => ({
                nome: NOMES[t.name] ?? t.name,
                valor: t.calls,
                texto: `${n(t.calls)} vezes`,
              }))}
            />
          ) : (
            <p className="text-sm text-muted-foreground">
              Esta contagem não está disponível no seu banco.
            </p>
          )}
        </Cartao>
        <Imagens dados={dados} aoMudar={ler} />
        <div className="space-y-4">
          <Ajustes inicial={dados.config ?? CONSUMO_PADRAO} />
          <Limpeza aoLimpar={ler} />
        </div>
      </div>
    </div>
  );
}
