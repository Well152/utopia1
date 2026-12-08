import { createFileRoute } from "@tanstack/react-router";
import { Compass } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { Exploration } from "@/components/Exploration";

export const Route = createFileRoute("/_app/exploracao")({
  head: () => ({ meta: [{ title: "Exploração — Utopia" }] }),
  component: ExploracaoPage,
});

function ExploracaoPage() {
  return (
    <main className="page-shell xp-page">
      <PageHeader eyebrow="Jogo da guilda" title="Exploração" icon={<Compass className="h-7 w-7 text-primary" />} />
      <Exploration />
    </main>
  );
}
