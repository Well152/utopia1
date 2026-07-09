import { Outlet, createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { Swords, LogOut, UserCircle2, Loader2, Shield } from "lucide-react";
import { toast } from "sonner";
import { ChatPanel } from "@/components/ChatPanel";
import { useIsAdmin } from "@/lib/roles";
import { UserBadge } from "@/components/RoleBadge";


export const Route = createFileRoute("/_app")({
  component: AppLayout,
});

function AppLayout() {
  const navigate = useNavigate();
  const { session, user, loading } = useAuth();
  const [profile, setProfile] = useState<{ nome: string; avatar_url: string | null } | null>(null);
  const isAdmin = useIsAdmin();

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

  const initials = (profile?.nome ?? "?").slice(0, 2).toUpperCase();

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
            {isAdmin && (
              <Link
                to="/admin"
                className="flex items-center gap-1.5 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-1.5 text-destructive hover:bg-destructive/20 transition"
              >
                <Shield className="h-4 w-4" />
                <span className="text-xs font-bold hidden sm:inline">ADMIN</span>
              </Link>
            )}
            <Link
              to="/perfil"
              className="flex items-center gap-2 rounded-full border border-border bg-secondary/60 px-3 py-1.5 hover:bg-accent transition"
            >
              {profile?.avatar_url ? (
                <img
                  src={profile.avatar_url}
                  alt={profile.nome}
                  className="h-6 w-6 rounded-full object-cover"
                />
              ) : (
                <span className="grid place-items-center h-6 w-6 rounded-full bg-primary text-primary-foreground text-[10px] font-bold">
                  {initials}
                </span>
              )}
              <span className="text-sm font-semibold hidden sm:flex items-center gap-1.5">
                {user && <UserBadge userId={user.id} />}
                {profile?.nome ?? "Perfil"}
              </span>
              <UserCircle2 className="h-4 w-4 text-muted-foreground sm:hidden" />
            </Link>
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

