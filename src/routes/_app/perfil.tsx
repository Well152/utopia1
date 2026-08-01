import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { toast } from "sonner";
import { Save, ArrowLeft, User, Loader2, Upload, X } from "lucide-react";
import { fileToAvatarDataUrl } from "@/lib/image";

export const Route = createFileRoute("/_app/perfil")({
  head: () => ({
    meta: [
      { title: "Meu Perfil — Boss Tracker" },
      { name: "description", content: "Configure o nome do personagem e avatar." },
    ],
  }),
  component: PerfilPage,
});

function PerfilPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [nome, setNome] = useState("");
  const [classe, setClasse] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!user) return;
    supabase
      .from("profiles")
      .select("nome,classe,avatar_url")
      .eq("id", user.id)
      .maybeSingle()
      .then(({ data }) => {
        if (data) {
          setNome(data.nome ?? "");
          setClasse(data.classe ?? "");
          setAvatarUrl(data.avatar_url ?? "");
        }
        setLoading(false);
      });
  }, [user]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    setSaving(true);
    const { error } = await supabase
      .from("profiles")
      .upsert({
        id: user.id,
        nome: nome.trim() || "Jogador",
        classe: classe.trim() || null,
        avatar_url: avatarUrl.trim() || null,
      });
    setSaving(false);
    if (error) return toast.error(error.message);
    toast.success("Perfil atualizado!");
    navigate({ to: "/painel" });
  }

  if (loading) {
    return (
      <div className="grid place-items-center py-20">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  const initials = (nome || "?").slice(0, 2).toUpperCase();

  return (
    <main className="mx-auto max-w-2xl px-4 py-8">
      <button
        onClick={() => navigate({ to: "/painel" })}
        className="mb-4 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" /> Voltar ao painel
      </button>

      <div className="panel p-6">
        <div className="flex items-center gap-4 mb-6">
          <div className="grid place-items-center h-16 w-16 rounded-full bg-primary/10 border border-primary/30 overflow-hidden">
            {avatarUrl.trim() ? (
              <img
                src={avatarUrl.trim()}
                alt="Preview"
                onError={(e) => {
                  e.currentTarget.style.display = "none";
                  e.currentTarget.parentElement?.querySelector("[data-fallback]")?.removeAttribute("hidden");
                }}
                referrerPolicy="no-referrer"
                className="h-16 w-16 rounded-full object-cover"
              />
            ) : null}
            <span
              data-fallback
              hidden={!!avatarUrl.trim()}
              className="font-display text-xl gold-text"
            >
              {initials}
            </span>
          </div>
          <div>
            <h1 className="font-display text-2xl gold-text">Meu Perfil</h1>
            <p className="text-sm text-muted-foreground">
              Este nome e avatar aparecem para todos que virem suas kills.
            </p>
          </div>
        </div>

        <form onSubmit={save} className="space-y-4">
          <Field label="Nome do personagem" required>
            <input
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              placeholder="Seu nick no jogo"
              maxLength={40}
              className="w-full rounded-md border border-border bg-input px-3 py-2 text-sm outline-none focus:border-primary"
            />
          </Field>

          <Field label="Classe (opcional)">
            <input
              value={classe}
              onChange={(e) => setClasse(e.target.value)}
              placeholder="Ex.: Guerreiro, Feiticeiro..."
              maxLength={40}
              className="w-full rounded-md border border-border bg-input px-3 py-2 text-sm outline-none focus:border-primary"
            />
          </Field>

          <Field label="Foto de perfil">
            <div className="flex flex-wrap items-center gap-2">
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
                    setAvatarUrl(await fileToAvatarDataUrl(f));
                    toast.success("Foto carregada — clique em Salvar");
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
                className="inline-flex items-center gap-2 rounded-md border border-primary/50 bg-primary/10 px-3 py-2 text-sm font-semibold text-primary hover:bg-primary/20 transition disabled:opacity-50"
              >
                {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                Importar do computador
              </button>
              {avatarUrl.trim() && (
                <button
                  type="button"
                  onClick={() => setAvatarUrl("")}
                  className="inline-flex items-center gap-1.5 rounded-md border border-border bg-secondary/60 px-3 py-2 text-sm hover:border-destructive/60 hover:text-destructive transition"
                >
                  <X className="h-4 w-4" /> Remover foto
                </button>
              )}
            </div>
            <input
              value={avatarUrl.startsWith("data:") ? "" : avatarUrl}
              onChange={(e) => setAvatarUrl(e.target.value)}
              placeholder="…ou cole um link https://..."
              className="mt-2 w-full rounded-md border border-border bg-input px-3 py-2 text-sm outline-none focus:border-primary"
            />
            <p className="mt-1 text-xs text-muted-foreground">
              A imagem importada é recortada em quadrado e otimizada automaticamente.
            </p>
          </Field>


          <div className="flex items-center justify-between pt-2">
            <div className="text-xs text-muted-foreground flex items-center gap-1.5">
              <User className="h-3.5 w-3.5" />
              {user?.email}
            </div>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-50"
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              Salvar
            </button>
          </div>
        </form>
      </div>
    </main>
  );
}

function Field({
  label,
  required,
  children,
}: {
  label: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        {label}
        {required && <span className="text-primary ml-1">*</span>}
      </span>
      <div className="mt-1">{children}</div>
    </label>
  );
}
