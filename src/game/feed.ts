import { useEffect, useSyncExternalStore } from "react";
import { supabase } from "@/integrations/supabase/client";

/** Mural da guilda (estilo MIR4): drops raros de todo mundo, ao vivo. */
export type FeedRow = {
  id: number;
  user_id: string;
  kind: "item" | "pet";
  rarity: number;
  name: string;
  source: "drop" | "bau" | "cubo" | "invocacao" | "loja" | "oficina" | "chefe" | "exploracao" | "mundial";
  slot: string | null;
  created_at: string;
  nome?: string;
  avatar?: string | null;
};

export const SOURCE_LABEL: Record<FeedRow["source"], string> = {
  drop: "caçando monstros",
  chefe: "derrotando um chefe",
  bau: "abrindo um baú",
  cubo: "no Cubo de Fusão",
  invocacao: "na Invocação",
  loja: "na Loja",
  oficina: "fabricando na Oficina",
  exploracao: "na Exploração",
  mundial: "derrotando o Chefe Mundial",
};

type State = { list: FeedRow[]; queue: FeedRow[]; loaded: boolean };
let state: State = { list: [], queue: [], loaded: false };
const subs = new Set<() => void>();
const names = new Map<string, { nome: string; avatar: string | null }>();
let started = false;
let users = 0;
let channel: ReturnType<typeof supabase.channel> | null = null;
let poll: ReturnType<typeof setInterval> | null = null;

/** coloca linhas novas no mural e na fila do anúncio (sem repetir) */
async function addRows(raw: FeedRow[]) {
  const fresh = raw.filter((r) => !state.list.some((x) => x.id === r.id));
  if (!fresh.length) return;
  const rows = (await withNames(fresh)).filter((r) => !state.list.some((x) => x.id === r.id));
  if (!rows.length) return;
  rows.sort((a, b) => a.id - b.id);
  set({
    list: [...rows.slice().reverse(), ...state.list].slice(0, 60),
    queue: [...state.queue, ...rows].slice(-8),
  });
}

/** o próprio jogo avisa na hora (não espera o tempo real) */
export function pushFeedRow(row: FeedRow) {
  void addRows([row]);
}

const emit = () => subs.forEach((f) => f());
const set = (p: Partial<State>) => {
  state = { ...state, ...p };
  emit();
};

async function withNames(rows: FeedRow[]) {
  const miss = [...new Set(rows.map((r) => r.user_id).filter((id) => !names.has(id)))];
  if (miss.length) {
    const { data } = await supabase.from("profiles").select("id,nome,avatar_url").in("id", miss);
    for (const p of (data ?? []) as { id: string; nome: string | null; avatar_url: string | null }[]) {
      names.set(p.id, { nome: p.nome || "Membro", avatar: p.avatar_url });
    }
  }
  return rows.map((r) => ({ ...r, nome: names.get(r.user_id)?.nome ?? "Membro", avatar: names.get(r.user_id)?.avatar ?? null }));
}

function start() {
  if (started) return;
  started = true;
  void (async () => {
    const { data } = await supabase
      .from("adventure_feed" as never)
      .select("*")
      .order("created_at", { ascending: false })
      .limit(60);
    const rows = await withNames(((data ?? []) as unknown) as FeedRow[]);
    // o que caiu nos últimos 2 minutos ainda passa na tela
    const recent = rows.filter((r) => Date.now() - new Date(r.created_at).getTime() < 120_000).reverse().slice(-4);
    set({ list: rows, loaded: true, queue: [...state.queue, ...recent.filter((r) => !state.queue.some((q) => q.id === r.id))].slice(-8) });
  })();
  // reserva: se o tempo real cair, busca os novos a cada 20s
  poll = setInterval(async () => {
    if (typeof document !== "undefined" && document.hidden) return;
    const maxId = state.list.reduce((m, r) => Math.max(m, r.id), 0);
    const { data } = await supabase
      .from("adventure_feed" as never)
      .select("*")
      .gt("id", maxId)
      .order("id", { ascending: true })
      .limit(10);
    if (data?.length) void addRows((data as unknown) as FeedRow[]);
  }, 20_000);
  channel = supabase
    .channel(`adv-feed-${Math.random().toString(36).slice(2)}`)
    .on("postgres_changes", { event: "INSERT", schema: "public", table: "adventure_feed" }, async (p) => {
      void addRows([p.new as FeedRow]);
    })
    .subscribe();
}

function stop() {
  if (channel) void supabase.removeChannel(channel);
  channel = null;
  if (poll) clearInterval(poll);
  poll = null;
  started = false;
}

/** tira o primeiro anúncio da fila (depois que ele passou na tela) */
export function shiftFeedQueue() {
  set({ queue: state.queue.slice(1) });
}

export function useFeed() {
  useEffect(() => {
    users++;
    start();
    return () => {
      users--;
      if (users <= 0) stop();
    };
  }, []);
  return useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    () => state,
    () => state,
  );
}
