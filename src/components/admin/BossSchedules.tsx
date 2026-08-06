import { useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { BOSSES } from "@/data/bosses";
import { useBosses, spawnsFor } from "@/hooks/use-bosses";
import { useRegion } from "@/hooks/use-region";
import { Clock3, Save, RotateCcw, Eye, EyeOff, Search, Globe2, Loader2 } from "lucide-react";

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

function toMinutes(s: string): number {
  const m = s.match(/(\d{1,2}):(\d{2})\s*(AM|PM)/i);
  if (!m) return 0;
  let h = Number(m[1]);
  if (m[3].toUpperCase() === "PM" && h !== 12) h += 12;
  if (m[3].toUpperCase() === "AM" && h === 12) h = 0;
  return h * 60 + Number(m[2]);
}

function fromMinutes(total: number): string {
  const m = ((total % 1440) + 1440) % 1440;
  const h24 = Math.floor(m / 60);
  const p = h24 >= 12 ? "PM" : "AM";
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${String(h12).padStart(2, "0")}:${String(m % 60).padStart(2, "0")} ${p}`;
}

const BASE = "__base__";

export function BossSchedules() {
  const { overrides } = useBosses();
  const { regions } = useRegion();
  const [scope, setScope] = useState<string>(BASE);
  const [filter, setFilter] = useState("");
  const [drafts, setDrafts] = useState<Record<string, { nome: string; spawns: string }>>({});
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [shifting, setShifting] = useState(false);

  const region = scope === BASE ? undefined : scope;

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
      drafts[`${scope}:${key}`] ?? {
        nome: o?.nome ?? b.nome,
        spawns: spawnsFor(b, o, region).join(", "),
      }
    );
  }

  function set(key: string, patch: Partial<{ nome: string; spawns: string }>) {
    const cur = draftFor(key);
    setDrafts((d) => ({ ...d, [`${scope}:${key}`]: { ...cur, ...patch } }));
  }

  function clearDraft(key: string) {
    setDrafts((x) => {
      const c = { ...x };
      delete c[`${scope}:${key}`];
      return c;
    });
  }

  function rowFor(key: string, spawns: string[], nome: string | null) {
    const o = overrides[key];
    const b = BOSSES.find((x) => x.key === key)!;
    if (region) {
      return {
        boss_key: key,
        nome: nome,
        spawns: o?.spawns ?? null,
        spawns_by_region: { ...(o?.spawns_by_region ?? {}), [region]: spawns },
        hidden: o?.hidden ?? false,
      };
    }
    return {
      boss_key: key,
      nome: nome,
      spawns,
      spawns_by_region: o?.spawns_by_region ?? {},
      hidden: o?.hidden ?? false,
    };
    void b;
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
    const { data, error } = await supabase
      .from("boss_overrides")
      .upsert(rowFor(key, spawns, d.nome.trim() || null), { onConflict: "boss_key" })
      .select("boss_key")
      .single();
    setSavingKey(null);
    if (error) return toast.error(error.message);
    if (!data) return toast.error("O horário não foi confirmado pelo banco. Tente novamente.");
    clearDraft(key);
    toast.success(region ? `Horários do fuso ${region} atualizados!` : "Horários atualizados!");
  }

  async function toggleHidden(key: string) {
    const hidden = !(overrides[key]?.hidden ?? false);
    const o = overrides[key];
    const { error } = await supabase.from("boss_overrides").upsert(
      {
        boss_key: key,
        nome: o?.nome ?? null,
        spawns: o?.spawns ?? null,
        spawns_by_region: o?.spawns_by_region ?? {},
        hidden,
      },
      { onConflict: "boss_key" },
    );
    if (error) return toast.error(error.message);
    toast.success(hidden ? "Boss oculto no painel" : "Boss visível novamente");
  }

  async function reset(key: string) {
    const o = overrides[key];
    if (region) {
      if (!confirm(`Voltar este boss para o horário padrão no fuso ${region}?`)) return;
      const byRegion = { ...(o?.spawns_by_region ?? {}) };
      delete byRegion[region];
      const { error } = await supabase.from("boss_overrides").upsert(
        {
          boss_key: key,
          nome: o?.nome ?? null,
          spawns: o?.spawns ?? null,
          spawns_by_region: byRegion,
          hidden: o?.hidden ?? false,
        },
        { onConflict: "boss_key" },
      );
      if (error) return toast.error(error.message);
    } else {
      if (!confirm("Voltar este boss para os horários originais?")) return;
      const { error } = await supabase.from("boss_overrides").delete().eq("boss_key", key);
      if (error) return toast.error(error.message);
    }
    clearDraft(key);
    toast.success("Boss restaurado");
  }

  /** Desloca todos os horários do fuso selecionado (útil quando EU/ASIA/INMENA estão fora de sincronia). */
  async function shiftAll(minutes: number) {
    if (!region) return toast.error("Escolha um fuso para deslocar os horários");
    if (!confirm(`Deslocar TODOS os bosses do fuso ${region} em ${minutes > 0 ? "+" : ""}${minutes} min?`))
      return;
    setShifting(true);
    const rows = BOSSES.map((b) => {
      const o = overrides[b.key];
      const spawns = spawnsFor(b, o, region).map((s) => fromMinutes(toMinutes(s) + minutes));
      return {
        boss_key: b.key,
        nome: o?.nome ?? null,
        spawns: o?.spawns ?? null,
        spawns_by_region: { ...(o?.spawns_by_region ?? {}), [region]: spawns },
        hidden: o?.hidden ?? false,
      };
    });
    const { error } = await supabase.from("boss_overrides").upsert(rows, { onConflict: "boss_key" });
    setShifting(false);
    if (error) return toast.error(error.message);
    setDrafts({});
    toast.success(`Horários do fuso ${region} deslocados em ${minutes} min`);
  }

  async function copyBaseToRegion() {
    if (!region) return;
    if (!confirm(`Copiar os horários padrão para o fuso ${region}?`)) return;
    setShifting(true);
    const rows = BOSSES.map((b) => {
      const o = overrides[b.key];
      return {
        boss_key: b.key,
        nome: o?.nome ?? null,
        spawns: o?.spawns ?? null,
        spawns_by_region: {
          ...(o?.spawns_by_region ?? {}),
          [region]: spawnsFor(b, o, undefined),
        },
        hidden: o?.hidden ?? false,
      };
    });
    const { error } = await supabase.from("boss_overrides").upsert(rows, { onConflict: "boss_key" });
    setShifting(false);
    if (error) return toast.error(error.message);
    setDrafts({});
    toast.success("Horários padrão copiados");
  }

  return (
    <section className="panel p-4 mb-6">
      <h2 className="font-semibold mb-1 flex items-center gap-2">
        <Clock3 className="h-4 w-4 text-primary" /> Horários dos bosses por fuso
      </h2>
      <p className="text-xs text-muted-foreground mb-3">
        Escolha o fuso e edite os horários daquele servidor (separe por vírgula, use 13:00 ou 01:00
        PM). Os horários são sempre a hora local do servidor escolhido. O "Padrão" vale para os fusos
        que não tiverem horário próprio.
      </p>

      <div className="mb-3 flex flex-wrap items-center gap-1.5">
        <Globe2 className="mr-1 h-4 w-4 text-primary" />
        <button
          onClick={() => setScope(BASE)}
          className={`rounded-md border px-3 py-1.5 text-xs font-semibold transition ${
            scope === BASE
              ? "border-primary/60 bg-primary/15 text-primary"
              : "border-border bg-background/60 hover:border-primary/40"
          }`}
        >
          Padrão
        </button>
        {regions.map((r) => {
          const has = Object.values(overrides).some(
            (o) => (o.spawns_by_region?.[r.key]?.length ?? 0) > 0,
          );
          return (
            <button
              key={r.key}
              onClick={() => setScope(r.key)}
              className={`rounded-md border px-3 py-1.5 text-xs font-semibold transition ${
                scope === r.key
                  ? "border-primary/60 bg-primary/15 text-primary"
                  : "border-border bg-background/60 hover:border-primary/40"
              }`}
            >
              {r.flag} {r.key}
              {has && <span className="ml-1 text-primary">•</span>}
            </button>
          );
        })}
      </div>

      {region && (
        <div className="mb-3 flex flex-wrap items-center gap-2 rounded-md border border-border/60 bg-secondary/30 p-2.5">
          <span className="text-xs text-muted-foreground">
            Ajuste rápido do fuso <b className="text-foreground">{region}</b>:
          </span>
          {[-60, -30, 30, 60].map((m) => (
            <button
              key={m}
              disabled={shifting}
              onClick={() => shiftAll(m)}
              className="rounded-md border border-border bg-background/60 px-2.5 py-1 text-xs font-semibold hover:border-primary/60 disabled:opacity-50"
            >
              {m > 0 ? `+${m}` : m} min
            </button>
          ))}
          <button
            disabled={shifting}
            onClick={copyBaseToRegion}
            className="ml-auto inline-flex items-center gap-1 rounded-md border border-border bg-background/60 px-2.5 py-1 text-xs font-semibold hover:border-primary/60 disabled:opacity-50"
          >
            {shifting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null} Copiar padrão
          </button>
        </div>
      )}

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
          const dirty = !!drafts[`${scope}:${b.key}`];
          const custom = region
            ? (o?.spawns_by_region?.[region]?.length ?? 0) > 0
            : (o?.spawns?.length ?? 0) > 0;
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
                {custom && (
                  <span className="rounded border border-primary/40 bg-primary/10 px-2 py-0.5 text-[10px] font-semibold uppercase text-primary">
                    {region ? region : "editado"}
                  </span>
                )}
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
                  {(custom || (!region && o)) && (
                    <button
                      onClick={() => reset(b.key)}
                      className="grid h-8 w-8 place-items-center rounded-md border border-border bg-background/60 hover:border-destructive/60 hover:text-destructive"
                      title="Restaurar"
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
