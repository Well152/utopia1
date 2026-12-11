import { createFileRoute } from "@tanstack/react-router";
import { Exploration } from "@/components/Exploration";

export const Route = createFileRoute("/_app/exploracao")({
  head: () => ({ meta: [{ title: "Exploração — Utopia" }] }),
  component: ExploracaoPage,
});

function ExploracaoPage() {
  return (
    <main className="page-shell xp-page">
      <Exploration />
    </main>
  );
}
