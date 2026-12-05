import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { useRoles, type AppRole } from "@/hooks/use-roles";
import { RoleBadge } from "@/components/RoleBadge";
import { Avatar } from "@/components/Avatar";
import { toast } from "sonner";
import { ArrowLeft, ShieldAlert, Trash2, Loader2, Plus, X, Eraser, Palette, Save, Upload, Tags, LayoutDashboard, Globe2, Swords, Database, Sparkles, Users2 } from "lucide-react";
import { useSiteSettings, DEFAULT_SETTINGS, type SiteSettings } from "@/hooks/use-site-settings";
import { fileToAvatarDataUrl } from "@/lib/image";
import { useCustomRoles, type CustomRole } from "@/hooks/use-custom-roles";
import { CustomRoleBadge, ROLE_ICONS } from "@/components/CustomRoleBadge";
import { BossSchedules } from "@/components/admin/BossSchedules";
import { BossImages } from "@/components/admin/BossImages";
import { RegionsEditor } from "@/components/admin/RegionsEditor";
import { AppearanceEditor } from "@/components/admin/AppearanceEditor";

export const Route = createFileRoute("/_app/admin")({
  head: () => ({
    meta: [
      { title: "Painel Admin — Utopia" },
      { name: "description", content: "Gerenciamento de administradores." },
      { property: "og:title", content: "Painel Admin — Utopia" },
      { property: "og:description", content: "Gerencie bosses, horários, jogadores e aparência do Utopia." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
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
  const [tab, setTab] = useState<
    "overview" | "look" | "regions" | "bosses" | "roles" | "data"
  >("overview");
  const [stats, setStats] = useState({ kills: 0, invocations: 0, messages: 0, reactions: 0 });

  useEffect(() => {
    async function loadStats() {
      const [k, i, m, r] = await Promise.all([
        supabase.from("boss_kills").select("id", { count: "exact", head: true }),
        supabase.from("boss_invocations").select("id", { count: "exact", head: true }),
        supabase.from("chat_messages").select("id", { count: "exact", head: true }),
        supabase.from("boss_reactions").select("id", { count: "exact", head: true }),
      ]);
      setStats({
        kills: k.count ?? 0,
        invocations: i.count ?? 0,
        messages: m.count ?? 0,
        reactions: r.count ?? 0,
      });
    }
    loadStats();
  }, []);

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

  const ALL = "00000000-0000-0000-0000-000000000000";

  async function clearInvocations() {
    if (!confirm("ADMIN: Remover TODAS as invocações marcadas?")) return;
    setClearing(true);
    const { error } = await supabase.from("boss_invocations").delete().neq("id", ALL);
    setClearing(false);
    if (error) return toast.error(error.message);
    toast.success("Invocações removidas");
  }

  async function clearReactions() {
    if (!confirm("ADMIN: Remover TODAS as reações dos bosses?")) return;
    setClearing(true);
    const { error } = await supabase.from("boss_reactions").delete().neq("id", ALL);
    setClearing(false);
    if (error) return toast.error(error.message);
    toast.success("Reações removidas");
  }

  async function exportKills() {
    const { data, error } = await supabase
      .from("boss_kills")
      .select("boss_key,spawn_time,kill_date,user_id,created_at")
      .order("created_at", { ascending: false });
    if (error) return toast.error(error.message);
    const names = new Map(profiles.map((p) => [p.id, p.nome]));
    const rows = [
      ["boss", "horario", "data", "jogador"],
      ...(data ?? []).map((k) => [
        k.boss_key,
        k.spawn_time,
        k.kill_date,
        names.get(k.user_id) ?? k.user_id,
      ]),
    ];
    const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `boss-kills-${todayBR()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("CSV gerado");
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
    <main className="mx-auto max-w-5xl px-4 py-6">
      <section className="panel relative mb-5 overflow-hidden p-5">
        <div className="pointer-events-none absolute -right-20 -top-20 h-56 w-56 rounded-full bg-primary/20 blur-3xl" />
        <div className="relative flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="grid h-11 w-11 place-items-center rounded-md border border-primary/40 bg-primary/10 text-primary">
              <ShieldAlert className="h-5 w-5" />
            </div>
            <div>
              <h1 className="font-display text-2xl gold-text">Painel Admin</h1>
              <p className="text-xs text-muted-foreground">
                Personalize o site, ajuste horários, fusos e cargos.
              </p>
            </div>
          </div>
          <Link to="/painel" className="btn btn-sm btn-ghost">
            <ArrowLeft className="h-4 w-4" /> Voltar ao painel
          </Link>
        </div>
      </section>

      <nav className="mb-6 flex flex-wrap gap-1 rounded-lg border border-border/60 bg-secondary/30 p-1">
        {(
          [
            ["overview", "Visão geral", LayoutDashboard],
            ["look", "Aparência", Palette],
            ["regions", "Fusos", Globe2],
            ["bosses", "Bosses", Swords],
            ["roles", "Cargos", Tags],
            ["data", "Dados", Database],
          ] as const
        ).map(([key, label, Icon]) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`flex flex-1 min-w-[104px] items-center justify-center gap-1.5 rounded-md px-3 py-2 text-xs font-bold uppercase tracking-wider transition ${
              tab === key
                ? "bg-primary text-primary-foreground shadow-glow"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Icon className="h-3.5 w-3.5" />
            {label}
          </button>
        ))}
      </nav>

      {tab === "overview" && (
        <section className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <AdminStat label="Jogadores" value={profiles.length} icon={<Users2 className="h-5 w-5" />} />
          <AdminStat label="Kills registradas" value={stats.kills} icon={<Swords className="h-5 w-5" />} />
          <AdminStat label="Invocações" value={stats.invocations} icon={<Sparkles className="h-5 w-5" />} />
          <AdminStat label="Mensagens no chat" value={stats.messages} icon={<Database className="h-5 w-5" />} />
        </section>
      )}

      {tab === "look" && (
        <AppearanceEditor />
      )}

      {tab === "regions" && <RegionsEditor />}

      {tab === "bosses" && (<><BossImages /><BossSchedules /></>)}

      {tab === "roles" && <CustomRolesManager profiles={profiles} />}

      {tab === "data" && (
        <section className="panel p-4 mb-6">
          <h2 className="font-semibold mb-1">Manutenção de dados</h2>
          <p className="text-xs text-muted-foreground mb-3">
            Limpe registros de todos os jogadores de uma vez ou exporte o histórico.
          </p>
          <div className="flex flex-wrap gap-2">
            <button onClick={clearAllToday} disabled={clearing} className="btn btn-danger">
              <Eraser className="h-4 w-4" />
              Limpar marcações de hoje
            </button>
            <button onClick={clearAllEver} disabled={clearing} className="btn btn-danger">
              <Trash2 className="h-4 w-4" />
              Limpar TODAS (histórico)
            </button>
            <button onClick={clearInvocations} disabled={clearing} className="btn btn-danger">
              <Sparkles className="h-4 w-4" />
              Limpar invocações
            </button>
            <button onClick={clearReactions} disabled={clearing} className="btn btn-danger">
              <X className="h-4 w-4" />
              Limpar reações
            </button>
            <button onClick={exportKills} className="btn">
              <Database className="h-4 w-4" />
              Exportar kills (CSV)
            </button>
          </div>
        </section>
      )}


      {tab === "roles" && (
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
      )}
    </main>
  );
}

function SiteCustomization() {
  const { settings, loaded } = useSiteSettings();
  const [form, setForm] = useState<SiteSettings>(DEFAULT_SETTINGS);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const touched = useRef(false);

  useEffect(() => {
    if (loaded && !touched.current) setForm(settings);
  }, [loaded, settings]);

  function set<K extends keyof SiteSettings>(key: K, value: SiteSettings[K]) {
    touched.current = true;
    setForm((f) => ({ ...f, [key]: value }));
  }

  async function save() {
    setSaving(true);
    const { error } = await supabase
      .from("site_settings")
      .update({
        site_name: form.site_name.trim() || DEFAULT_SETTINGS.site_name,
        tagline: form.tagline.trim(),
        accent_hue: Number(form.accent_hue) || DEFAULT_SETTINGS.accent_hue,
        announcement: form.announcement?.trim() || null,
        background_url: form.background_url?.trim() || null,
        logo_url: form.logo_url?.trim() || null,
        footer_text: form.footer_text?.trim() || null,
        show_chat: form.show_chat,
        show_nft: form.show_nft,
      })
      .eq("id", true);
    setSaving(false);
    if (error) return toast.error(error.message);
    touched.current = false;
    toast.success("Aparência do site atualizada!");
  }

  return (
    <section className="panel p-4 mb-6">
      <div className="flex items-center gap-2 mb-1">
        <Palette className="h-4 w-4 text-primary" />
        <h2 className="font-semibold">Personalizar o site</h2>
      </div>
      <p className="text-xs text-muted-foreground mb-3">
        Nome, subtítulo, cor de destaque, aviso no topo e imagem de fundo. Visível para todos.
      </p>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block">
          <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Nome do site
          </span>
          <input
            value={form.site_name}
            onChange={(e) => set("site_name", e.target.value)}
            maxLength={40}
            className="mt-1 w-full rounded-md border border-border bg-input px-3 py-2 text-sm outline-none focus:border-primary"
          />
        </label>
        <label className="block">
          <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Subtítulo
          </span>
          <input
            value={form.tagline}
            onChange={(e) => set("tagline", e.target.value)}
            maxLength={80}
            className="mt-1 w-full rounded-md border border-border bg-input px-3 py-2 text-sm outline-none focus:border-primary"
          />
        </label>

        <label className="block sm:col-span-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Cor de destaque ({form.accent_hue}°)
          </span>
          <input
            type="range"
            min={0}
            max={360}
            value={form.accent_hue}
            onChange={(e) => set("accent_hue", Number(e.target.value))}
            className="mt-2 w-full accent-primary"
          />
          <div
            className="mt-2 h-6 rounded-md border border-border"
            style={{ background: `oklch(0.78 0.16 ${form.accent_hue})` }}
          />
        </label>

        <label className="block sm:col-span-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Aviso no topo (deixe vazio para esconder)
          </span>
          <input
            value={form.announcement ?? ""}
            onChange={(e) => set("announcement", e.target.value)}
            maxLength={160}
            placeholder="Ex.: Evento de boss hoje às 21h!"
            className="mt-1 w-full rounded-md border border-border bg-input px-3 py-2 text-sm outline-none focus:border-primary"
          />
        </label>

        <div className="sm:col-span-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Imagem de fundo
          </span>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <input
              value={(form.background_url ?? "").startsWith("data:") ? "" : form.background_url ?? ""}
              onChange={(e) => set("background_url", e.target.value)}
              placeholder="https://..."
              className="flex-1 min-w-[200px] rounded-md border border-border bg-input px-3 py-2 text-sm outline-none focus:border-primary"
            />
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                e.currentTarget.value = "";
                if (!f) return;
                setUploading(true);
                try {
                  set("background_url", await fileToAvatarDataUrl(f, 1280, 0.72));
                  toast.success("Fundo carregado — clique em Salvar");
                } catch (err) {
                  toast.error(err instanceof Error ? err.message : "Falha ao carregar imagem");
                } finally {
                  setUploading(false);
                }
              }}
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={uploading}
              className="inline-flex items-center gap-2 rounded-md border border-primary/50 bg-primary/10 px-3 py-2 text-sm font-semibold text-primary hover:bg-primary/20 disabled:opacity-50"
            >
              {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
              Importar
            </button>
            {form.background_url && (
              <button
                type="button"
                onClick={() => set("background_url", null)}
                className="inline-flex items-center gap-1.5 rounded-md border border-border bg-secondary/60 px-3 py-2 text-sm hover:border-destructive/60 hover:text-destructive"
              >
                <X className="h-4 w-4" /> Remover
              </button>
            )}
          </div>
        </div>

        <label className="block sm:col-span-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Logo (URL da imagem)
          </span>
          <input
            value={form.logo_url ?? ""}
            onChange={(e) => set("logo_url", e.target.value)}
            placeholder="https://... (vazio = ícone padrão)"
            className="mt-1 w-full rounded-md border border-border bg-input px-3 py-2 text-sm outline-none focus:border-primary"
          />
        </label>

        <label className="block sm:col-span-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Texto do rodapé
          </span>
          <input
            value={form.footer_text ?? ""}
            onChange={(e) => set("footer_text", e.target.value)}
            maxLength={160}
            placeholder="Ex.: Guild XYZ — todos os direitos reservados"
            className="mt-1 w-full rounded-md border border-border bg-input px-3 py-2 text-sm outline-none focus:border-primary"
          />
        </label>

        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={form.show_chat}
            onChange={(e) => set("show_chat", e.target.checked)}
            className="accent-primary h-4 w-4"
          />
          Mostrar chat flutuante
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={form.show_nft}
            onChange={(e) => set("show_nft", e.target.checked)}
            className="accent-primary h-4 w-4"
          />
          Mostrar aba NFT Mir4
        </label>
      </div>

      <div className="mt-4 flex justify-end">
        <button
          onClick={save}
          disabled={saving}
          className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-50"
        >
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          Salvar aparência
        </button>
      </div>
    </section>
  );
}

const ICON_KEYS = Object.keys(ROLE_ICONS);

function CustomRolesManager({ profiles }: { profiles: Profile[] }) {
  const { customRoles, assignments, rolesOf } = useCustomRoles();
  const [name, setName] = useState("");
  const [color, setColor] = useState("#f5b942");
  const [icon, setIcon] = useState("shield");
  const [priority, setPriority] = useState(100);
  const [busy, setBusy] = useState(false);
  const [search, setSearch] = useState("");

  async function createRole() {
    if (!name.trim()) return toast.error("Dê um nome ao cargo");
    setBusy(true);
    const { error } = await supabase
      .from("custom_roles")
      .insert({ name: name.trim(), color, icon, priority: Number(priority) || 100 });
    setBusy(false);
    if (error) return toast.error(error.message);
    setName("");
    toast.success("Cargo criado!");
  }

  async function updateRole(r: CustomRole, patch: Partial<CustomRole>) {
    const { error } = await supabase.from("custom_roles").update(patch).eq("id", r.id);
    if (error) toast.error(error.message);
  }

  async function deleteRole(r: CustomRole) {
    if (!confirm(`Excluir o cargo "${r.name}"? Ele será removido de todos os jogadores.`)) return;
    const { error } = await supabase.from("custom_roles").delete().eq("id", r.id);
    if (error) return toast.error(error.message);
    toast.success("Cargo excluído");
  }

  async function assign(uid: string, roleId: string) {
    const { error } = await supabase
      .from("user_role_assignments")
      .insert({ user_id: uid, role_id: roleId });
    if (error) return toast.error(error.message);
    toast.success("Cargo atribuído");
  }

  async function unassign(uid: string, roleId: string) {
    const { error } = await supabase
      .from("user_role_assignments")
      .delete()
      .eq("user_id", uid)
      .eq("role_id", roleId);
    if (error) return toast.error(error.message);
    toast.success("Cargo removido");
  }

  const filtered = profiles.filter((p) => p.nome.toLowerCase().includes(search.toLowerCase()));

  return (
    <section className="panel p-4 mb-6">
      <div className="flex items-center gap-2 mb-1">
        <Tags className="h-4 w-4 text-primary" />
        <h2 className="font-semibold">Cargos personalizados</h2>
      </div>
      <p className="text-xs text-muted-foreground mb-3">
        Crie seus próprios cargos com nome, cor e ícone, e atribua aos jogadores.
      </p>

      <div className="grid gap-2 sm:grid-cols-5 items-end mb-4">
        <label className="block sm:col-span-2">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            Nome
          </span>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={24}
            placeholder="Ex.: Recrutador"
            className="mt-1 w-full rounded-md border border-border bg-input px-3 py-2 text-sm outline-none focus:border-primary"
          />
        </label>
        <label className="block">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            Cor
          </span>
          <input
            type="color"
            value={color}
            onChange={(e) => setColor(e.target.value)}
            className="mt-1 h-10 w-full rounded-md border border-border bg-input"
          />
        </label>
        <label className="block">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            Ícone
          </span>
          <select
            value={icon}
            onChange={(e) => setIcon(e.target.value)}
            className="mt-1 w-full rounded-md border border-border bg-input px-2 py-2 text-sm outline-none focus:border-primary"
          >
            {ICON_KEYS.map((k) => (
              <option key={k} value={k}>
                {k}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            Prioridade
          </span>
          <input
            type="number"
            value={priority}
            onChange={(e) => setPriority(Number(e.target.value))}
            className="mt-1 w-full rounded-md border border-border bg-input px-3 py-2 text-sm outline-none focus:border-primary"
          />
        </label>
      </div>
      <button
        onClick={createRole}
        disabled={busy}
        className="mb-4 inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-50"
      >
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
        Criar cargo
      </button>

      <div className="space-y-2 mb-5">
        {customRoles.length === 0 && (
          <p className="text-xs text-muted-foreground italic">Nenhum cargo criado ainda.</p>
        )}
        {customRoles.map((r) => (
          <div
            key={r.id}
            className="flex flex-wrap items-center gap-2 rounded-md border border-border/60 bg-secondary/30 p-2"
          >
            <CustomRoleBadge role={r} />
            <input
              defaultValue={r.name}
              onBlur={(e) =>
                e.target.value.trim() && e.target.value !== r.name
                  ? updateRole(r, { name: e.target.value.trim() })
                  : undefined
              }
              className="min-w-[120px] flex-1 rounded-md border border-border bg-background/60 px-2 py-1 text-sm"
            />
            <input
              type="color"
              defaultValue={r.color}
              onChange={(e) => updateRole(r, { color: e.target.value })}
              className="h-8 w-10 rounded-md border border-border bg-background/60"
            />
            <select
              defaultValue={r.icon}
              onChange={(e) => updateRole(r, { icon: e.target.value })}
              className="rounded-md border border-border bg-background/60 px-2 py-1 text-xs"
            >
              {ICON_KEYS.map((k) => (
                <option key={k} value={k}>
                  {k}
                </option>
              ))}
            </select>
            <button
              onClick={() => deleteRole(r)}
              className="grid place-items-center h-8 w-8 rounded-md border border-border hover:border-destructive/60 hover:text-destructive"
              title="Excluir cargo"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>

      <h3 className="font-semibold text-sm mb-2">Atribuir cargos aos jogadores</h3>
      <input
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Buscar jogador…"
        className="mb-3 w-full rounded-md border border-border bg-secondary/40 px-3 py-2 text-sm outline-none focus:border-primary/60"
      />
      <div className="space-y-2">
        {filtered.map((p) => {
          const mine = rolesOf(p.id);
          const available = customRoles.filter(
            (r) => !assignments.some((a) => a.user_id === p.id && a.role_id === r.id),
          );
          return (
            <div
              key={p.id}
              className="flex flex-wrap items-center gap-2 rounded-md border border-border/60 bg-secondary/30 p-2"
            >
              <Avatar url={p.avatar_url} nome={p.nome} className="h-8 w-8" />
              <span className="font-medium truncate min-w-0 flex-1">{p.nome}</span>
              <div className="flex flex-wrap items-center gap-1">
                {mine.map((r) => (
                  <button
                    key={r.id}
                    onClick={() => unassign(p.id, r.id)}
                    title={`Remover ${r.name}`}
                    className="inline-flex items-center gap-1"
                  >
                    <CustomRoleBadge role={r} className="hover:opacity-70" />
                  </button>
                ))}
                {available.length > 0 && (
                  <select
                    defaultValue=""
                    onChange={(e) => {
                      if (e.target.value) assign(p.id, e.target.value);
                      e.currentTarget.value = "";
                    }}
                    className="rounded-md border border-border bg-background/60 px-2 py-1 text-[10px] font-semibold uppercase"
                  >
                    <option value="">+ Cargo</option>
                    {available.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function AdminStat({
  label,
  value,
  icon,
}: {
  label: string;
  value: number;
  icon: React.ReactNode;
}) {
  return (
    <div className="panel flex items-center gap-3 p-4">
      <div className="grid h-10 w-10 place-items-center rounded-md border border-primary/30 bg-primary/10 text-primary">
        {icon}
      </div>
      <div>
        <div className="text-[10px] uppercase tracking-widest text-muted-foreground">{label}</div>
        <div className="font-display text-xl gold-text">{value}</div>
      </div>
    </div>
  );
}
