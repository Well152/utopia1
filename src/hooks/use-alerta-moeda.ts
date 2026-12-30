import { useEffect, useSyncExternalStore } from "react";
import { toast } from "sonner";
import { beep } from "@/hooks/use-spawn-alerts";
import { buscarDraco, buscarPrecos, variacao } from "@/lib/mercado";

/** Aviso opcional de moeda subindo. As escolhas ficam só no navegador de cada pessoa. */
export type MoedaAlerta = "WEMIX" | "DRACO";
export type AlertaMoeda = {
  ligado: boolean;
  pct: number;
  moedas: Record<MoedaAlerta, boolean>;
  /** menor preço visto desde que ligou ou desde o último aviso: a subida conta a partir dele */
  base: Partial<Record<MoedaAlerta, number>>;
};

export const PASSOS = [3, 5, 10, 20];
const KEY = "utopia-alerta-moeda";
const PADRAO: AlertaMoeda = {
  ligado: false,
  pct: 5,
  moedas: { WEMIX: true, DRACO: true },
  base: {},
};

let estado: AlertaMoeda = PADRAO;
let carregado = false;
const ouvintes = new Set<() => void>();

function reler() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const v = JSON.parse(raw) as Partial<AlertaMoeda>;
      estado = {
        ligado: v.ligado === true,
        pct: PASSOS.includes(Number(v.pct)) ? Number(v.pct) : PADRAO.pct,
        moedas: { ...PADRAO.moedas, ...v.moedas },
        base: { ...v.base },
      };
    }
  } catch {
    /* sem armazenamento: vale até fechar a página */
  }
  carregado = true;
}

function gravar(novo: Partial<AlertaMoeda>) {
  estado = { ...estado, ...novo };
  try {
    localStorage.setItem(KEY, JSON.stringify(estado));
  } catch {
    /* idem */
  }
  ouvintes.forEach((f) => f());
}

function assinar(f: () => void) {
  // outra aba do site mudou as escolhas ou já deu o aviso
  const outra = (e: StorageEvent) => {
    if (e.key === KEY) {
      reler();
      ouvintes.forEach((g) => g());
    }
  };
  ouvintes.add(f);
  window.addEventListener("storage", outra);
  return () => {
    ouvintes.delete(f);
    window.removeEventListener("storage", outra);
  };
}

function ler() {
  if (!carregado) reler();
  return estado;
}

export const permissao = () =>
  typeof Notification === "undefined" ? "sem-suporte" : Notification.permission;

export function useAlertaMoeda() {
  const alerta = useSyncExternalStore(assinar, ler, () => PADRAO);
  return {
    alerta,
    alternar: async () => {
      if (alerta.ligado) return gravar({ ligado: false, base: {} });
      if (permissao() === "default") await Notification.requestPermission().catch(() => undefined);
      gravar({ ligado: true, base: {} });
      toast.success(`Aviso ligado: você será avisado quando a moeda subir ${alerta.pct}%`);
    },
    mudarPct: (pct: number) => gravar({ pct, base: {} }),
    alternarMoeda: (m: MoedaAlerta) =>
      gravar({
        moedas: { ...alerta.moedas, [m]: !alerta.moedas[m] },
        base: { ...alerta.base, [m]: undefined },
      }),
  };
}

/** Decide se é hora de avisar e qual é a nova base da conta. */
export function conferir(base: number | undefined, preco: number, pct: number) {
  if (!base || preco < base) return { avisar: false, base: preco, subiu: 0 };
  const subiu = variacao(base, preco);
  return subiu >= pct ? { avisar: true, base: preco, subiu } : { avisar: false, base, subiu };
}

/** Fica no layout: confere os preços em qualquer página do site enquanto o aviso estiver ligado. */
export function useVigiaMoeda() {
  const { alerta } = useAlertaMoeda();
  const { ligado, pct } = alerta;
  const { WEMIX, DRACO } = alerta.moedas;

  useEffect(() => {
    if (!ligado || (!WEMIX && !DRACO)) return;
    let vivo = true;
    const olhar = async () => {
      const [w, d] = await Promise.all([
        WEMIX ? buscarPrecos().catch(() => null) : null,
        DRACO ? buscarDraco().catch(() => null) : null,
      ]);
      if (!vivo) return;
      const agora: [MoedaAlerta, number][] = [];
      // valor antigo, de quando a fonte falha, não conta
      if (w && !w.velho) agora.push(["WEMIX", w.dados.WEMIX.usd]);
      if (d && !d.velho) agora.push(["DRACO", d.dados[d.dados.length - 1].v]);
      reler();
      if (!estado.ligado) return;
      const base = { ...estado.base };
      const avisos: string[] = [];
      for (const [moeda, preco] of agora) {
        const r = conferir(base[moeda], preco, pct);
        base[moeda] = r.base;
        if (r.avisar)
          avisos.push(
            `${moeda} subiu ${r.subiu.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}% e está em US$ ${preco.toLocaleString("pt-BR", { minimumFractionDigits: 4, maximumFractionDigits: 4 })}`,
          );
      }
      gravar({ base });
      if (!avisos.length) return;
      const titulo = "Moeda subindo";
      const body = avisos.join(" • ");
      toast(titulo, { description: body, duration: 15000 });
      beep();
      if (permissao() === "granted") {
        try {
          new Notification(titulo, { body, tag: "utopia-moeda", icon: "/favicon.ico" });
        } catch {
          /* no Android o navegador só mostra o aviso na tela */
        }
      }
    };
    olhar();
    const t = setInterval(olhar, 120_000);
    return () => {
      vivo = false;
      clearInterval(t);
    };
  }, [ligado, pct, WEMIX, DRACO]);
}
