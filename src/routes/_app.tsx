import { Outlet, createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { Swords, LogOut, UserCircle2, Loader2, Eraser, ShieldAlert } from "lucide-react";
import { toast } from "sonner";
import { ChatPanel } from "@/components/ChatPanel";
import { Avatar } from "@/components/Avatar";
import { useRoles } from "@/hooks/use-roles";
import { RoleBadge } from "@/components/RoleBadge";


function todayBR() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
}

export const Route = createFileRoute("/_app")({
  component: AppLayout,
});

function AppLayout() {
  const navigate = useNavigate();
  const { session, user, loading } = useAuth();
  const { topRole, meIsAdmin } = useRoles();
  const [profile, setProfile] = useState<{ nome: string; avatar_url: string | null } | null>(null);


  useEffect(() => {
    if (!loading && !session) navigate({ to: "/auth" });
  }, [loading, session, navigate]);

  useEffect(() => {
    if (!user) return;
    supabase
      .from("profiles")
      .select("nome,avatar_url")
      .eq("id", user.id)
      .maybeSingle()
      .then(({ data }) => data && setProfile(data));
  }, [user]);

  if (loading || !session) {
    return (
      <div className="min-h-screen grid place-items-center">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }



  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-40 border-b border-border/60 bg-background/70 backdrop-blur-lg">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3">
          <Link to="/painel" className="flex items-center gap-3 group">
            <div className="grid place-items-center h-9 w-9 rounded-md bg-primary/10 border border-primary/30 group-hover:shadow-glow transition">
              <Swords className="h-5 w-5 text-primary" />
            </div>
            <div className="leading-tight">
              <div className="font-display text-lg gold-text">Boss Tracker</div>
              <div className="text-[10px] uppercase tracking-widest text-muted-foreground">
                Painel de spawns semanais
              </div>
            </div>
          </Link>

          <div className="flex items-center gap-2">
            {meIsAdmin && (
              <button
                onClick={async () => {
                  if (!confirm("ADMIN: Remover TODAS as marcações de hoje de TODOS os jogadores?")) return;
                  const { error } = await supabase
                    .from("boss_kills")
                    .delete()
                    .eq("kill_date", todayBR());
                  if (error) return toast.error(error.message);
                  toast.success("Todas as marcações de hoje foram removidas");
                }}
                className="inline-flex items-center gap-2 rounded-md border border-destructive/50 bg-destructive/10 px-3 py-1.5 text-xs font-semibold text-destructive hover:bg-destructive/20 transition"
                title="ADMIN: Limpar TODAS as marcações de hoje"
              >
                <ShieldAlert className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Limpar tudo (admin)</span>
              </button>
            )}
            <button
              onClick={async () => {
                if (!user) return;
                if (!confirm("Remover TODAS as suas marcações de hoje?")) return;
                const { error } = await supabase
                  .from("boss_kills")
                  .delete()
                  .eq("user_id", user.id)
                  .eq("kill_date", todayBR());
                if (error) return toast.error(error.message);
                toast.success("Suas marcações de hoje foram removidas");
              }}
              className="hidden sm:inline-flex items-center gap-2 rounded-md border border-border bg-secondary/60 px-3 py-1.5 text-xs font-semibold hover:border-destructive/60 hover:text-destructive transition"
              title="Limpar todas as suas marcações de hoje"
            >
              <Eraser className="h-3.5 w-3.5" />
              Limpar marcações
            </button>
            <Link
              to="/perfil"
              className="flex items-center gap-2 rounded-full border border-border bg-secondary/60 px-3 py-1.5 hover:bg-accent transition"
            >
              <Avatar
                url={profile?.avatar_url}
                nome={profile?.nome ?? "?"}
                className="h-6 w-6"
                textClass="text-[10px]"
              />
              <span className="text-sm font-semibold hidden sm:inline">{profile?.nome ?? "Perfil"}</span>
              <RoleBadge role={topRole(user?.id)} className="hidden sm:inline-flex" />
              <UserCircle2 className="h-4 w-4 text-muted-foreground sm:hidden" />
            </Link>

            <button
              onClick={async () => {
                if (!user) return;
                if (!confirm("Remover TODAS as suas marcações de hoje?")) return;
                const { error } = await supabase
                  .from("boss_kills")
                  .delete()
                  .eq("user_id", user.id)
                  .eq("kill_date", todayBR());
                if (error) return toast.error(error.message);
                toast.success("Suas marcações de hoje foram removidas");
              }}
              className="sm:hidden grid place-items-center h-9 w-9 rounded-md border border-border bg-secondary/60 hover:border-destructive/60 hover:text-destructive transition"
              aria-label="Limpar marcações"
              title="Limpar marcações"
            >
              <Eraser className="h-4 w-4" />
            </button>
            <button
              onClick={async () => {
                await supabase.auth.signOut();
                toast.success("Sessão encerrada");
                navigate({ to: "/auth" });
              }}
              className="grid place-items-center h-9 w-9 rounded-md border border-border bg-secondary/60 hover:bg-destructive/20 hover:text-destructive transition"
              aria-label="Sair"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>
      <Outlet />
      <ChatPanel />
    </div>
  );
}

