import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

/** Ajustes de tráfego que o admin muda em Admin > Consumo. */
export type ConsumoConfig = { online_min: number; painel_min: number };
export const CONSUMO_PADRAO: ConsumoConfig = { online_min: 3, painel_min: 10 };

let atual = CONSUMO_PADRAO;
let pedido: Promise<void> | null = null;
const ouvintes = new Set<(c: ConsumoConfig) => void>();

export function aplicarConsumo(c: ConsumoConfig) {
  atual = c;
  ouvintes.forEach((f) => f(c));
}

export function useConsumo() {
  const [config, setConfig] = useState(atual);
  useEffect(() => {
    ouvintes.add(setConfig);
    setConfig(atual);
    pedido ??= Promise.resolve(
      supabase
        .from("consumo_config" as never)
        .select("online_min,painel_min")
        .maybeSingle(),
    ).then(({ data }) => {
      if (data) aplicarConsumo(data as unknown as ConsumoConfig);
    });
    return () => {
      ouvintes.delete(setConfig);
    };
  }, []);
  return config;
}

/** até quanto tempo depois do último sinal a pessoa ainda conta como online */
export const janelaOnline = (c: ConsumoConfig) => Math.max(5, c.online_min * 2) * 60_000;
