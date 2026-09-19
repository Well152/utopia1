import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Clock3, Eye, EyeOff, Globe2, Loader2, Plus, RotateCcw, Save, Search, Trash2, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { BOSSES, type Boss } from "@/data/bosses";
import { spawnsFor, useBosses } from "@/hooks/use-bosses";
import { useRegion } from "@/hooks/use-region";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const BASE = "__base__";
type Draft = { nome: string; times: string[] };
type NewBoss = { nome: string; mundo: string; camada: string; level: string; local: string; times: string[] };
const EMPTY_BOSS: NewBoss = { nome: "", mundo: "W1", camada: "Camada 1", level: "", local: "", times: ["12:00"] };

function toMinutes(value: string) {
  const ampm = value.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (ampm) {
    let hour = Number(ampm[1]) % 12;
    if (ampm[3].toUpperCase() === "PM") hour += 12;
    return hour * 60 + Number(ampm[2]);
  }
  const h24 = value.match(/^(\d{1,2}):(\d{2})$/);
  if (!h24) return -1;
  const hour = Number(h24[1]);
  const minute = Number(h24[2]);
  return hour <= 23 && minute <= 59 ? hour * 60 + minute : -1;
}

function to24(value: string) {
  const minutes = toMinutes(value);
  if (minutes < 0) return "00:00";
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}

function toDisplay(value: string) {
  const minutes = toMinutes(value);
  if (minutes < 0) return null;
  const hour = Math.floor(minutes / 60);
  const period = hour >= 12 ? "PM" : "AM";
  const hour12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${String(hour12).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")} ${period}`;
}

function shiftTime(value: string, amount: number) {
  const minutes = toMinutes(value);
  const shifted = ((minutes + amount) % 1440 + 1440) % 1440;
  return `${String(Math.floor(shifted / 60)).padStart(2, "0")}:${String(shifted % 60).padStart(2, "0")}`;
}

function slug(value: string) {
  return value.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function TimeEditor({ times, onChange }: { times: string[]; onChange: (times: string[]) => void }) {
  const sorted = [...times].sort((a, b) => toMinutes(a) - toMinutes(b));
  return (
    <div className="flex flex-wrap gap-2">
      {sorted.map((time, index) => (
        <div key={`${time}-${index}`} className="flex items-center rounded-md border border-border bg-background/70 shadow-sm">
          <Input
            type="time"
            value={to24(time)}
            aria-label={`Horário ${index + 1}`}
            onChange={(event) => {
              const next = [...sorted];
              next[index] = event.target.value;
              onChange(next);
            }}
            className="h-9 w-[112px] border-0 bg-transparent shadow-none focus-visible:ring-0"
          />
          <Button type="button" variant="ghost" size="icon" className="h-9 w-8 text-muted-foreground hover:text-destructive" onClick={() => onChange(sorted.filter((_, i) => i !== index))} title="Remover horário">
            <X className="h-4 w-4" />
          </Button>
        </div>
      ))}
      <Button type="button" variant="outline" size="sm" onClick={() => onChange([...sorted, "12:00"])}>
        <Plus className="h-4 w-4" /> Horário
      </Button>
    </div>
  );
}

export function BossSchedules() {
  const { allBosses, overrides, customBosses } = useBosses();
  const { regions } = useRegion();
  const [scope, setScope] = useState(BASE);
  const [filter, setFilter] = useState("");
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [shifting, setShifting] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [creating, setCreating] = useState(false);
  const [newBoss, setNewBoss] = useState<NewBoss>(EMPTY_BOSS);
  const region = scope === BASE ? undefined : scope;
  const customKeys = useMemo(() => new Set(customBosses.map((boss) => boss.boss_key)), [customBosses]);

  const list = useMemo(() => {
    const query = filter.trim().toLowerCase();
    return allBosses.filter((boss) => !query || `${boss.nome} ${boss.local} ${boss.mundo}`.toLowerCase().includes(query));
  }, [allBosses, filter]);

  function draftFor(boss: Boss): Draft {
    const stored = drafts[`${scope}:${boss.key}`];
    if (stored) return stored;
    const override = overrides[boss.key];
    const custom = customBosses.find((item) => item.boss_key === boss.key);
    const spawns = custom
      ? region && custom.spawns_by_region?.[region]?.length
        ? custom.spawns_by_region[region]
        : custom.spawns
      : spawnsFor(boss, override, region);
    return { nome: boss.nome, times: spawns.map(to24) };
  }

  function updateDraft(boss: Boss, patch: Partial<Draft>) {
    const current = draftFor(boss);
    setDrafts((all) => ({ ...all, [`${scope}:${boss.key}`]: { ...current, ...patch } }));
  }

  function clearDraft(key: string) {
    setDrafts((all) => {
      const next = { ...all };
      delete next[`${scope}:${key}`];
      return next;
    });
  }

  async function save(boss: Boss) {
    const draft = draftFor(boss);
    const spawns = draft.times.map(toDisplay);
    if (spawns.some((time) => !time)) return toast.error("Revise os horários informados.");
    const cleanSpawns = spawns.filter((time): time is string => Boolean(time));
    setSavingKey(boss.key);
    if (customKeys.has(boss.key)) {
      const row = customBosses.find((item) => item.boss_key === boss.key);
      if (!row) {
        setSavingKey(null);
        return toast.error("Boss personalizado não encontrado.");
      }
      const byRegion = { ...(row.spawns_by_region ?? {}) };
      if (region) byRegion[region] = cleanSpawns;
      const { error } = await supabase.from("custom_bosses").update({
        nome: draft.nome.trim() || boss.nome,
        spawns: region ? row.spawns : cleanSpawns,
        spawns_by_region: byRegion,
      }).eq("boss_key", boss.key);
      setSavingKey(null);
      if (error) return toast.error(error.message);
    } else {
      const override = overrides[boss.key];
      const byRegion = { ...(override?.spawns_by_region ?? {}) };
      if (region) byRegion[region] = cleanSpawns;
      const { error } = await supabase.from("boss_overrides").upsert({
        boss_key: boss.key,
        nome: draft.nome.trim() || null,
        spawns: region ? override?.spawns ?? null : cleanSpawns,
        spawns_by_region: byRegion,
        hidden: override?.hidden ?? false,
      }, { onConflict: "boss_key" });
      setSavingKey(null);
      if (error) return toast.error(error.message);
    }
    clearDraft(boss.key);
    toast.success(region ? `Horários de ${region} salvos` : "Boss atualizado");
  }

  async function toggleHidden(boss: Boss) {
    if (customKeys.has(boss.key)) {
      const row = customBosses.find((item) => item.boss_key === boss.key);
      if (!row) return;
      const { error } = await supabase.from("custom_bosses").update({ hidden: !row.hidden }).eq("boss_key", boss.key);
      if (error) return toast.error(error.message);
    } else {
      const override = overrides[boss.key];
      const { error } = await supabase.from("boss_overrides").upsert({
        boss_key: boss.key,
        nome: override?.nome ?? null,
        spawns: override?.spawns ?? null,
        spawns_by_region: override?.spawns_by_region ?? {},
        hidden: !(override?.hidden ?? false),
      }, { onConflict: "boss_key" });
      if (error) return toast.error(error.message);
    }
  }

  async function reset(boss: Boss) {
    if (customKeys.has(boss.key)) {
      const row = customBosses.find((item) => item.boss_key === boss.key);
      if (!row || !region) return;
      const byRegion = { ...(row.spawns_by_region ?? {}) };
      delete byRegion[region];
      const { error } = await supabase.from("custom_bosses").update({ spawns_by_region: byRegion }).eq("boss_key", boss.key);
      if (error) return toast.error(error.message);
    } else if (region) {
      const override = overrides[boss.key];
      const byRegion = { ...(override?.spawns_by_region ?? {}) };
      delete byRegion[region];
      const { error } = await supabase.from("boss_overrides").upsert({ boss_key: boss.key, nome: override?.nome ?? null, spawns: override?.spawns ?? null, spawns_by_region: byRegion, hidden: override?.hidden ?? false }, { onConflict: "boss_key" });
      if (error) return toast.error(error.message);
    } else {
      const { error } = await supabase.from("boss_overrides").delete().eq("boss_key", boss.key);
      if (error) return toast.error(error.message);
    }
    clearDraft(boss.key);
    toast.success("Horário restaurado");
  }

  async function deleteCustom(boss: Boss) {
    if (!confirm(`Excluir o boss personalizado “${boss.nome}”?`)) return;
    const { error } = await supabase.from("custom_bosses").delete().eq("boss_key", boss.key);
    if (error) return toast.error(error.message);
    toast.success("Boss excluído");
  }

  async function createBoss() {
    if (!newBoss.nome.trim() || !newBoss.local.trim() || !newBoss.mundo.trim()) return toast.error("Preencha nome, mundo e local.");
    const displayTimes = newBoss.times.map(toDisplay);
    if (displayTimes.some((time) => !time)) return toast.error("Revise os horários.");
    setCreating(true);
    const key = `custom:${slug(newBoss.mundo)}:${slug(newBoss.nome)}:${Date.now().toString(36)}`;
    const { error } = await supabase.from("custom_bosses").insert({
      boss_key: key,
      nome: newBoss.nome.trim(),
      mundo: newBoss.mundo.trim(),
      camada: newBoss.camada.trim() || "Camada 1",
      level: newBoss.level.trim() || "-",
      local: newBoss.local.trim(),
      spawns: displayTimes.filter((time): time is string => Boolean(time)),
    });
    setCreating(false);
    if (error) return toast.error(error.message);
    setNewBoss(EMPTY_BOSS);
    setShowNew(false);
    toast.success("Novo boss adicionado ao painel");
  }

  async function shiftAll(amount: number) {
    if (!region || !confirm(`Mover todos os horários de ${region} em ${amount > 0 ? "+" : ""}${amount} minutos?`)) return;
    setShifting(true);
    const standardRows = BOSSES.map((boss) => {
      const override = overrides[boss.key];
      return { boss_key: boss.key, nome: override?.nome ?? null, spawns: override?.spawns ?? null, spawns_by_region: { ...(override?.spawns_by_region ?? {}), [region]: spawnsFor(boss, override, region).map((time) => toDisplay(shiftTime(time, amount))).filter((time): time is string => Boolean(time)) }, hidden: override?.hidden ?? false };
    });
    const customUpdates = customBosses.map((boss) => supabase.from("custom_bosses").update({ spawns_by_region: { ...(boss.spawns_by_region ?? {}), [region]: (boss.spawns_by_region?.[region] ?? boss.spawns).map((time) => toDisplay(shiftTime(time, amount))).filter((time): time is string => Boolean(time)) } }).eq("boss_key", boss.boss_key));
    const results = await Promise.all([supabase.from("boss_overrides").upsert(standardRows, { onConflict: "boss_key" }), ...customUpdates]);
    setShifting(false);
    const failed = results.find((result) => result.error);
    if (failed?.error) return toast.error(failed.error.message);
    setDrafts({});
    toast.success(`Horários de ${region} ajustados`);
  }

  return (
    <section className="panel mb-6 overflow-hidden">
      <header className="border-b border-border/60 bg-secondary/25 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 font-display text-lg"><Clock3 className="h-5 w-5 text-primary" /> Horários e bosses</h2>
            <p className="mt-1 text-xs text-muted-foreground">Edite cada horário separadamente ou cadastre um boss novo.</p>
          </div>
          <Button onClick={() => setShowNew((value) => !value)}><Plus className="h-4 w-4" /> Novo boss</Button>
        </div>
      </header>

      {showNew && (
        <div className="border-b border-primary/30 bg-primary/5 p-4 sm:p-5">
          <div className="mb-4 flex items-center justify-between"><h3 className="font-semibold">Cadastrar novo boss</h3><Button variant="ghost" size="icon" onClick={() => setShowNew(false)}><X /></Button></div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <Input placeholder="Nome do boss" value={newBoss.nome} onChange={(e) => setNewBoss((b) => ({ ...b, nome: e.target.value }))} className="lg:col-span-2" />
            <Input placeholder="Mundo (ex.: W9)" value={newBoss.mundo} onChange={(e) => setNewBoss((b) => ({ ...b, mundo: e.target.value }))} />
            <Input placeholder="Camada" value={newBoss.camada} onChange={(e) => setNewBoss((b) => ({ ...b, camada: e.target.value }))} />
            <Input placeholder="Nível" value={newBoss.level} onChange={(e) => setNewBoss((b) => ({ ...b, level: e.target.value }))} />
            <Input placeholder="Local do spawn" value={newBoss.local} onChange={(e) => setNewBoss((b) => ({ ...b, local: e.target.value }))} className="sm:col-span-2 lg:col-span-5" />
          </div>
          <div className="mt-4"><p className="mb-2 text-xs font-semibold uppercase text-muted-foreground">Horários padrão</p><TimeEditor times={newBoss.times} onChange={(times) => setNewBoss((b) => ({ ...b, times }))} /></div>
          <div className="mt-4 flex justify-end"><Button onClick={createBoss} disabled={creating}>{creating ? <Loader2 className="animate-spin" /> : <Save />} Cadastrar boss</Button></div>
        </div>
      )}

      <div className="p-4 sm:p-5">
        <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="flex flex-wrap items-center gap-1.5"><Globe2 className="mr-1 h-4 w-4 text-primary" /><Button size="sm" variant={scope === BASE ? "default" : "outline"} onClick={() => setScope(BASE)}>Padrão</Button>{regions.map((r) => <Button key={r.key} size="sm" variant={scope === r.key ? "default" : "outline"} onClick={() => setScope(r.key)}>{r.flag} {r.key}</Button>)}</div>
          <div className="relative min-w-[220px] flex-1 lg:ml-auto lg:max-w-sm"><Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" /><Input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Buscar boss, mundo ou local" className="pl-9" /></div>
        </div>

        {region && <div className="mb-4 flex flex-wrap items-center gap-2 rounded-md border border-border bg-secondary/30 p-3"><span className="mr-1 text-xs text-muted-foreground">Ajustar todos em <b className="text-foreground">{region}</b></span>{[-60, -30, 30, 60].map((amount) => <Button key={amount} variant="outline" size="sm" disabled={shifting} onClick={() => shiftAll(amount)}>{amount > 0 ? `+${amount}` : amount} min</Button>)}</div>}

        <div className="space-y-3">
          {list.map((boss) => {
            const draft = draftFor(boss);
            const override = overrides[boss.key];
            const custom = customKeys.has(boss.key);
            const customRow = customBosses.find((item) => item.boss_key === boss.key);
            const hidden = custom ? customRow?.hidden : override?.hidden;
            const dirty = Boolean(drafts[`${scope}:${boss.key}`]);
            const hasCustomTime = region ? custom ? Boolean(customRow?.spawns_by_region?.[region]?.length) : Boolean(override?.spawns_by_region?.[region]?.length) : custom || Boolean(override?.spawns?.length);
            return <article key={boss.key} className={`rounded-md border p-4 transition ${dirty ? "border-primary/60 bg-primary/5" : "border-border/60 bg-secondary/20"}`}>
              <div className="flex flex-col gap-3 lg:flex-row lg:items-start">
                <div className="min-w-0 lg:w-72"><Input value={draft.nome} onChange={(e) => updateDraft(boss, { nome: e.target.value })} className="font-semibold" /><p className="mt-1.5 truncate text-xs text-muted-foreground">{boss.mundo} · {boss.camada} · {boss.local}</p><div className="mt-2 flex gap-1">{custom && <span className="chip">personalizado</span>}{hasCustomTime && <span className="chip">{region ?? "editado"}</span>}{hidden && <span className="chip text-destructive">oculto</span>}</div></div>
                <div className="min-w-0 flex-1"><p className="mb-2 text-[11px] font-semibold uppercase text-muted-foreground">Spawns em {region ?? "horário padrão"}</p><TimeEditor times={draft.times} onChange={(times) => updateDraft(boss, { times })} /></div>
                <div className="flex shrink-0 gap-1 lg:flex-col"><Button variant="outline" size="icon" onClick={() => toggleHidden(boss)} title={hidden ? "Mostrar boss" : "Ocultar boss"}>{hidden ? <EyeOff /> : <Eye />}</Button>{(hasCustomTime || (!region && override)) && <Button variant="outline" size="icon" onClick={() => reset(boss)} title="Restaurar"><RotateCcw /></Button>}<Button size="icon" onClick={() => save(boss)} disabled={savingKey === boss.key} title="Salvar">{savingKey === boss.key ? <Loader2 className="animate-spin" /> : <Save />}</Button>{custom && <Button variant="destructive" size="icon" onClick={() => deleteCustom(boss)} title="Excluir boss"><Trash2 /></Button>}</div>
              </div>
            </article>;
          })}
          {list.length === 0 && <p className="py-10 text-center text-sm text-muted-foreground">Nenhum boss encontrado.</p>}
        </div>
      </div>
    </section>
  );
}
