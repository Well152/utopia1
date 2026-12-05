import { Crown, Shield, Star, Swords, Gem, Flame, Skull, Sparkles } from "lucide-react";
import type { CustomRole } from "@/hooks/use-custom-roles";
import { Insignia } from "@/components/RoleBadge";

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

export function CustomRoleBadge({ role, className = "", compact = false }: { role: CustomRole; className?: string; compact?: boolean }) {
  const Icon = ROLE_ICONS[role.icon] ?? Shield;
  return <Insignia color={role.color} icon={Icon} label={role.name} compact={compact} className={className} />;
}
