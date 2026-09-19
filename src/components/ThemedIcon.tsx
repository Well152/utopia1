import { icons, type LucideProps } from "lucide-react";
import { useSiteSettings } from "@/hooks/use-site-settings";

export const ICON_SLOTS = {
  brand: "Logo padrão",
  panel: "Painel",
  bosses: "Bosses",
  done: "Concluídos",
  pending: "Pendentes",
  kills: "Kills",
  invocation: "Invocação",
  search: "Buscar Nick",
  nft: "NFT Mir4",
  admin: "Admin",
  profile: "Perfil",
  chat: "Chat",
  logout: "Sair",
} as const;

export type IconSlot = keyof typeof ICON_SLOTS;

export const ICON_PACKS: Record<string, Record<IconSlot, keyof typeof icons>> = {
  classic: { brand: "Swords", panel: "LayoutDashboard", bosses: "Skull", done: "Check", pending: "TriangleAlert", kills: "Users", invocation: "Sparkles", search: "Search", nft: "Gem", admin: "ShieldAlert", profile: "CircleUser", chat: "MessageCircle", logout: "LogOut" },
  modern: { brand: "Orbit", panel: "PanelsTopLeft", bosses: "Crosshair", done: "BadgeCheck", pending: "CircleAlert", kills: "ChartNoAxesColumnIncreasing", invocation: "Zap", search: "ScanSearch", nft: "Diamond", admin: "ShieldCheck", profile: "CircleUserRound", chat: "MessagesSquare", logout: "DoorOpen" },
  minimal: { brand: "CircleDot", panel: "Rows3", bosses: "Target", done: "CircleCheck", pending: "CircleDashed", kills: "Activity", invocation: "Star", search: "Search", nft: "Box", admin: "Settings", profile: "UserRound", chat: "MessageSquare", logout: "LogOut" },
  fantasy: { brand: "Sword", panel: "Castle", bosses: "Skull", done: "ShieldCheck", pending: "Flame", kills: "Trophy", invocation: "WandSparkles", search: "Telescope", nft: "Gem", admin: "Crown", profile: "Shield", chat: "ScrollText", logout: "Footprints" },
};

export const ICON_CHOICES = [
  "Swords", "Sword", "Shield", "ShieldCheck", "ShieldAlert", "Skull", "Crown", "Castle",
  "LayoutDashboard", "PanelsTopLeft", "Rows3", "Check", "BadgeCheck", "CircleCheck", "TriangleAlert",
  "CircleAlert", "CircleDashed", "Flame", "Users", "Activity", "Trophy", "ChartNoAxesColumnIncreasing",
  "Sparkles", "WandSparkles", "Zap", "Star", "Search", "ScanSearch", "Telescope", "Gem", "Diamond",
  "Box", "CircleUser", "CircleUserRound", "UserRound", "MessageCircle", "MessagesSquare", "MessageSquare",
  "ScrollText", "LogOut", "DoorOpen", "Footprints", "Orbit", "Target", "Crosshair", "CircleDot", "Settings",
] as const;

export function getIconName(slot: IconSlot, pack: string, overrides: Record<string, string>) {
  return overrides[slot] || ICON_PACKS[pack]?.[slot] || ICON_PACKS.classic[slot];
}

export function ThemedIcon({ slot, className, ...props }: LucideProps & { slot: IconSlot }) {
  const { settings } = useSiteSettings();
  const name = getIconName(slot, settings.icon_pack, settings.icon_overrides);
  const Icon = icons[name as keyof typeof icons] ?? icons.Circle;
  return <Icon className={`themed-icon ${className ?? ""}`} size={props.size ?? settings.icon_size} strokeWidth={props.strokeWidth ?? settings.icon_stroke} {...props} />;
}