import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export type SiteSettings = {
  site_name: string;
  tagline: string;
  accent_hue: number;
  announcement: string | null;
  background_url: string | null;
  default_region: string;
  logo_url: string | null;
  footer_text: string | null;
  show_chat: boolean;
  show_nft: boolean;
  bg_hex: string | null;
  card_hex: string | null;
  border_hex: string | null;
  font_display: string;
  font_body: string;
  radius_px: number;
  login_bg_url: string | null;
  login_title: string | null;
  login_subtitle: string | null;
  show_google: boolean;
  show_invocations: boolean;
  default_lang: string;
};

export const DEFAULT_SETTINGS: SiteSettings = {
  site_name: "Boss Tracker",
  tagline: "Painel de spawns semanais",
  accent_hue: 42,
  announcement: null,
  background_url: null,
  default_region: "SA",
  logo_url: null,
  footer_text: null,
  show_chat: true,
  show_nft: true,
  bg_hex: null,
  card_hex: null,
  border_hex: null,
  font_display: "Cinzel",
  font_body: "Inter",
  radius_px: 10,
  login_bg_url: null,
  login_title: null,
  login_subtitle: null,
  show_google: true,
  show_invocations: true,
  default_lang: "pt",
};

export const FONT_OPTIONS = [
  "Sora",
  "Manrope",
  "Cinzel",
  "Inter",
  "Orbitron",
  "Bebas Neue",
  "Playfair Display",
  "Rajdhani",
  "Space Grotesk",
];

const COLS =
  "site_name,tagline,accent_hue,announcement,background_url,default_region,logo_url,footer_text,show_chat,show_nft,bg_hex,card_hex,border_hex,font_display,font_body,radius_px,login_bg_url,login_title,login_subtitle,show_google,show_invocations,default_lang";

/** Variáveis CSS derivadas das configurações — aplique no container raiz. */
export function themeVars(s: SiteSettings): React.CSSProperties {
  const vars: Record<string, string> = {
    "--primary": `oklch(0.78 0.16 ${s.accent_hue})`,
    "--accent": `oklch(0.32 0.06 ${s.accent_hue})`,
    "--ring": `oklch(0.78 0.16 ${s.accent_hue})`,
    "--radius": `${(s.radius_px ?? 10) / 16}rem`,
    "--font-display": `"${s.font_display || "Cinzel"}", Georgia, serif`,
    "--font-sans": `"${s.font_body || "Inter"}", ui-sans-serif, system-ui, sans-serif`,
  };
  if (s.bg_hex) vars["--background"] = s.bg_hex;
  if (s.card_hex) {
    vars["--card"] = s.card_hex;
    vars["--popover"] = s.card_hex;
    vars["--secondary"] = s.card_hex;
    vars["--muted"] = s.card_hex;
  }
  if (s.border_hex) vars["--border"] = s.border_hex;
  return vars as React.CSSProperties;
}

export function useSiteSettings() {
  const [settings, setSettings] = useState<SiteSettings>(DEFAULT_SETTINGS);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      const { data } = await supabase.from("site_settings").select(COLS).maybeSingle();
      if (!active) return;
      if (data) setSettings({ ...DEFAULT_SETTINGS, ...(data as SiteSettings) });
      setLoaded(true);
    }
    load();
    const ch = supabase
      .channel(`settings-live-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "site_settings" }, () => load());
    ch.subscribe();
    return () => {
      active = false;
      supabase.removeChannel(ch);
    };
  }, []);

  return { settings, loaded };
}
