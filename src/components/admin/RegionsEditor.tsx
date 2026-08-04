import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Globe2, Save, Plus, Trash2 } from "lucide-react";

type RegionRow = {
  key: string;
  label: string;
  utc_offset: number;
  flag: string;
  sort: number;
  enabled: boolean;
};

export function RegionsEditor() {
  const [rows, setRows] = useState<RegionRow[]>([]);
  const [saving, setSaving] = useState(false);
  const [novo, setNovo] = useState({ key: "", label: "", utc_offset: "0", flag: "🌐" });

  function load() {
    supabase
      .from("region_settings")
      .select("key,label,utc_offset,flag,sort,enabled")
      .order("sort")
      .then(({ data }) => setRows((data as RegionRow[]) ?? []));
  }

  useEffect(load, []);

  function set(key: string, patch: Partial<RegionRow>) {
    setRows((r) => r.map((x) => (x.key === key ? { ...x, ...patch } : x)));
  }

  async function save(row: RegionRow) {
    setSaving(true);
    const { error } = await supabase
      .from("region_settings")
      .update({
        label: row.label.trim() || row.key,
        utc_offset: Number(row.utc_offset) || 0,
        flag: row.flag.trim() || "🌐",
        sort: Number(row.sort) || 100,
        enabled: row.enabled,
      })
      .eq("key", row.key);
    setSaving(false);
    if (error) return toast.error(error.message);
    toast.success(`Fuso ${row.key} atualizado`);
  }

  async function add() {
    const key = novo.key.trim().toUpperCase();
    if (!key) return toast.error("Informe a sigla do servidor (ex: SEA)");
    const { error } = await supabase.from("region_settings").insert({
      key,
      label: novo.label.trim() || `${key} (UTC${Number(novo.utc_offset) >= 0 ? "+" : ""}${Number(novo.utc_offset) || 0})`,
      utc_offset: Number(novo.utc_offset) || 0,
      flag: novo.flag.trim() || "🌐",
      sort: (rows.at(-1)?.sort ?? 0) + 10,
    });
    if (error) return toast.error(error.message);
    setNovo({ key: "", label: "", utc_offset: "0", flag: "🌐" });
    load();
    toast.success("Fuso adicionado");
  }

  async function remove(key: string) {
    if (!confirm(`Remover o fuso ${key}?`)) return;
    const { error } = await supabase.from("region_settings").delete().eq("key", key);
    if (error) return toast.error(error.message);
    load();
    toast.success("Fuso removido");
  }

  return (
    <section className="panel p-4 mb-6">
      <h2 className="font-semibold mb-1 flex items-center gap-2">
        <Globe2 className="h-4 w-4 text-primary" /> Servidores / Fusos
      </h2>
      <p className="text-xs text-muted-foreground mb-3">
        Ajuste a diferença de horário (UTC) de cada servidor. O relógio e a contagem dos próximos
        bosses usam esses valores.
      </p>

      <div className="space-y-2">
        {rows.map((r) => (
          <div
            key={r.key}
            className="flex flex-wrap items-center gap-2 rounded-md border border-border/60 bg-secondary/30 p-2"
          >
            <input
              value={r.flag}
              onChange={(e) => set(r.key, { flag: e.target.value })}
              className="w-12 rounded-md border border-border bg-background/60 px-2 py-1 text-center text-sm"
              title="Bandeira"
            />
            <span className="w-16 text-xs font-bold uppercase tracking-wide">{r.key}</span>
            <input
              value={r.label}
              onChange={(e) => set(r.key, { label: e.target.value })}
              className="min-w-32 flex-1 rounded-md border border-border bg-background/60 px-2 py-1 text-sm outline-none focus:border-primary/60"
              title="Nome exibido"
            />
            <label className="flex items-center gap-1 text-xs text-muted-foreground">
              UTC
              <input
                type="number"
                value={r.utc_offset}
                onChange={(e) => set(r.key, { utc_offset: Number(e.target.value) })}
                className="w-16 rounded-md border border-border bg-background/60 px-2 py-1 text-sm outline-none focus:border-primary/60"
              />
            </label>
            <label className="flex items-center gap-1 text-xs text-muted-foreground">
              Ordem
              <input
                type="number"
                value={r.sort}
                onChange={(e) => set(r.key, { sort: Number(e.target.value) })}
                className="w-16 rounded-md border border-border bg-background/60 px-2 py-1 text-sm outline-none focus:border-primary/60"
              />
            </label>
            <label className="flex items-center gap-1 text-xs">
              <input
                type="checkbox"
                checked={r.enabled}
                onChange={(e) => set(r.key, { enabled: e.target.checked })}
              />
              Ativo
            </label>
            <button
              onClick={() => save(r)}
              disabled={saving}
              className="inline-flex items-center gap-1 rounded-md border border-primary/60 bg-primary/15 px-2 py-1.5 text-xs font-semibold text-primary disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" /> Salvar
            </button>
            <button
              onClick={() => remove(r.key)}
              className="grid h-8 w-8 place-items-center rounded-md border border-border bg-background/60 hover:border-destructive/60 hover:text-destructive"
              title="Remover"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2 rounded-md border border-dashed border-border/60 p-2">
        <input
          value={novo.flag}
          onChange={(e) => setNovo({ ...novo, flag: e.target.value })}
          className="w-12 rounded-md border border-border bg-background/60 px-2 py-1 text-center text-sm"
        />
        <input
          value={novo.key}
          onChange={(e) => setNovo({ ...novo, key: e.target.value })}
          placeholder="SIGLA"
          className="w-24 rounded-md border border-border bg-background/60 px-2 py-1 text-sm uppercase"
        />
        <input
          value={novo.label}
          onChange={(e) => setNovo({ ...novo, label: e.target.value })}
          placeholder="Nome exibido (ex: SEA (UTC+7))"
          className="min-w-40 flex-1 rounded-md border border-border bg-background/60 px-2 py-1 text-sm"
        />
        <input
          type="number"
          value={novo.utc_offset}
          onChange={(e) => setNovo({ ...novo, utc_offset: e.target.value })}
          className="w-16 rounded-md border border-border bg-background/60 px-2 py-1 text-sm"
        />
        <button
          onClick={add}
          className="inline-flex items-center gap-1 rounded-md border border-primary/50 bg-primary/10 px-3 py-1.5 text-xs font-semibold text-primary hover:bg-primary/20"
        >
          <Plus className="h-3.5 w-3.5" /> Adicionar fuso
        </button>
      </div>
    </section>
  );
}
