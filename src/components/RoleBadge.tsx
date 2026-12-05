import { Crown, Shield, ShieldCheck, Gem, Swords } from "lucide-react";
import type { AppRole } from "@/hooks/use-roles";

const STYLES: Record<Exclude<AppRole, "member">, { label: string; c: string; icon: React.ElementType }> = {
  owner: { label: "Owner", c: "#f5c451", icon: Crown },
  admin: { label: "Admin", c: "#8b9cff", icon: ShieldCheck },
  gm: { label: "GM", c: "#c08bff", icon: Swords },
  mod: { label: "Mod", c: "#5cc8ff", icon: Shield },
  vip: { label: "VIP", c: "#ff7ac6", icon: Gem },
};

/** Insígnia de cargo. `compact` mostra só o brasão (nome aparece ao passar o mouse). */
export function RoleBadge({ role, className = "", compact = false }: { role: AppRole | null; className?: string; compact?: boolean }) {
  if (!role || role === "member") return null;
  const s = STYLES[role];
  return <Insignia color={s.c} icon={s.icon} label={s.label} compact={compact} className={className} />;
}

export function Insignia({
  color,
  icon: Icon,
  label,
  compact,
  className = "",
}: {
  color: string;
  icon: React.ElementType;
  label: string;
  compact?: boolean;
  className?: string;
}) {
  const style = {
    "--ins": color,
  } as React.CSSProperties;
  if (compact) {
    return (
      <span className={`insignia insignia-compact ${className}`} style={style} title={label} aria-label={label}>
        <Icon className="h-3 w-3" strokeWidth={2.4} />
      </span>
    );
  }
  return (
    <span className={`insignia ${className}`} style={style} title={label}>
      <span className="insignia-icon">
        <Icon className="h-2.5 w-2.5" strokeWidth={2.6} />
      </span>
      {label}
    </span>
  );
}
