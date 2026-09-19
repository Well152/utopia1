import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { KeyRound, Loader2, ShieldCheck } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { useSiteSettings, themeVars } from "@/hooks/use-site-settings";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Nova senha — Boss Tracker Utopia" },
      { name: "description", content: "Defina uma nova senha para sua conta do Boss Tracker." },
      { property: "og:title", content: "Nova senha — Boss Tracker Utopia" },
      { property: "og:description", content: "Defina uma nova senha para sua conta do Boss Tracker." },
    ],
  }),
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const navigate = useNavigate();
  const { t } = useI18n();
  const { settings } = useSiteSettings();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (password !== confirm) return toast.error(t("reset.mismatch"));
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success(t("reset.done"));
    navigate({ to: "/painel" });
  }

  return (
    <main
      className="site-theme min-h-screen grid place-items-center bg-background px-4 py-10"
      data-theme={settings.theme_preset}
      data-layout={settings.layout_preset}
      data-density={settings.content_density}
      style={themeVars(settings)}
    >
      <div className="w-full max-w-md rounded-2xl border border-border/70 bg-card/80 p-6 shadow-panel backdrop-blur-xl sm:p-8">
        <div className="mb-6 flex flex-col items-center gap-2 text-center">
          <div className="grid h-12 w-12 place-items-center rounded-full border border-primary/30 bg-primary/10">
            <ShieldCheck className="h-6 w-6 text-primary" />
          </div>
          <h1 className="font-display text-2xl gold-text">{t("reset.title")}</h1>
        </div>

        <form onSubmit={onSubmit} className="space-y-4">
          {[
            { label: t("reset.new"), value: password, set: setPassword },
            { label: t("reset.confirm"), value: confirm, set: setConfirm },
          ].map((f) => (
            <label key={f.label} className="block">
              <span className="text-[10px] font-bold uppercase tracking-[0.15em] text-muted-foreground">
                {f.label}
              </span>
              <div className="mt-1.5 flex items-center gap-2 rounded-lg border border-border bg-input/70 px-3 py-2.5 focus-within:border-primary/70 transition">
                <KeyRound className="h-4 w-4 text-primary/70" />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={f.value}
                  onChange={(e) => f.set(e.target.value)}
                  placeholder="••••••••"
                  className="w-full bg-transparent text-sm outline-none"
                />
              </div>
            </label>
          ))}

          <button
            type="submit"
            disabled={busy}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-primary py-3 text-sm font-bold uppercase tracking-wider text-primary-foreground hover:opacity-90 disabled:opacity-50"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
            {t("reset.save")}
          </button>
        </form>
      </div>
    </main>
  );
}
