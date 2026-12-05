import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { ImageIcon, Loader2, Save, Search } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useBosses } from "@/hooks/use-bosses";

/** Admin: define a foto de cada boss (link de imagem). */
export function BossImages() {
  const { allBosses, overrides } = useBosses();
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [q, setQ] = useState("");
  const [saving, setSaving] = useState<string | null>(null);

  useEffect(() => {
    const next: Record<string, string> = {};
    for (const b of allBosses) next[b.key] = overrides[b.key]?.image_url ?? "";
    setDrafts((prev) => ({ ...next, ...Object.fromEntries(Object.entries(prev).filter(([, v]) => v)) }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allBosses.length, overrides]);

  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    return allBosses.filter((b) => !t || `${b.nome} ${b.mundo} ${b.camada}`.toLowerCase().includes(t));
  }, [allBosses, q]);

  async function save(key: string) {
    setSaving(key);
    const image_url = drafts[key]?.trim() || null;
    const { error } = await supabase.from("boss_overrides").upsert({ boss_key: key, image_url } as never, { onConflict: "boss_key" });
    setSaving(null);
    if (error) return toast.error(error.message);
    toast.success("Foto salva");
  }

  return (
    <section className="panel mb-6 p-4">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 font-semibold"><ImageIcon className="h-4 w-4 text-primary" /> Fotos dos bosses</h2>
          <p className="text-xs text-muted-foreground">Cole o link de uma imagem (termina em .png, .jpg ou .webp). Ela aparece no cartão do boss.</p>
        </div>
        <label className="flex items-center gap-2 rounded-lg border border-border bg-background/50 px-3 py-2">
          <Search className="h-4 w-4 text-muted-foreground" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filtrar boss…" className="bg-transparent text-sm outline-none" />
        </label>
      </div>
      <ul className="grid gap-3 md:grid-cols-2">
        {list.map((b) => {
          const url = drafts[b.key] ?? "";
          return (
            <li key={b.key} className="flex items-center gap-3 rounded-xl border border-border/60 bg-background/40 p-3">
              <div className="h-14 w-14 shrink-0 overflow-hidden rounded-lg border border-border bg-secondary">
                {url ? <img src={url} alt={b.nome} className="h-full w-full object-cover" /> : <div className="grid h-full w-full place-items-center text-muted-foreground"><ImageIcon className="h-5 w-5" /></div>}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">{b.nome} <span className="text-xs font-normal text-muted-foreground">· {b.mundo} · {b.camada}</span></p>
                <div className="mt-1.5 flex gap-2">
                  <input
                    value={url}
                    onChange={(e) => setDrafts((d) => ({ ...d, [b.key]: e.target.value }))}
                    placeholder="https://…/boss.png"
                    className="min-w-0 flex-1 rounded-md border border-border bg-background/70 px-2.5 py-1.5 text-xs outline-none focus:border-primary/60"
                  />
                  <button onClick={() => save(b.key)} disabled={saving === b.key} className="btn btn-sm btn-primary">
                    {saving === b.key ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                  </button>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
