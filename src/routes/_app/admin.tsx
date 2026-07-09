import { createFileRoute, Navigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import {
  ALL_ROLES,
  ROLE_META,
  useAllRoles,
  useIsAdmin,
  useIsOwner,
  type AppRole,
} from "@/lib/roles";
import { RoleBadge } from "@/components/RoleBadge";
import { Shield, Search, Plus, X, Loader2 } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/_app/admin")({
  component: AdminPanel,
});

type Profile = { id: string; nome: string; avatar_url: string | null; classe: string | null };

function AdminPanel() {
  const { user, loading } = useAuth();
  const isAdmin = useIsAdmin();
  const isOwner = useIsOwner();
  const allRoles = useAllRoles();

  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    supabase
      .from("profiles")
      .select("id,nome,avatar_url,classe")
      .order("nome")
      .then(({ data }) => data && setProfiles(data as Profile[]));
  }, []);

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return profiles;
    return profiles.filter((p) => p.nome.toLowerCase().includes(s));
  }, [profiles, q]);

  if (loading) {
    return (
      <div className="min-h-[60vh] grid place-items-center">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }
  if (!user) return <Navigate to="/auth" />;
  if (!isAdmin) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <Shield className="h-10 w-10 mx-auto text-destructive mb-3" />
        <h1 className="font-display text-2xl mb-2">Acesso negado</h1>
        <p className="text-muted-foreground">Você não tem permissão para acessar o painel administrativo.</p>
      </div>
    );
  }

  async function grant(userId: string, role: AppRole) {
    setBusy(userId + role);
    const { error } = await supabase.from("user_roles" as never).insert({ user_id: userId, role } as never);
    setBusy(null);
    if (error) toast.error(error.message);
    else toast.success(`Selo ${ROLE_META[role].label} concedido`);
  }

  async function revoke(userId: string, role: AppRole) {
    if (role === "owner" && !isOwner) {
      toast.error("Apenas o dono pode remover outro dono");
      return;
    }
    setBusy(userId + role);
    const { error } = await supabase
      .from("user_roles" as never)
      .delete()
      .eq("user_id", userId)
      .eq("role", role);
    setBusy(null);
    if (error) toast.error(error.message);
    else toast.success("Selo removido");
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 space-y-5">
      <header className="flex items-center gap-3">
        <div className="grid place-items-center h-10 w-10 rounded-md bg-destructive/10 border border-destructive/30">
          <Shield className="h-5 w-5 text-destructive" />
        </div>
        <div>
          <h1 className="font-display text-2xl gold-text">Painel Administrativo</h1>
          <p className="text-xs text-muted-foreground uppercase tracking-widest">
            Gerenciar selos e permissões dos jogadores
          </p>
        </div>
      </header>

      <div className="panel p-3">
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2">
          {ALL_ROLES.map((r) => (
            <div key={r} className="flex items-center gap-2 rounded-md border border-border bg-secondary/40 p-2">
              <RoleBadge role={r} />
              <span className="text-xs">{ROLE_META[r].label}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="panel p-3">
        <div className="relative mb-3">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Buscar jogador por nome..."
            className="w-full rounded-md border border-border bg-input pl-9 pr-3 py-2 text-sm outline-none focus:border-primary"
          />
        </div>

        <div className="divide-y divide-border/60">
          {filtered.length === 0 && (
            <p className="py-8 text-center text-sm text-muted-foreground italic">Nenhum jogador encontrado.</p>
          )}
          {filtered.map((p) => {
            const roles = (allRoles[p.id] ?? []) as AppRole[];
            const initials = (p.nome ?? "?").slice(0, 2).toUpperCase();
            return (
              <div key={p.id} className="py-3 flex flex-col sm:flex-row sm:items-center gap-3">
                <div className="flex items-center gap-3 flex-1 min-w-0">
                  {p.avatar_url ? (
                    <img src={p.avatar_url} alt="" className="h-9 w-9 rounded-full object-cover" />
                  ) : (
                    <span className="grid place-items-center h-9 w-9 rounded-full bg-primary text-primary-foreground text-xs font-bold">
                      {initials}
                    </span>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="font-semibold text-sm truncate">{p.nome}</span>
                      {roles
                        .filter((r) => r !== "member")
                        .map((r) => (
                          <RoleBadge key={r} role={r} />
                        ))}
                    </div>
                    {p.classe && (
                      <div className="text-[11px] text-muted-foreground">{p.classe}</div>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {ALL_ROLES.filter((r) => r !== "member").map((r) => {
                    const has = roles.includes(r);
                    const disabled =
                      busy === p.id + r || (r === "owner" && !isOwner);
                    return (
                      <button
                        key={r}
                        disabled={disabled}
                        onClick={() => (has ? revoke(p.id, r) : grant(p.id, r))}
                        className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[10px] font-bold border transition disabled:opacity-40 ${
                          has
                            ? `${ROLE_META[r].className} hover:brightness-110`
                            : "bg-secondary text-muted-foreground border-border hover:text-foreground hover:border-primary/50"
                        }`}
                        title={has ? `Remover ${ROLE_META[r].label}` : `Conceder ${ROLE_META[r].label}`}
                      >
                        {has ? <X className="h-3 w-3" /> : <Plus className="h-3 w-3" />}
                        {ROLE_META[r].short}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
