import { Outlet, createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { Loader2, Eraser } from "lucide-react";
import { toast } from "sonner";
import { ChatPanel } from "@/components/ChatPanel";
import { Avatar } from "@/components/Avatar";
import { useRoles } from "@/hooks/use-roles";
import { RoleBadge } from "@/components/RoleBadge";
import { useSiteSettings, themeVars } from "@/hooks/use-site-settings";
import { LanguageSelect } from "@/components/LanguageSelect";
import { useI18n } from "@/lib/i18n";
import { useCustomRoles } from "@/hooks/use-custom-roles";
import { CustomRoleBadge } from "@/components/CustomRoleBadge";
import { readRememberedAccount, rememberAccount } from "@/lib/remembered-account";
import { ThemedIcon } from "@/components/ThemedIcon";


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
  const { settings } = useSiteSettings();
  const { rolesOf } = useCustomRoles();
  const { t } = useI18n();
  const [profile, setProfile] = useState<{ nome: string; avatar_url: string | null } | null>(null);


  useEffect(() => {
    if (!loading && !session) navigate({ to: "/auth" });
  }, [loading, session, navigate]);

  useEffect(() => {
    if (!user) return;
    let active = true;
    const loadProfile = async () => {
      const { data } = await supabase
        .from("profiles")
        .select("nome,avatar_url")
        .eq("id", user.id)
        .maybeSingle();
      if (!active || !data) return;
      const accountPhoto = typeof user.user_metadata?.avatar_url === "string"
        ? user.user_metadata.avatar_url
        : typeof user.user_metadata?.picture === "string"
          ? user.user_metadata.picture
          : null;
      if (!data.avatar_url && accountPhoto) {
        const next = { ...data, avatar_url: accountPhoto };
        setProfile(next);
        await supabase.from("profiles").update({ avatar_url: accountPhoto }).eq("id", user.id);
        return;
      }
      setProfile(data);
      const remembered = readRememberedAccount();
      if (remembered && remembered.email === user.email) {
        rememberAccount({ email: remembered.email, nome: data.nome, avatarUrl: data.avatar_url });
      }
    };
    loadProfile();
    const channel = supabase
      .channel(`header-profile-${user.id}`)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "profiles", filter: `id=eq.${user.id}` }, loadProfile)
      .subscribe();
    window.addEventListener("profile-updated", loadProfile);
    return () => {
      active = false;
      window.removeEventListener("profile-updated", loadProfile);
      supabase.removeChannel(channel);
    };
  }, [user]);

  if (loading || !session) {
    return (
      <div className="min-h-screen grid place-items-center">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }



  return (
    <div
      className="site-theme command-shell min-h-screen bg-cover bg-center bg-fixed"
      data-theme={settings.theme_preset}
      data-layout={settings.layout_preset}
      data-header={settings.header_style}
      data-density={settings.content_density}
      style={
        {
          ...themeVars(settings),
          backgroundImage: settings.background_url
            ? `linear-gradient(color-mix(in oklch, var(--background) 90%, transparent), color-mix(in oklch, var(--background) 97%, transparent)), url(${settings.background_url})`
            : undefined,
        } as React.CSSProperties
      }
    >
      <header className="site-header sticky top-0 z-40 border-b border-border/50 bg-background/80 backdrop-blur-xl supports-[backdrop-filter]:bg-background/65">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3.5">
          <Link to="/painel" className="flex items-center gap-3 group">
            {settings.logo_url ? (
              <img
                src={settings.logo_url}
                alt={settings.site_name}
                className="h-10 w-10 rounded-lg border border-tactical/35 object-cover shadow-[0_0_20px_-8px_var(--color-tactical)]"
              />
            ) : (
              <div className="grid h-10 w-10 place-items-center rounded-lg border border-tactical/35 bg-tactical/10 transition group-hover:border-tactical/60">
                 <ThemedIcon slot="brand" className="text-primary" />
              </div>
            )}
            <div className="leading-tight">
              <div className="command-title text-lg font-semibold text-tactical-frost">{settings.site_name}</div>
              <div className="text-[9px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
                {settings.tagline}
              </div>
            </div>
          </Link>



          <div className="flex flex-wrap items-center justify-end gap-2">
            <LanguageSelect className="hidden sm:inline-flex" />
            <nav className="nav-group">
            {settings.show_invocations && (
              <Link
                to="/invocacao"
                className="nav-link"
                activeProps={{ className: "nav-link nav-link-active" }}
                title={t("nav.invocations")}
              >
                 <ThemedIcon slot="invocation" className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{t("nav.invocations")}</span>
              </Link>
            )}
            <Link
              to="/nick"
              className="nav-link"
              activeProps={{ className: "nav-link nav-link-active" }}
              title="Buscar personagem Mir4 pelo nick"
            >
               <ThemedIcon slot="search" className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{t("nav.searchNick")}</span>
            </Link>
            {settings.show_nft && (
              <Link
                to="/nft"
                className="nav-link"
                activeProps={{ className: "nav-link nav-link-active" }}
                title="Ver personagens NFT Mir4 à venda"
              >
                 <ThemedIcon slot="nft" className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{t("nav.nft")}</span>
              </Link>
            )}

            {meIsAdmin && (
              <Link
                to="/admin"
                className="nav-link nav-link-admin"
                activeProps={{ className: "nav-link nav-link-admin nav-link-active" }}
                title={t("admin.title")}
              >
                 <ThemedIcon slot="admin" className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{t("nav.admin")}</span>
              </Link>
            )}
            </nav>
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
              className="hidden h-9 w-9 place-items-center rounded-lg border border-border/70 bg-card/60 text-muted-foreground transition hover:border-destructive/50 hover:text-destructive sm:grid"
              title={t("nav.clear")}
              aria-label={t("nav.clear")}
            >
              <Eraser className="h-4 w-4" />
            </button>

            <Link
              to="/perfil"
              className="flex items-center gap-2 rounded-lg border border-border/70 bg-card/60 py-1 pl-1 pr-2.5 transition hover:border-primary/40"
            >
              <Avatar
                url={profile?.avatar_url}
                nome={profile?.nome ?? "?"}
                className="h-7 w-7 border border-tactical/30"
                textClass="text-[10px]"
              />
              <span className="text-sm font-semibold hidden sm:inline">{profile?.nome ?? t("nav.profile")}</span>
              <RoleBadge role={topRole(user?.id)} className="hidden sm:inline-flex" />
              {rolesOf(user?.id).map((r) => (
                <CustomRoleBadge key={r.id} role={r} className="hidden sm:inline-flex" />
              ))}
               <ThemedIcon slot="profile" className="h-4 w-4 text-muted-foreground sm:hidden" />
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
              className="grid place-items-center h-9 w-9 rounded-lg border border-border/70 bg-card/60 text-muted-foreground hover:border-destructive/50 hover:text-destructive transition"
              aria-label="Sair"
            >
               <ThemedIcon slot="logout" className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>
      {settings.announcement?.trim() && (
        <div className="border-b border-primary/30 bg-primary/10 px-4 py-2 text-center text-sm font-semibold text-primary">
          {settings.announcement}
        </div>
      )}
      <Outlet />
      {settings.footer_text?.trim() && (
        <footer className="mt-8 border-t border-border/60 px-4 py-6 text-center text-xs text-muted-foreground">
          {settings.footer_text}
        </footer>
      )}
      {settings.show_chat && <ChatPanel />}
    </div>
  );
}

