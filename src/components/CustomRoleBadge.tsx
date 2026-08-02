import { Crown, Shield, Star, Swords, Gem, Flame, Skull, Sparkles } from "lucide-react";
import type { CustomRole } from "@/hooks/use-custom-roles";

export const ROLE_ICONS: Record<string, React.ElementType> = {
  shield: Shield,
  crown: Crown,
  star: Star,
  swords: Swords,
  gem: Gem,
  flame: Flame,
  skull: Skull,
  sparkles: Sparkles,
};

export function CustomRoleBadge({ role, className = "" }: { role: CustomRole; className?: string }) {
  const Icon = ROLE_ICONS[role.icon] ?? Shield;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider leading-none ${className}`}
      style={{
        color: role.color,
        borderColor: `${role.color}80`,
        backgroundColor: `${role.color}1f`,
      }}
      title={role.name}
    >
      <Icon className="h-2.5 w-2.5" />
      {role.name}
    </span>
  );
}
