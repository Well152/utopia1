import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Swords, ShieldCheck, Loader2, Mail, KeyRound, User2, ArrowLeft, CheckCircle2 } from "lucide-react";
import { useSiteSettings, themeVars } from "@/hooks/use-site-settings";
import { useI18n } from "@/lib/i18n";
import { LanguageSelect } from "@/components/LanguageSelect";
import { Avatar } from "@/components/Avatar";
import { Checkbox } from "@/components/ui/checkbox";
import { ThemedIcon } from "@/components/ThemedIcon";
import {
  forgetAccount,
  readRememberedAccount,
  rememberAccount,
  REMEMBER_LOGIN_KEY,
  type RememberedAccount,
} from "@/lib/remembered-account";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Entrar — Boss Tracker Utopia" },
      {
        name: "description",
        content: "Entre ou crie sua conta para acompanhar os spawns de boss do Mir4 com a guilda.",
      },
      { property: "og:title", content: "Entrar — Boss Tracker Utopia" },
      {
        property: "og:description",
        content: "Entre ou crie sua conta para acompanhar os spawns de boss do Mir4 com a guilda.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: "Entrar — Boss Tracker Utopia" },
      {
        name: "twitter:description",
        content: "Entre ou crie sua conta para acompanhar os spawns de boss do Mir4 com a guilda.",
      },
    ],
  }),
  component: AuthPage,
});

type Mode = "login" | "signup" | "forgot";

function AuthPage() {
  const navigate = useNavigate();
  const { settings } = useSiteSettings();
  const { t } = useI18n();
  const [mode, setMode] = useState<Mode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [nome, setNome] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [rememberLogin, setRememberLogin] = useState(true);
  const [remembered, setRemembered] = useState<RememberedAccount | null>(null);

  useEffect(() => {
    const account = readRememberedAccount();
    setRemembered(account);
    setRememberLogin(window.localStorage.getItem(REMEMBER_LOGIN_KEY) !== "false");
    if (account) setEmail(account.email);
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) navigate({ to: "/painel" });
    });
  }, [navigate]);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      if (mode === "forgot") {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (error) throw error;
        setSent(true);
        toast.success(t("auth.sent"));
      } else if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: window.location.origin,
            data: { nome: nome || email.split("@")[0] },
          },
        });
        if (error) throw error;
        if (data.session) {
          toast.success(t("auth.created"));
          navigate({ to: "/painel" });
        } else {
          setSent(true);
          toast.success("Conta criada. Confirme seu e-mail para entrar.");
        }
      } else {
        const { data, error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        if (rememberLogin) {
          window.localStorage.setItem(REMEMBER_LOGIN_KEY, "true");
          const { data: profile } = await supabase
            .from("profiles")
            .select("nome,avatar_url")
            .eq("id", data.user.id)
            .maybeSingle();
          rememberAccount({
            email: data.user.email ?? email,
            nome: profile?.nome ?? data.user.user_metadata?.nome ?? email.split("@")[0],
            avatarUrl: profile?.avatar_url ?? data.user.user_metadata?.avatar_url ?? data.user.user_metadata?.picture ?? null,
          });
        } else {
          forgetAccount();
        }
        toast.success(t("auth.welcome"));
        navigate({ to: "/painel" });
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao autenticar");
    } finally {
      setBusy(false);
    }
  };

  const onGoogle = async () => {
    setBusy(true);
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: `${window.location.origin}/painel` },
      });
      if (error) throw error;
      // O Supabase redireciona para o Google; ao voltar, a sessão é criada automaticamente.
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro no login Google");
      setBusy(false);
    }
  };

  const bg = settings.login_bg_url || settings.background_url;

  return (
    <main
      className="site-theme relative min-h-screen overflow-hidden bg-background"
      data-theme={settings.theme_preset}
      data-layout={settings.layout_preset}
      data-density={settings.content_density}
      style={themeVars(settings)}
    >
      <div
        className="absolute inset-0 bg-cover bg-center"
        style={{ backgroundImage: bg ? `url(${bg})` : undefined }}
      />
      <div className="absolute inset-0 bg-background/90" />
      <div className="absolute inset-0 bg-gradient-to-b from-background/55 via-background/85 to-background" />

      <div className="relative z-10 mx-auto flex min-h-screen max-w-7xl flex-col px-4 py-5 sm:px-6 sm:py-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            {settings.logo_url ? (
              <img
                src={settings.logo_url}
                alt={settings.site_name}
                className="h-9 w-9 rounded-md border border-primary/30 object-cover"
              />
            ) : (
              <div className="grid h-9 w-9 place-items-center rounded-md border border-primary/30 bg-primary/10">
                 <ThemedIcon slot="brand" className="text-primary" />
              </div>
            )}
            <span className="font-display text-lg gold-text">{settings.site_name}</span>
          </div>
          <LanguageSelect />
        </div>

        <div className="flex flex-1 items-center justify-center py-8 sm:py-12">
          <section className="w-full max-w-md">
            <div className="rounded-xl border border-border/80 bg-card/90 p-5 shadow-panel backdrop-blur-xl sm:p-8">
              <div className="mb-6 text-center">
                <div className="mx-auto mb-4 grid h-11 w-11 place-items-center rounded-lg border border-primary/30 bg-primary/10 sm:hidden">
                   <ThemedIcon slot="brand" className="text-primary" />
                </div>
                <h1 className="font-display text-2xl gold-text">
                  {settings.login_title || settings.site_name}
                </h1>
                <p className="mt-1.5 text-xs text-muted-foreground">
                  {settings.login_subtitle || settings.tagline}
                </p>
              </div>

              {mode === "login" && remembered && (
                <div className="mb-5 flex items-center gap-3 rounded-lg border border-primary/25 bg-primary/5 p-3">
                  <Avatar url={remembered.avatarUrl} nome={remembered.nome} className="h-11 w-11 border border-primary/30" textClass="text-sm" />
                  <div className="min-w-0 flex-1 text-left">
                    <p className="truncate text-sm font-semibold text-foreground">{remembered.nome}</p>
                    <p className="truncate text-xs text-muted-foreground">{remembered.email}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      forgetAccount();
                      setRemembered(null);
                      setEmail("");
                    }}
                    className="text-xs font-semibold text-muted-foreground transition hover:text-destructive"
                  >
                    Trocar
                  </button>
                </div>
              )}

              {mode !== "forgot" ? (
                <div className="mb-7 grid grid-cols-2 gap-1 rounded-lg border border-border/70 bg-secondary/50 p-1">
                  {(["login", "signup"] as const).map((m) => (
                    <button
                      key={m}
                      onClick={() => setMode(m)}
                      className={`rounded-md py-2 text-sm font-semibold transition ${
                        mode === m
                           ? "bg-primary text-primary-foreground shadow-glow"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {m === "login" ? t("auth.login") : t("auth.signup")}
                    </button>
                  ))}
                </div>
              ) : (
                <button
                  onClick={() => {
                    setMode("login");
                    setSent(false);
                  }}
                  className="mb-5 inline-flex items-center gap-2 text-xs font-semibold text-muted-foreground hover:text-primary"
                >
                  <ArrowLeft className="h-3.5 w-3.5" /> {t("auth.backToLogin")}
                </button>
              )}

              {mode === "forgot" && (
                <div className="mb-4">
                  <h2 className="font-display text-lg text-primary">{t("auth.forgotTitle")}</h2>
                  <p className="mt-1 text-xs text-muted-foreground">{t("auth.forgotDesc")}</p>
                </div>
              )}

              {sent ? (
                <div className="rounded-lg border border-primary/30 bg-primary/10 p-4 text-center text-sm text-primary">
                  <CheckCircle2 className="mx-auto mb-2 h-5 w-5" />
                  {mode === "forgot" ? t("auth.sent") : "Confira seu e-mail para confirmar a conta."}
                </div>
              ) : (
                <form onSubmit={onSubmit} className="space-y-4">
                  {mode === "signup" && (
                    <Field label={t("auth.charName")} icon={<User2 className="h-4 w-4" />}>
                      <input
                        value={nome}
                        onChange={(e) => setNome(e.target.value)}
                        placeholder="Seu nick"
                        className="w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground/60"
                      />
                    </Field>
                  )}

                  <Field label={t("auth.email")} icon={<Mail className="h-4 w-4" />}>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="voce@email.com"
                      className="w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground/60"
                    />
                  </Field>

                  {mode !== "forgot" && (
                    <Field label={t("auth.password")} icon={<KeyRound className="h-4 w-4" />}>
                      <input
                        type="password"
                        required
                        minLength={6}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground/60"
                      />
                    </Field>
                  )}

                  {mode === "login" && (
                    <div className="flex items-center justify-between gap-3">
                      <label className="flex cursor-pointer items-center gap-2 text-xs text-muted-foreground">
                        <Checkbox
                          checked={rememberLogin}
                          onCheckedChange={(checked) => setRememberLogin(checked === true)}
                          aria-label="Manter minha conta salva"
                        />
                        Manter minha conta salva
                      </label>
                      <button
                        type="button"
                        onClick={() => setMode("forgot")}
                        className="text-xs font-semibold text-muted-foreground hover:text-primary"
                      >
                        {t("auth.forgot")}
                      </button>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={busy}
                    className="btn btn-primary w-full py-3 text-sm font-bold uppercase disabled:opacity-50"
                  >
                    {busy ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <ShieldCheck className="h-4 w-4" />
                    )}
                    {mode === "login"
                      ? t("auth.title")
                      : mode === "signup"
                        ? t("auth.signup")
                        : t("auth.sendLink")}
                  </button>
                </form>
              )}

              {settings.show_google && mode !== "forgot" && (
                <>
                  <div className="my-6 flex items-center gap-3">
                    <div className="h-px flex-1 bg-border" />
                    <span className="text-[10px] uppercase tracking-widest text-muted-foreground">
                      {t("auth.or")}
                    </span>
                    <div className="h-px flex-1 bg-border" />
                  </div>

                  <button
                    onClick={onGoogle}
                    disabled={busy}
                    className="btn w-full py-3 text-sm font-semibold disabled:opacity-50"
                  >
                    <svg className="h-4 w-4" viewBox="0 0 48 48">
                      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.9 29.3 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3 0 5.8 1.1 7.9 3l5.7-5.7C34.3 6 29.4 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.3-.4-3.5z"/>
                      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.6 16 18.9 13 24 13c3 0 5.8 1.1 7.9 3l5.7-5.7C34.3 7 29.4 5 24 5 16 5 9.1 9.6 6.3 14.7z"/>
                      <path fill="#4CAF50" d="M24 44c5.2 0 10-2 13.6-5.3l-6.3-5.3C29.2 34.9 26.7 36 24 36c-5.3 0-9.7-3.1-11.3-7.5l-6.5 5C9 40 15.9 44 24 44z"/>
                      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.3-2.3 4.2-4.3 5.4l6.3 5.3C41 34.8 44 29.9 44 24c0-1.3-.1-2.3-.4-3.5z"/>
                    </svg>
                    {t("auth.google")}
                  </button>
                </>
              )}
            </div>

            <p className="mt-4 text-center text-[11px] text-muted-foreground">
              {settings.tagline}
            </p>
          </section>
        </div>
      </div>
    </main>
  );
}

function Field({
  label,
  icon,
  children,
}: {
  label: string;
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="text-[10px] font-bold uppercase tracking-[0.15em] text-muted-foreground">
        {label}
      </span>
      <div className="mt-1.5 flex items-center gap-2 rounded-lg border border-border bg-input/70 px-3 py-2.5 focus-within:border-primary/70 focus-within:shadow-glow transition">
        <span className="text-primary/70">{icon}</span>
        {children}
      </div>
    </label>
  );
}
