import { createFileRoute } from "@tanstack/react-router";
import { Mercado } from "@/components/mercado/Mercado";

export const Route = createFileRoute("/_app/mercado")({
  head: () => ({
    meta: [
      { title: "Mercado — Utopia" },
      {
        name: "description",
        content: "Cotação de WEMIX, DRACO, USDT e real, com gráfico e histórico do WEMIX.",
      },
    ],
  }),
  component: Mercado,
});
