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
  theme_preset: string;
  layout_preset: string;
  header_style: string;
  content_density: string;
  card_columns: number;
  foreground_hex: string | null;
  muted_hex: string | null;
  success_hex: string | null;
  warning_hex: string | null;
  danger_hex: string | null;
  shadow_strength: number;
  effect_strength: number;
  icon_pack: string;
  icon_color: string | null;
  icon_size: number;
  icon_stroke: number;
  icon_overrides: Record<string, string>;
  palette: string;
  show_petals: boolean;
  animations_on: boolean;
  show_mascot: boolean;
  mascot_name: string;
  show_discord: boolean;
};

export const DEFAULT_SETTINGS: SiteSettings = {
  site_name: "Utopia",
  tagline: "Painel de spawns semanais",
  accent_hue: 268,
  palette: "grafite",
  show_petals: true,
  animations_on: true,
  show_mascot: true,
  mascot_name: "Liss",
  show_discord: false,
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
  theme_preset: "classic",
  layout_preset: "command",
  header_style: "full",
  content_density: "comfortable",
  card_columns: 3,
  foreground_hex: null,
  muted_hex: null,
  success_hex: null,
  warning_hex: null,
  danger_hex: null,
  shadow_strength: 60,
  effect_strength: 45,
  icon_pack: "pro",
  icon_color: null,
  icon_size: 18,
  icon_stroke: 2,
  icon_overrides: {},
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
  "site_name,tagline,accent_hue,announcement,background_url,default_region,logo_url,footer_text,show_chat,show_nft,bg_hex,card_hex,border_hex,font_display,font_body,radius_px,login_bg_url,login_title,login_subtitle,show_google,show_invocations,default_lang,theme_preset,layout_preset,header_style,content_density,card_columns,foreground_hex,muted_hex,success_hex,warning_hex,danger_hex,shadow_strength,effect_strength,icon_pack,icon_color,icon_size,icon_stroke,icon_overrides,palette,show_petals,animations_on,show_mascot,mascot_name,show_discord";

/** Variáveis CSS derivadas das configurações — aplique no container raiz. */
export function themeVars(s: SiteSettings): React.CSSProperties {
  const vars: Record<string, string> = {
    "--primary": `oklch(0.66 0.15 ${s.accent_hue})`,
    "--accent": `oklch(0.28 0.04 ${s.accent_hue})`,
    "--ring": `oklch(0.66 0.15 ${s.accent_hue})`,
    "--tactical": `oklch(0.66 0.15 ${s.accent_hue})`,
    "--tactical-frost": s.foreground_hex || "oklch(0.95 0.01 90)",
    "--radius": `${(s.radius_px ?? 10) / 16}rem`,
    "--font-display": `"${s.font_display || "Cinzel"}", Georgia, serif`,
    "--font-sans": `"${s.font_body || "Inter"}", ui-sans-serif, system-ui, sans-serif`,
    "--theme-shadow-opacity": `${Math.max(0, Math.min(100, s.shadow_strength)) / 100}`,
    "--theme-effect-opacity": `${Math.max(0, Math.min(100, s.effect_strength)) / 100}`,
    "--theme-icon-size": `${s.icon_size}px`,
    "--theme-icon-stroke": `${s.icon_stroke}`,
  };
  if (s.bg_hex) vars["--background"] = s.bg_hex;
  if (s.card_hex) {
    vars["--card"] = s.card_hex;
    vars["--card-foreground"] = s.foreground_hex || "var(--foreground)";
    vars["--popover"] = s.card_hex;
    vars["--secondary"] = s.card_hex;
    vars["--muted"] = s.card_hex;
  }
  if (s.border_hex) vars["--border"] = s.border_hex;
  if (s.foreground_hex) vars["--foreground"] = s.foreground_hex;
  if (s.muted_hex) vars["--muted-foreground"] = s.muted_hex;
  if (s.success_hex) vars["--success"] = s.success_hex;
  if (s.warning_hex) vars["--warning"] = s.warning_hex;
  if (s.danger_hex) vars["--destructive"] = s.danger_hex;
  if (s.icon_color) vars["--icon-color"] = s.icon_color;
  return vars as React.CSSProperties;
}

/*
 * Loja única das configurações do site.
 * Antes, cada componente que usava o hook (inclusive cada ThemedIcon) baixava a
 * linha inteira de site_settings — que tem o fundo e o logo em base64 (~2,4 MB) —
 * e abria seu próprio canal realtime. Isso estourava o egress do Supabase.
 * Agora: 1 download por aba, guardado no navegador; nas visitas seguintes só
 * conferimos `updated_at` (poucos bytes) e baixamos de novo apenas se mudou.
 */
const CACHE_KEY = "site-settings-cache-v1";
type Store = { settings: SiteSettings; loaded: boolean };
let store: Store = { settings: DEFAULT_SETTINGS, loaded: false };
const listeners = new Set<(s: Store) => void>();
let started = false;

function normalize(data: Partial<SiteSettings>): SiteSettings {
  const next = { ...DEFAULT_SETTINGS, ...(data as SiteSettings) };
  next.icon_overrides = typeof next.icon_overrides === "object" && next.icon_overrides ? next.icon_overrides : {};
  return next;
}
function publish(next: Store) {
  store = next;
  for (const l of listeners) l(store);
}
async function fetchFull(stamp: string | null) {
  const { data } = await supabase.from("site_settings").select(COLS).maybeSingle();
  if (data) {
    const settings = normalize(data as Partial<SiteSettings>);
    publish({ settings, loaded: true });
    try { localStorage.setItem(CACHE_KEY, JSON.stringify({ stamp, data })); } catch { /* cota cheia: segue sem cache */ }
  } else publish({ ...store, loaded: true });
}
async function sync() {
  const { data: head } = await supabase.from("site_settings").select("updated_at").maybeSingle();
  const stamp = (head as { updated_at?: string } | null)?.updated_at ?? null;
  let cached: { stamp: string | null; data: Partial<SiteSettings> } | null = null;
  try { cached = JSON.parse(localStorage.getItem(CACHE_KEY) ?? "null"); } catch { cached = null; }
  if (cached && stamp && cached.stamp === stamp) {
    if (!store.loaded) publish({ settings: normalize(cached.data), loaded: true });
    return;
  }
  await fetchFull(stamp);
}
function start() {
  if (started || typeof window === "undefined") return;
  started = true;
  // mostra o cache na hora (sem esperar a rede)
  try {
    const cached = JSON.parse(localStorage.getItem(CACHE_KEY) ?? "null");
    if (cached?.data) publish({ settings: normalize(cached.data), loaded: true });
  } catch { /* */ }
  void sync();
  supabase
    .channel("settings-live")
    .on("postgres_changes", { event: "UPDATE", schema: "public", table: "site_settings" }, () => void sync())
    .subscribe();
}

/** Força recarregar (usado depois de salvar no painel de aparência). */
export function reloadSiteSettings() {
  return sync();
}

export function useSiteSettings() {
  const [state, setState] = useState<Store>(store);
  useEffect(() => {
    listeners.add(setState);
    setState(store);
    start();
    return () => {
      listeners.delete(setState);
    };
  }, []);
  return state;
}
