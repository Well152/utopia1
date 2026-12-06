import { createFileRoute, Link } from "@tanstack/react-router";
import { Gamepad2, Swords } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { LissAdventure } from "@/components/LissAdventure";
import { useLissCtx } from "@/components/MascotAssistant";

export const Route = createFileRoute("/_app/aventura")({
  head: () => ({ meta: [{ title: "Aventura — Utopia" }] }),
  component: AventuraPage,
});

function AventuraPage() {
  const ctx = useLissCtx();
  return (
    <main className="page-shell">
      <PageHeader
        eyebrow="Jogo da guilda"
        title="Aventura"
        icon={<Gamepad2 className="h-7 w-7 text-primary" />}
        right={
          <Link to="/arena" className="arena-btn flex-none">
            <Swords className="h-4 w-4" /> Arena
          </Link>
        }
      />
      {ctx?.enabled ? (
        <LissAdventure big />
      ) : (
        <p className="rounded-2xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
          O jogo está desligado. Um administrador pode ligar em Admin → Aparência → Mascote.
        </p>
      )}
    </main>
  );
}
