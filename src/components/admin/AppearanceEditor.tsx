import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Loader2, Save, Sparkles, Upload, Wand2 } from "lucide-react";
import {
  DEFAULT_SETTINGS,
  FONT_OPTIONS,
  useSiteSettings,
  themeVars,
  type SiteSettings,
} from "@/hooks/use-site-settings";
import { fileToAvatarDataUrl } from "@/lib/image";
import { LANGS } from "@/lib/i18n";

const PRESETS: { name: string; patch: Partial<SiteSettings> }[] = [
  {
    name: "Ouro Imperial",
    patch: { accent_hue: 78, bg_hex: "#0e1016", card_hex: "#171a23", border_hex: "#2b3040", font_display: "Cinzel", font_body: "Inter", radius_px: 10 },
  },
  {
    name: "Cyber Neon",
    patch: { accent_hue: 195, bg_hex: "#07090f", card_hex: "#0e1420", border_hex: "#1d2b3d", font_display: "Orbitron", font_body: "Rajdhani", radius_px: 4 },
  },
  {
    name: "Sangue Real",
    patch: { accent_hue: 20, bg_hex: "#120a0c", card_hex: "#1c1113", border_hex: "#3a1f23", font_display: "Playfair Display", font_body: "Inter", radius_px: 14 },
  },
  {
    name: "Jade Sombria",
    patch: { accent_hue: 150, bg_hex: "#08110e", card_hex: "#0f1a16", border_hex: "#1f3229", font_display: "Bebas Neue", font_body: "Space Grotesk", radius_px: 8 },
  },
];

export function AppearanceEditor() {
  const { settings, loaded } = useSiteSettings();
  const [form, setForm] = useState<SiteSettings>(DEFAULT_SETTINGS);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const logoRef = useRef<HTMLInputElement>(null);
  const touched = useRef(false);

  useEffect(() => {
    if (loaded && !touched.current) setForm(settings);
  }, [loaded, settings]);

  function set<K extends keyof SiteSettings>(key: K, value: SiteSettings[K]) {
    touched.current = true;
    setForm((f) => ({ ...f, [key]: value }));
  }

  function applyPreset(patch: Partial<SiteSettings>) {
    touched.current = true;
    setForm((f) => ({ ...f, ...patch }));
    toast.success("Preset aplicado — clique em Salvar");
  }

  async function save() {
    setSaving(true);
    const { error } = await supabase
      .from("site_settings")
      .update({
        site_name: form.site_name.trim() || "Boss Tracker",
        tagline: form.tagline.trim() || "Painel de spawns semanais",
        logo_url: form.logo_url?.trim() || null,
        footer_text: form.footer_text?.trim() || null,
        bg_hex: form.bg_hex?.trim() || null,
        card_hex: form.card_hex?.trim() || null,
        border_hex: form.border_hex?.trim() || null,
        font_display: form.font_display || "Cinzel",
        font_body: form.font_body || "Inter",
        radius_px: Number(form.radius_px) || 10,
        login_bg_url: form.login_bg_url?.trim() || null,
        login_title: form.login_title?.trim() || null,
        login_subtitle: form.login_subtitle?.trim() || null,
        show_google: form.show_google,
        show_invocations: form.show_invocations,
        default_lang: form.default_lang,
        accent_hue: Number(form.accent_hue) || DEFAULT_SETTINGS.accent_hue,
      })
      .eq("id", true);
    setSaving(false);
    if (error) return toast.error(error.message);
    touched.current = false;
    toast.success("Tema salvo!");
  }

  return (
    <section className="panel mb-6 p-4">
      <div className="mb-1 flex items-center gap-2">
        <Wand2 className="h-4 w-4 text-primary" />
        <h2 className="font-semibold">Tema & tela de login</h2>
      </div>
      <p className="mb-4 text-xs text-muted-foreground">
        Edite a marca, as cores, a imagem e os textos exibidos na entrada do site.
      </p>

      <div className="mb-5 grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="text-[10px] font-bold uppercase tracking-[0.15em] text-muted-foreground">Nome do site</span>
          <input value={form.site_name} onChange={(e) => set("site_name", e.target.value)} maxLength={50} className="mt-1.5 w-full rounded-md border border-border bg-input px-3 py-2 text-sm outline-none focus:border-primary" />
        </label>
        <label className="block">
          <span className="text-[10px] font-bold uppercase tracking-[0.15em] text-muted-foreground">Frase curta</span>
          <input value={form.tagline} onChange={(e) => set("tagline", e.target.value)} maxLength={80} className="mt-1.5 w-full rounded-md border border-border bg-input px-3 py-2 text-sm outline-none focus:border-primary" />
        </label>
        <div className="sm:col-span-2">
          <span className="text-[10px] font-bold uppercase tracking-[0.15em] text-muted-foreground">Logo do site</span>
          <div className="mt-1.5 flex flex-wrap items-center gap-2">
            {form.logo_url && <img src={form.logo_url} alt="Prévia da logo" className="h-10 w-10 rounded-md border border-border object-cover" />}
            <input value={(form.logo_url ?? "").startsWith("data:") ? "" : (form.logo_url ?? "")} onChange={(e) => set("logo_url", e.target.value)} placeholder="https://..." className="min-w-[200px] flex-1 rounded-md border border-border bg-input px-3 py-2 text-sm outline-none focus:border-primary" />
            <input ref={logoRef} type="file" accept="image/*" className="hidden" onChange={async (e) => {
              const f = e.target.files?.[0];
              e.currentTarget.value = "";
              if (!f) return;
              setUploading(true);
              try { set("logo_url", await fileToAvatarDataUrl(f, 320, 0.88)); toast.success("Logo carregada — clique em Salvar"); }
              catch (err) { toast.error(err instanceof Error ? err.message : "Falha ao carregar logo"); }
              finally { setUploading(false); }
            }} />
            <button type="button" onClick={() => logoRef.current?.click()} disabled={uploading} className="btn btn-sm"><Upload className="h-3.5 w-3.5" /> Enviar</button>
            {form.logo_url && <button type="button" onClick={() => set("logo_url", null)} className="btn btn-sm btn-danger">Remover</button>}
          </div>
        </div>
      </div>

      <div className="mb-5">
        <span className="text-[10px] font-bold uppercase tracking-[0.15em] text-muted-foreground">
          Presets prontos
        </span>
        <div className="mt-2 flex flex-wrap gap-2">
          {PRESETS.map((p) => (
            <button
              key={p.name}
              type="button"
              onClick={() => applyPreset(p.patch)}
              className="inline-flex items-center gap-2 rounded-md border border-border bg-secondary/50 px-3 py-1.5 text-xs font-semibold hover:border-primary/60 hover:text-primary"
            >
              <Sparkles className="h-3.5 w-3.5" />
              {p.name}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        {(
          [
            ["bg_hex", "Fundo"],
            ["card_hex", "Cards"],
            ["border_hex", "Bordas"],
          ] as const
        ).map(([key, label]) => (
          <label key={key} className="block">
            <span className="text-[10px] font-bold uppercase tracking-[0.15em] text-muted-foreground">
              {label}
            </span>
            <div className="mt-1.5 flex items-center gap-2">
              <input
                type="color"
                value={(form[key] as string | null) ?? "#151821"}
                onChange={(e) => set(key, e.target.value)}
                className="h-9 w-12 cursor-pointer rounded border border-border bg-transparent"
              />
              <input
                value={(form[key] as string | null) ?? ""}
                onChange={(e) => set(key, e.target.value)}
                placeholder="padrão"
                className="min-w-0 flex-1 rounded-md border border-border bg-input px-2 py-2 text-xs outline-none focus:border-primary"
              />
              {form[key] && (
                <button
                  type="button"
                  onClick={() => set(key, null)}
                  className="text-[10px] font-semibold text-muted-foreground hover:text-destructive"
                >
                  reset
                </button>
              )}
            </div>
          </label>
        ))}
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-3">
        {(
          [
            ["font_display", "Fonte dos títulos"],
            ["font_body", "Fonte do texto"],
          ] as const
        ).map(([key, label]) => (
          <label key={key} className="block">
            <span className="text-[10px] font-bold uppercase tracking-[0.15em] text-muted-foreground">
              {label}
            </span>
            <select
              value={form[key]}
              onChange={(e) => set(key, e.target.value)}
              className="mt-1.5 w-full rounded-md border border-border bg-input px-3 py-2 text-sm outline-none focus:border-primary"
            >
              {FONT_OPTIONS.map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </select>
          </label>
        ))}

        <label className="block">
          <span className="text-[10px] font-bold uppercase tracking-[0.15em] text-muted-foreground">
            Cantos ({form.radius_px}px)
          </span>
          <input
            type="range"
            min={0}
            max={24}
            value={form.radius_px}
            onChange={(e) => set("radius_px", Number(e.target.value))}
            className="mt-3 w-full accent-primary"
          />
        </label>
      </div>

      <div
        className="mt-5 overflow-hidden rounded-xl border p-4 sm:p-6"
        style={{
          ...themeVars(form),
          backgroundColor: form.bg_hex ?? "var(--background)",
          backgroundImage: form.login_bg_url ? `linear-gradient(color-mix(in oklch, var(--background) 88%, transparent), color-mix(in oklch, var(--background) 94%, transparent)), url(${form.login_bg_url})` : undefined,
          backgroundSize: "cover",
          backgroundPosition: "center",
          borderColor: form.border_hex ?? "var(--border)",
        }}
      >
        <div
          className="mx-auto max-w-sm rounded-lg border p-5 text-center shadow-panel"
          style={{
            background: form.card_hex ?? "var(--card)",
            borderColor: form.border_hex ?? "var(--border)",
          }}
        >
          <div className="mb-3 flex items-center justify-center gap-2">
            {form.logo_url ? <img src={form.logo_url} alt="" className="h-8 w-8 rounded-md object-cover" /> : <Wand2 className="h-5 w-5 text-primary" />}
            <span className="text-xs font-semibold">{form.site_name || "Boss Tracker"}</span>
          </div>
          <div
            className="text-xl"
            style={{
              fontFamily: `"${form.font_display}", serif`,
              color: `oklch(0.78 0.16 ${form.accent_hue})`,
            }}
          >
            {form.login_title || form.site_name || "Boss Tracker"}
          </div>
          <p
            className="mt-1 text-xs text-muted-foreground"
            style={{ fontFamily: `"${form.font_body}", sans-serif` }}
          >
            {form.login_subtitle || form.tagline}
          </p>
          <div className="mt-4 grid grid-cols-2 gap-1 rounded-md border border-border bg-secondary/50 p-1 text-xs"><span className="rounded bg-primary py-1.5 font-bold text-primary-foreground">Entrar</span><span className="py-1.5 text-muted-foreground">Criar conta</span></div>
          <div className="mt-3 h-8 rounded-md border border-border bg-input/80" />
          <div className="mt-2 h-8 rounded-md border border-border bg-input/80" />
          <div className="mt-3 rounded-md bg-primary py-2 text-xs font-bold text-primary-foreground">ENTRAR NO PAINEL</div>
        </div>
      </div>

      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="text-[10px] font-bold uppercase tracking-[0.15em] text-muted-foreground">
            Título da tela de login
          </span>
          <input
            value={form.login_title ?? ""}
            onChange={(e) => set("login_title", e.target.value)}
            maxLength={60}
            placeholder={form.site_name}
            className="mt-1.5 w-full rounded-md border border-border bg-input px-3 py-2 text-sm outline-none focus:border-primary"
          />
        </label>

        <label className="block sm:col-span-2">
          <span className="text-[10px] font-bold uppercase tracking-[0.15em] text-muted-foreground">Texto do rodapé</span>
          <input value={form.footer_text ?? ""} onChange={(e) => set("footer_text", e.target.value)} maxLength={120} placeholder="Mensagem opcional no final do site" className="mt-1.5 w-full rounded-md border border-border bg-input px-3 py-2 text-sm outline-none focus:border-primary" />
        </label>
        <label className="block">
          <span className="text-[10px] font-bold uppercase tracking-[0.15em] text-muted-foreground">
            Subtítulo da tela de login
          </span>
          <input
            value={form.login_subtitle ?? ""}
            onChange={(e) => set("login_subtitle", e.target.value)}
            maxLength={160}
            placeholder="Frase de apresentação"
            className="mt-1.5 w-full rounded-md border border-border bg-input px-3 py-2 text-sm outline-none focus:border-primary"
          />
        </label>

        <div className="sm:col-span-2">
          <span className="text-[10px] font-bold uppercase tracking-[0.15em] text-muted-foreground">
            Imagem de fundo do login
          </span>
          <div className="mt-1.5 flex flex-wrap items-center gap-2">
            <input
              value={(form.login_bg_url ?? "").startsWith("data:") ? "" : (form.login_bg_url ?? "")}
              onChange={(e) => set("login_bg_url", e.target.value)}
              placeholder="https://..."
              className="min-w-[200px] flex-1 rounded-md border border-border bg-input px-3 py-2 text-sm outline-none focus:border-primary"
            />
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                e.currentTarget.value = "";
                if (!f) return;
                setUploading(true);
                try {
                  set("login_bg_url", await fileToAvatarDataUrl(f, 1280, 0.72));
                  toast.success("Imagem carregada — clique em Salvar");
                } catch (err) {
                  toast.error(err instanceof Error ? err.message : "Falha ao carregar imagem");
                } finally {
                  setUploading(false);
                }
              }}
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={uploading}
              className="inline-flex items-center gap-2 rounded-md border border-border bg-secondary/60 px-3 py-2 text-xs font-semibold hover:border-primary/60 disabled:opacity-50"
            >
              {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
              Enviar
            </button>
            {form.login_bg_url && (
              <button
                type="button"
                onClick={() => set("login_bg_url", null)}
                className="text-xs font-semibold text-muted-foreground hover:text-destructive"
              >
                remover
              </button>
            )}
          </div>
        </div>

        <label className="block">
          <span className="text-[10px] font-bold uppercase tracking-[0.15em] text-muted-foreground">
            Idioma padrão
          </span>
          <select
            value={form.default_lang}
            onChange={(e) => set("default_lang", e.target.value)}
            className="mt-1.5 w-full rounded-md border border-border bg-input px-3 py-2 text-sm outline-none focus:border-primary"
          >
            {LANGS.map((l) => (
              <option key={l.code} value={l.code}>
                {l.flag} {l.label}
              </option>
            ))}
          </select>
        </label>

        <div className="grid content-end gap-2">
          {(
            [
              ["show_google", "Botão de login com Google"],
              ["show_invocations", "Sistema de invocação e reações"],
            ] as const
          ).map(([key, label]) => (
            <label key={key} className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={form[key]}
                onChange={(e) => set(key, e.target.checked)}
                className="h-4 w-4 accent-primary"
              />
              {label}
            </label>
          ))}
        </div>
      </div>

      <button
        onClick={save}
        disabled={saving}
        className="mt-5 inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-bold text-primary-foreground hover:opacity-90 disabled:opacity-50"
      >
        {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
        Salvar tema
      </button>
    </section>
  );
}
