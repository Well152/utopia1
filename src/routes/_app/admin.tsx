import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { useRoles, type AppRole } from "@/hooks/use-roles";
import { RoleBadge } from "@/components/RoleBadge";
import { Avatar } from "@/components/Avatar";
import { toast } from "sonner";
import { ArrowLeft, ShieldAlert, Trash2, Loader2, Plus, X, Eraser, Palette, Save, Upload } from "lucide-react";
import { useSiteSettings, DEFAULT_SETTINGS, type SiteSettings } from "@/hooks/use-site-settings";
import { fileToAvatarDataUrl } from "@/lib/image";

export const Route = createFileRoute("/_app/admin")({
  head: () => ({
    meta: [
      { title: "Painel Admin — Boss Tracker" },
      { name: "description", content: "Gerenciamento de administradores." },
    ],
  }),
  component: AdminPage,
});

function todayBR() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
}

type Profile = { id: string; nome: string; avatar_url: string | null };

const ROLES: AppRole[] = ["owner", "admin", "gm", "mod", "vip"];

function AdminPage() {
  const { user, loading: authLoading } = useAuth();
  const { meIsAdmin, roles, topRole, loaded: rolesLoaded } = useRoles();
  const navigate = useNavigate();
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [clearing, setClearing] = useState(false);
  const [filter, setFilter] = useState("");

  useEffect(() => {
    if (!authLoading && rolesLoaded && user && !meIsAdmin) {
      toast.error("Acesso restrito a administradores");
      navigate({ to: "/painel" });
    }
  }, [authLoading, rolesLoaded, user, meIsAdmin, navigate]);

  useEffect(() => {
    supabase
      .from("profiles")
      .select("id,nome,avatar_url")
      .order("nome")
      .then(({ data }) => {
        setProfiles((data as Profile[]) ?? []);
        setLoading(false);
      });
  }, []);

  async function clearAllToday() {
    if (!confirm("ADMIN: Remover TODAS as marcações de boss de HOJE de TODOS os jogadores?")) return;
    setClearing(true);
    const { error } = await supabase.from("boss_kills").delete().eq("kill_date", todayBR());
    setClearing(false);
    if (error) return toast.error(error.message);
    toast.success("Todas as marcações de hoje foram removidas");
  }

  async function clearAllEver() {
    if (!confirm("ADMIN: Remover TODAS as marcações de boss de TODOS os dias? Essa ação é irreversível!")) return;
    setClearing(true);
    const { error } = await supabase.from("boss_kills").delete().neq("id", "00000000-0000-0000-0000-000000000000");
    setClearing(false);
    if (error) return toast.error(error.message);
    toast.success("Todas as marcações foram removidas");
  }

  async function addRole(uid: string, role: AppRole) {
    const { error } = await supabase.from("user_roles").insert({ user_id: uid, role });
    if (error) return toast.error(error.message);
    toast.success(`Role ${role} adicionada`);
  }

  async function removeRole(uid: string, role: AppRole) {
    if (!confirm(`Remover role ${role}?`)) return;
    const { error } = await supabase
      .from("user_roles")
      .delete()
      .eq("user_id", uid)
      .eq("role", role);
    if (error) return toast.error(error.message);
    toast.success(`Role ${role} removida`);
  }

  if (authLoading || loading) {
    return (
      <div className="min-h-[50vh] grid place-items-center">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  const filtered = profiles.filter((p) => p.nome.toLowerCase().includes(filter.toLowerCase()));

  return (
    <main className="mx-auto max-w-4xl px-4 py-6">
      <div className="mb-6 flex items-center justify-between">
        <Link
          to="/painel"
          className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" /> Voltar
        </Link>
        <div className="flex items-center gap-2 text-primary">
          <ShieldAlert className="h-5 w-5" />
          <h1 className="font-display text-xl gold-text">Painel Admin</h1>
        </div>
      </div>

      <SiteCustomization />

      <section className="panel p-4 mb-6">

        <h2 className="font-semibold mb-1">Marcações de boss</h2>
        <p className="text-xs text-muted-foreground mb-3">
          Limpe as marcações de todos os jogadores de uma vez.
        </p>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={clearAllToday}
            disabled={clearing}
            className="inline-flex items-center gap-2 rounded-md border border-destructive/50 bg-destructive/10 px-3 py-2 text-sm font-semibold text-destructive hover:bg-destructive/20 transition disabled:opacity-50"
          >
            <Eraser className="h-4 w-4" />
            Limpar marcações de hoje
          </button>
          <button
            onClick={clearAllEver}
            disabled={clearing}
            className="inline-flex items-center gap-2 rounded-md border border-destructive/60 bg-destructive/20 px-3 py-2 text-sm font-semibold text-destructive hover:bg-destructive/30 transition disabled:opacity-50"
          >
            <Trash2 className="h-4 w-4" />
            Limpar TODAS (histórico)
          </button>
        </div>
      </section>

      <section className="panel p-4">
        <h2 className="font-semibold mb-1">Gerenciar cargos</h2>
        <p className="text-xs text-muted-foreground mb-3">
          Adicione ou remova cargos dos jogadores. Apenas owners podem alterar cargos de owner.
        </p>
        <input
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          placeholder="Buscar jogador…"
          className="mb-3 w-full rounded-md border border-border bg-secondary/40 px-3 py-2 text-sm outline-none focus:border-primary/60"
        />
        <div className="space-y-2">
          {filtered.map((p) => {
            const userRoles = roles[p.id] ?? [];
            const available = ROLES.filter((r) => !userRoles.includes(r));
            return (
              <div
                key={p.id}
                className="flex flex-wrap items-center gap-2 rounded-md border border-border/60 bg-secondary/30 p-2"
              >
                <Avatar url={p.avatar_url} nome={p.nome} className="h-8 w-8" />
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  <span className="font-medium truncate">{p.nome}</span>
                  <RoleBadge role={topRole(p.id)} />
                </div>
                <div className="flex flex-wrap gap-1">
                  {userRoles.map((r) => (
                    <button
                      key={r}
                      onClick={() => removeRole(p.id, r)}
                      className="inline-flex items-center gap-1 rounded-md border border-border bg-background/60 px-2 py-1 text-[10px] font-semibold uppercase hover:border-destructive/60 hover:text-destructive"
                      title={`Remover ${r}`}
                    >
                      {r} <X className="h-3 w-3" />
                    </button>
                  ))}
                  {available.length > 0 && (
                    <select
                      onChange={(e) => {
                        const v = e.target.value as AppRole | "";
                        if (v) addRole(p.id, v);
                        e.currentTarget.value = "";
                      }}
                      defaultValue=""
                      className="rounded-md border border-border bg-background/60 px-2 py-1 text-[10px] font-semibold uppercase"
                    >
                      <option value="">+ Add</option>
                      {available.map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              </div>
            );
          })}
          {filtered.length === 0 && (
            <p className="text-center text-sm text-muted-foreground py-6">Nenhum jogador encontrado.</p>
          )}
        </div>
        <p className="mt-3 text-[10px] text-muted-foreground flex items-center gap-1">
          <Plus className="h-3 w-3" /> Dica: use o select para adicionar um cargo.
        </p>
      </section>
    </main>
  );
}
