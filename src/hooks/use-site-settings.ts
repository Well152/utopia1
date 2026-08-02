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
};

const COLS =
  "site_name,tagline,accent_hue,announcement,background_url,default_region,logo_url,footer_text,show_chat,show_nft";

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
