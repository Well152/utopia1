import { Outlet, createFileRoute, useNavigate, Link, useRouterState } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { Loader2 } from "lucide-react";
import { ProIcon, type ProIconName } from "@/components/ProIcon";
import { useBosses } from "@/hooks/use-bosses";
import { useRegion } from "@/hooks/use-region";
import { useSpawnAlerts } from "@/hooks/use-spawn-alerts";
import { LissProvider, LissStage } from "@/components/MascotAssistant";
import { SiteEffects } from "@/components/SiteEffects";
import { VoicePicker } from "@/components/VoicePicker";
import { GrantCelebration } from "@/components/GrantCelebration";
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

  // Borda de foco só para quem navega pelo teclado (Tab/setas). Clicar com o mouse
  // e depois apertar Alt/Ctrl/Shift não deve deixar contorno no botão.
  useEffect(() => {
    const root = document.documentElement;
    const NAV = new Set(["Tab", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Home", "End", "PageUp", "PageDown"]);
    const onKey = (e: KeyboardEvent) => { if (NAV.has(e.key)) root.dataset.input = "keyboard"; };
    const onPointer = () => { root.dataset.input = "pointer"; };
    root.dataset.input = "pointer";
    window.addEventListener("keydown", onKey, true);
    window.addEventListener("pointerdown", onPointer, true);
    return () => { window.removeEventListener("keydown", onKey, true); window.removeEventListener("pointerdown", onPointer, true); };
  }, []);

  // avisos da Arena em qualquer página: convite recebido e quem te atacou
  useEffect(() => {
    if (!user) return;
    const ch = supabase
      .channel(`arena-notify-${user.id}`)
      .on("postgres_changes" as never, { event: "INSERT", schema: "public", table: "arena_invites", filter: `to_user=eq.${user.id}` } as never, async (p: { new: { from_user: string } }) => {
        const { data } = await supabase.from("profiles").select("nome").eq("id", p.new.from_user).maybeSingle();
        toast(`⚔️ ${data?.nome ?? "Um membro"} te desafiou na Arena!`, { action: { label: "Ver", onClick: () => navigate({ to: "/arena" }) }, duration: 12000 });
      })
      .on("postgres_changes" as never, { event: "INSERT", schema: "public", table: "arena_battles", filter: `defender=eq.${user.id}` } as never, async (p: { new: { attacker: string; attacker_won: boolean; delta: number } }) => {
        const { data } = await supabase.from("profiles").select("nome").eq("id", p.new.attacker).maybeSingle();
        const nome = data?.nome ?? "Um membro";
        toast(p.new.attacker_won ? `🛡️ ${nome} atacou seu grupo e venceu (-${p.new.delta})` : `🛡️ ${nome} atacou seu grupo e perdeu! (+${p.new.delta})`, { action: { label: "Revanche", onClick: () => navigate({ to: "/arena" }) } });
      })
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [user, navigate]);
  const { topRole, meIsAdmin } = useRoles();
  const meIsStaff = ["owner", "admin", "gm", "mod"].includes(topRole(user?.id) ?? "");
  const { settings } = useSiteSettings();
  const { rolesOf } = useCustomRoles();
  const { t } = useI18n();
  const [profile, setProfile] = useState<{ nome: string; avatar_url: string | null } | null>(null);
  const { region } = useRegion();
  const { bosses } = useBosses(region);
  const alerts = useSpawnAlerts(bosses, region);
  const pathname = useRouterState({ select: (st) => st.location.pathname });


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
      // "storage:..." = foto que ficou no armazenamento antigo do Lovable (não existe mais): troca pela foto da conta
      const brokenPhoto = !!data.avatar_url && data.avatar_url.startsWith("storage:");
      if ((!data.avatar_url || brokenPhoto) && accountPhoto) {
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
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "profiles", filter: `id=eq.${user.id}` }, (payload) => {
        // o "estou online" também muda a linha: só recarrega se o nome ou a foto mudaram
        const row = payload.new as { nome?: string | null; avatar_url?: string | null };
        setProfile((prev) => {
          if (!prev || ((row.nome !== undefined && row.nome !== prev.nome) || (row.avatar_url && row.avatar_url !== prev.avatar_url))) void loadProfile();
          return prev;
        });
      })
      .subscribe();
    window.addEventListener("profile-updated", loadProfile);
    return () => {
      active = false;
      window.removeEventListener("profile-updated", loadProfile);
      supabase.removeChannel(channel);
    };
  }, [user]);

  const clearMine = async () => {
    if (!user) return;
    if (!confirm("Remover TODAS as suas marcações de hoje?")) return;
    const { error } = await supabase.from("boss_kills").delete().eq("user_id", user.id).eq("kill_date", todayBR());
    if (error) return toast.error(error.message);
    toast.success("Suas marcações de hoje foram removidas");
  };
  const logout = async () => {
    await supabase.auth.signOut();
    toast.success("Sessão encerrada");
    navigate({ to: "/auth" });
  };

  type NavItem = { to: string; label: string; short: string; icon: ProIconName };
  const navGroups: { title: string; items: NavItem[] }[] = [
    {
      title: "Guilda",
      items: [
        { to: "/painel", label: "Painel de bosses", short: "Painel", icon: "dashboard" },
        ...(meIsStaff
          ? [
              { to: "/gold", label: "Painel Gold", short: "Gold", icon: "crown" as ProIconName },
              { to: "/war", label: "Painel War", short: "War", icon: "swords" as ProIconName },
              { to: "/sorteio", label: "Sorteio", short: "Sorteio", icon: "sparkles" as ProIconName },
              { to: "/formularios", label: "Formulários", short: "Forms", icon: "check" as ProIconName },
            ]
          : []),
        { to: "/ranking", label: "Ranking", short: "Ranking", icon: "trophy" },
        { to: "/aventura", label: "Aventura", short: "Jogo", icon: "gamepad" },
        { to: "/arena", label: "Arena", short: "Arena", icon: "swords" },
        { to: "/exploracao", label: "Exploração", short: "Explorar", icon: "compass" },
        { to: "/membros", label: "Membros", short: "Membros", icon: "users" },
        { to: "/estatisticas", label: "Estatísticas", short: "Stats", icon: "chart" },
        { to: "/apoiar", label: "Apoiar o site", short: "Apoiar", icon: "heart" },
      ],
    },
    {
      title: "Ferramentas",
      items: [
        ...(settings.show_invocations ? [{ to: "/invocacao", label: t("nav.invocations"), short: "Invocação", icon: "sparkles" }] : []),
        { to: "/nick", label: t("nav.searchNick"), short: "Nick", icon: "search" },
        { to: "/neutropia", label: "Neutropia", short: "Neutropia", icon: "chat" },
        ...(settings.show_nft ? [{ to: "/nft", label: t("nav.nft"), short: "NFT", icon: "gem" }] : []),
        ...(meIsAdmin ? [{ to: "/admin", label: t("nav.admin"), short: "Admin", icon: "shield" }] : []),
      ],
    },
  ];
  const mobileItems = navGroups.flatMap((g) => g.items);
  const onPainel = pathname.startsWith("/painel");

  if (loading || !session) {
    return (
      <div className="min-h-screen grid place-items-center">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }



  return (
    <LissProvider value={{ bosses, region, userId: user?.id, nome: profile?.nome, alertsOn: alerts.enabled, toggleAlerts: alerts.toggle, name: settings.mascot_name || "Liss", enabled: settings.show_mascot }}>
    <div
      className="site-theme command-shell min-h-screen bg-cover bg-center bg-fixed"
      data-shell="sidebar"
      data-anim={settings.animations_on ? "on" : "off"}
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
      {/* ---------- Menu lateral (computador) ---------- */}
      <aside className="app-sidebar fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r border-border/50 lg:flex">
        <Link to="/painel" className="flex items-center gap-3 px-5 pb-5 pt-6">
          {settings.logo_url ? (
            <img src={settings.logo_url} alt={settings.site_name} className="h-10 w-10 rounded-xl border border-primary/40 object-cover shadow-glow" />
          ) : (
            <div className="grid h-10 w-10 place-items-center rounded-xl border border-primary/40 bg-primary/15">
              <ThemedIcon slot="brand" className="text-primary" />
            </div>
          )}
          <div className="min-w-0 leading-tight">
            <div className="truncate text-lg font-bold tracking-tight brand-text">{settings.site_name}</div>
            <div className="truncate text-[10px] font-medium uppercase tracking-[0.18em] text-muted-foreground">{settings.tagline}</div>
          </div>
        </Link>

        <nav className="flex-1 space-y-6 overflow-y-auto px-3 pb-4">
          {navGroups.map((g) => (
            <div key={g.title}>
              <p className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground/70">{g.title}</p>
              <ul className="space-y-0.5">
                {g.items.map((it) => (
                  <li key={it.to}>
                    <Link to={it.to} className="side-link" activeProps={{ className: "side-link side-link-active" }}>
                      <span className="side-ico"><ProIcon name={it.icon} size={17} /></span>
                      <span>{it.label}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>

        {!onPainel && <LissStage compact className="mx-3" />}
        <div className="space-y-2 border-t border-border/50 p-3">
          <button onClick={alerts.toggle} className={`side-link w-full ${alerts.enabled ? "side-link-on" : ""}`}>
            <span className="side-ico"><ProIcon name={alerts.enabled ? "bell" : "bellOff"} size={17} /></span>
            <span className="flex-1 text-left">Alerta de spawn</span>
            <span className={`toggle ${alerts.enabled ? "toggle-on" : ""}`} />
          </button>
          {alerts.enabled && (
            <div className="flex items-center gap-1 px-3 text-[11px] text-muted-foreground">
              Avisar
              {[2, 5, 10, 15].map((m) => (
                <button
                  key={m}
                  onClick={() => alerts.setMinutes(m)}
                  className={`rounded-md px-1.5 py-0.5 font-semibold ${alerts.minutes === m ? "bg-primary/20 text-primary" : "hover:text-foreground"}`}
                >
                  {m}m
                </button>
              ))}
              antes
            </div>
          )}
          <div className="flex items-center gap-2">
            <Link to="/perfil" className="flex min-w-0 flex-1 items-center gap-2.5 rounded-xl border border-border/60 bg-card/50 p-2 transition hover:border-primary/40">
              <Avatar url={profile?.avatar_url} nome={profile?.nome ?? "?"} className="h-9 w-9 rounded-full" textClass="text-[10px]" />
              <span className="min-w-0">
                <span className="block truncate text-sm font-semibold text-foreground">{profile?.nome ?? t("nav.profile")}</span>
                <span className="mt-0.5 flex items-center gap-1"><RoleBadge role={topRole(user?.id)} compact />{rolesOf(user?.id).slice(0, 4).map((r) => <CustomRoleBadge key={r.id} role={r} compact />)}</span>
              </span>
            </Link>
            <button onClick={clearMine} className="icon-btn" title={t("nav.clear")} aria-label={t("nav.clear")}>
              <ProIcon name="eraser" size={17} />
            </button>
            <button onClick={logout} className="icon-btn hover:!text-destructive" title="Sair" aria-label="Sair">
              <ProIcon name="logout" size={17} />
            </button>
          </div>
          <LanguageSelect className="w-full justify-center" />
        </div>
      </aside>

      {/* ---------- Topo (celular/tablet) ---------- */}
      <header className="sticky top-0 z-40 flex items-center justify-between gap-3 border-b border-border/50 bg-background/75 px-4 py-3 backdrop-blur-xl lg:hidden">
        <Link to="/painel" className="flex min-w-0 items-center gap-2.5">
          {settings.logo_url ? (
            <img src={settings.logo_url} alt={settings.site_name} className="h-9 w-9 rounded-lg border border-primary/40 object-cover" />
          ) : (
            <div className="grid h-9 w-9 place-items-center rounded-lg border border-primary/40 bg-primary/15"><ThemedIcon slot="brand" className="text-primary" /></div>
          )}
          <span className="truncate text-base font-bold brand-text">{settings.site_name}</span>
        </Link>
        <div className="flex items-center gap-2">
          <button onClick={alerts.toggle} className={`icon-btn ${alerts.enabled ? "!border-primary/50 !text-primary" : ""}`} aria-label="Alerta de spawn" title="Alerta de spawn">
            <ProIcon name={alerts.enabled ? "bell" : "bellOff"} size={17} />
          </button>
          <Link to="/perfil" aria-label="Perfil">
            <Avatar url={profile?.avatar_url} nome={profile?.nome ?? "?"} className="h-9 w-9 rounded-full border border-border" textClass="text-[10px]" />
          </Link>
          <button onClick={logout} className="icon-btn" aria-label="Sair"><ProIcon name="logout" size={17} /></button>
        </div>
      </header>

      <div className="lg:pl-64">
        {settings.announcement?.trim() && (
          <div className="border-b border-primary/30 bg-gradient-to-r from-primary/15 via-primary/5 to-transparent px-4 py-2.5 text-center text-sm font-medium text-foreground">
            {settings.announcement}
          </div>
        )}
        <div className="pb-24 lg:pb-0">
          <Outlet />
        </div>
        {settings.footer_text?.trim() && (
          <footer className="border-t border-border/50 px-4 py-6 pb-24 text-center text-xs text-muted-foreground lg:pb-6">
            {settings.footer_text}
          </footer>
        )}
      </div>

      {/* ---------- Barra inferior (celular) ---------- */}
      <nav className="mobile-nav fixed inset-x-0 bottom-0 z-40 flex items-stretch gap-1 overflow-x-auto border-t border-border/60 px-2 pb-[max(env(safe-area-inset-bottom),0.5rem)] pt-2 lg:hidden">
        {mobileItems.map((it) => (
          <Link key={it.to} to={it.to} className="mobile-link" activeProps={{ className: "mobile-link mobile-link-active" }}>
            <span className="mobile-ico"><ProIcon name={it.icon} size={20} /></span>
            <span>{it.short}</span>
          </Link>
        ))}
      </nav>

      <SiteEffects petals={settings.show_petals} intensity={settings.effect_strength} animations={settings.animations_on} />
      <VoicePicker />
      <GrantCelebration />
      {settings.show_chat && <ChatPanel />}
    </div>
    </LissProvider>
  );
}

