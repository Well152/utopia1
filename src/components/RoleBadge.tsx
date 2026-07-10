import { Crown, Shield } from "lucide-react";
import type { AppRole } from "@/hooks/use-roles";

const STYLES: Record<AppRole, { label: string; cls: string; icon: React.ReactNode }> = {
  owner: {
    label: "Owner",
    cls: "bg-gradient-to-r from-amber-500/30 to-yellow-500/20 text-amber-300 border-amber-500/50",
    icon: <Crown className="h-2.5 w-2.5" />,
  },
  admin: {
    label: "Admin",
    cls: "bg-primary/20 text-primary border-primary/50",
    icon: <Shield className="h-2.5 w-2.5" />,
  },
  gm: { label: "GM", cls: "bg-purple-500/20 text-purple-300 border-purple-500/50", icon: <Shield className="h-2.5 w-2.5" /> },
  mod: { label: "Mod", cls: "bg-sky-500/20 text-sky-300 border-sky-500/50", icon: <Shield className="h-2.5 w-2.5" /> },
  vip: { label: "VIP", cls: "bg-pink-500/20 text-pink-300 border-pink-500/50", icon: <Crown className="h-2.5 w-2.5" /> },
  member: { label: "", cls: "", icon: null },
};

export function RoleBadge({ role, className = "" }: { role: AppRole | null; className?: string }) {
  if (!role || role === "member") return null;
  const s = STYLES[role];
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider leading-none ${s.cls} ${className}`}
      title={s.label}
    >
      {s.icon}
      {s.label}
    </span>
  );
}
