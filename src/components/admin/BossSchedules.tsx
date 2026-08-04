import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { BOSSES } from "@/data/bosses";
import { useBosses } from "@/hooks/use-bosses";
import { Clock3, Save, RotateCcw, Eye, EyeOff, Search } from "lucide-react";

/** Aceita "13:00", "1:00 PM", "01:00 pm" → "01:00 PM" (formato usado no painel). */
function normalizeSpawn(raw: string): string | null {
  const s = raw.trim();
  if (!s) return null;
  const ampm = s.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (ampm) {
    const h = Number(ampm[1]) % 12;
    const p = ampm[3].toUpperCase();
    return `${String(h === 0 ? 12 : h).padStart(2, "0")}:${ampm[2]} ${p}`;
  }
  const h24 = s.match(/^(\d{1,2}):(\d{2})$/);
  if (h24) {
    let h = Number(h24[1]);
    const m = h24[2];
    if (h > 23 || Number(m) > 59) return null;
    const p = h >= 12 ? "PM" : "AM";
    h = h % 12 === 0 ? 12 : h % 12;
    return `${String(h).padStart(2, "0")}:${m} ${p}`;
  }
  return null;
}

export function BossSchedules() {
  const { overrides } = useBosses();
  const [filter, setFilter] = useState("");
  const [drafts, setDrafts] = useState<Record<string, { nome: string; spawns: string }>>({});
  const [savingKey, setSavingKey] = useState<string | null>(null);

  const list = useMemo(() => {
    const q = filter.trim().toLowerCase();
    return BOSSES.filter(
      (b) =>
        !q ||
        b.nome.toLowerCase().includes(q) ||
        b.local.toLowerCase().includes(q) ||
        b.mundo.toLowerCase().includes(q),
    );
  }, [filter]);

  function draftFor(key: string) {
    const b = BOSSES.find((x) => x.key === key)!;
    const o = overrides[key];
    return (
      drafts[key] ?? {
        nome: o?.nome ?? b.nome,
        spawns: (o?.spawns && o.spawns.length > 0 ? o.spawns : b.spawns).join(", "),
      }
    );
  }

  function set(key: string, patch: Partial<{ nome: string; spawns: string }>) {
    const cur = draftFor(key);
    setDrafts((d) => ({ ...d, [key]: { ...cur, ...patch } }));
  }

  async function save(key: string) {
    const d = draftFor(key);
    const parts = d.spawns.split(/[,;\n]/).map((x) => x.trim()).filter(Boolean);
    const spawns: string[] = [];
    for (const p of parts) {
      const n = normalizeSpawn(p);
      if (!n) return toast.error(`Horário inválido: "${p}" (use 13:00 ou 01:00 PM)`);
      spawns.push(n);
    }
    setSavingKey(key);
    const { error } = await supabase.from("boss_overrides").upsert(
      {
        boss_key: key,
        nome: d.nome.trim() || null,
        spawns,
        hidden: overrides[key]?.hidden ?? false,
      },
      { onConflict: "boss_key" },
    );
    setSavingKey(null);
    if (error) return toast.error(error.message);
    setDrafts((x) => {
      const c = { ...x };
      delete c[key];
      return c;
    });
    toast.success("Horários atualizados!");
  }

  async function toggleHidden(key: string) {
    const hidden = !(overrides[key]?.hidden ?? false);
    const b = BOSSES.find((x) => x.key === key)!;
    const { error } = await supabase.from("boss_overrides").upsert(
      {
        boss_key: key,
        nome: overrides[key]?.nome ?? null,
        spawns: overrides[key]?.spawns ?? b.spawns,
        hidden,
      },
      { onConflict: "boss_key" },
    );
    if (error) return toast.error(error.message);
    toast.success(hidden ? "Boss oculto no painel" : "Boss visível novamente");
  }

  async function reset(key: string) {
    if (!confirm("Voltar este boss para os horários originais?")) return;
    const { error } = await supabase.from("boss_overrides").delete().eq("boss_key", key);
    if (error) return toast.error(error.message);
    setDrafts((x) => {
      const c = { ...x };
      delete c[key];
      return c;
    });
    toast.success("Boss restaurado");
  }

  return (
    <section className="panel p-4 mb-6">
      <h2 className="font-semibold mb-1 flex items-center gap-2">
        <Clock3 className="h-4 w-4 text-primary" /> Horários dos bosses
      </h2>
      <p className="text-xs text-muted-foreground mb-3">
        Edite o nome e os horários de spawn de cada boss (separe por vírgula, use 13:00 ou 01:00 PM).
        Os horários são a hora local do servidor.
      </p>
      <div className="relative mb-3">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <input
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          placeholder="Buscar boss, local ou mundo…"
          className="w-full rounded-md border border-border bg-secondary/40 pl-9 pr-3 py-2 text-sm outline-none focus:border-primary/60"
        />
      </div>

      <div className="max-h-[520px] space-y-3 overflow-y-auto pr-1">
        {list.map((b) => {
          const d = draftFor(b.key);
          const o = overrides[b.key];
          const dirty = !!drafts[b.key];
          return (
            <div key={b.key} className="rounded-md border border-border/60 bg-secondary/30 p-3">
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <input
                  value={d.nome}
                  onChange={(e) => set(b.key, { nome: e.target.value })}
                  className="w-40 rounded-md border border-border bg-background/60 px-2 py-1 text-sm font-semibold outline-none focus:border-primary/60"
                />
                <span className="rounded border border-border bg-background/40 px-2 py-0.5 text-[10px] uppercase tracking-wide text-muted-foreground">
                  {b.mundo} · {b.local}
                </span>
                {o?.hidden && (
                  <span className="rounded border border-destructive/50 bg-destructive/10 px-2 py-0.5 text-[10px] font-semibold uppercase text-destructive">
                    oculto
                  </span>
                )}
                <div className="ml-auto flex items-center gap-1">
                  <button
                    onClick={() => toggleHidden(b.key)}
                    className="grid h-8 w-8 place-items-center rounded-md border border-border bg-background/60 hover:border-primary/60"
                    title={o?.hidden ? "Mostrar no painel" : "Ocultar do painel"}
                  >
                    {o?.hidden ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                  </button>
                  {o && (
                    <button
                      onClick={() => reset(b.key)}
                      className="grid h-8 w-8 place-items-center rounded-md border border-border bg-background/60 hover:border-destructive/60 hover:text-destructive"
                      title="Restaurar original"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                    </button>
                  )}
                  <button
                    onClick={() => save(b.key)}
                    disabled={savingKey === b.key}
                    className={`inline-flex items-center gap-1 rounded-md border px-2 py-1.5 text-xs font-semibold transition disabled:opacity-50 ${
                      dirty
                        ? "border-primary/60 bg-primary/15 text-primary"
                        : "border-border bg-background/60"
                    }`}
                  >
                    <Save className="h-3.5 w-3.5" /> Salvar
                  </button>
                </div>
              </div>
              <textarea
                value={d.spawns}
                onChange={(e) => set(b.key, { spawns: e.target.value })}
                rows={2}
                className="w-full rounded-md border border-border bg-background/60 px-2 py-1.5 text-xs outline-none focus:border-primary/60"
              />
            </div>
          );
        })}
        {list.length === 0 && (
          <p className="py-6 text-center text-sm text-muted-foreground">Nenhum boss encontrado.</p>
        )}
      </div>
    </section>
  );
}
