import { ROLE_META, topRole, type AppRole, useAllRoles } from "@/lib/roles";

export function RoleBadge({ role, className = "" }: { role: AppRole; className?: string }) {
  const m = ROLE_META[role];
  return (
    <span
      title={m.label}
      className={`inline-flex items-center px-1.5 py-[1px] rounded text-[9px] font-black tracking-wider border ${m.className} ${className}`}
    >
      {m.short}
    </span>
  );
}

export function UserBadge({ userId, className = "" }: { userId: string; className?: string }) {
  const map = useAllRoles();
  const role = topRole(map[userId]);
  if (!role || role === "member") return null;
  return <RoleBadge role={role} className={className} />;
}
