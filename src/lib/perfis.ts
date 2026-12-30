import { supabase } from "@/integrations/supabase/client";

/**
 * Perfis com foto sem gastar tráfego à toa.
 * As fotos ficam dentro do banco (algumas com MBs). Aqui a lista vem sem elas, só com a
 * impressão digital (avatar_hash); a foto é baixada uma vez e guardada no navegador até mudar.
 */
export type Perfil = {
  id: string;
  nome: string;
  avatar_url: string | null;
  classe: string | null;
  bio: string | null;
  last_seen_at: string | null;
  created_at: string;
  avatar_hash?: string | null;
};

const CAMPOS = "id,nome,classe,bio,last_seen_at,created_at";
const memoria = new Map<string, string>();

let banco: Promise<IDBDatabase | null> | null = null;
function abrir() {
  banco ??= new Promise((ok) => {
    try {
      const r = indexedDB.open("utopia-fotos", 1);
      r.onupgradeneeded = () => r.result.createObjectStore("fotos");
      r.onsuccess = () => ok(r.result);
      r.onerror = () => ok(null);
      r.onblocked = () => ok(null);
    } catch {
      ok(null); // navegador sem armazenamento: usa só a memória
    }
  });
  return banco;
}

async function lerGuardadas(hashes: string[]) {
  const db = hashes.length ? await abrir() : null;
  if (!db) return;
  await new Promise<void>((ok) => {
    try {
      const tx = db.transaction("fotos", "readonly");
      const loja = tx.objectStore("fotos");
      for (const h of hashes) {
        const r = loja.get(h);
        r.onsuccess = () => {
          if (typeof r.result === "string") memoria.set(h, r.result);
        };
      }
      tx.oncomplete = tx.onerror = tx.onabort = () => ok();
    } catch {
      ok();
    }
  });
}

async function guardar(novas: [string, string][]) {
  const db = novas.length ? await abrir() : null;
  if (!db) return;
  try {
    const loja = db.transaction("fotos", "readwrite").objectStore("fotos");
    for (const [h, foto] of novas) loja.put(foto, h);
  } catch {
    /* cheio: baixa de novo na próxima visita */
  }
}

/** apaga do navegador as fotos que ninguém usa mais (só com a lista completa em mãos) */
async function faxina(usadas: Set<string>) {
  const db = await abrir();
  if (!db) return;
  try {
    const loja = db.transaction("fotos", "readwrite").objectStore("fotos");
    const r = loja.getAllKeys();
    r.onsuccess = () => {
      for (const k of r.result) if (!usadas.has(String(k))) loja.delete(k);
    };
  } catch {
    /* tudo bem */
  }
}

async function porFotos(linhas: Perfil[]) {
  const faltam = () => linhas.filter((p) => p.avatar_hash && !memoria.has(p.avatar_hash));
  await lerGuardadas([...new Set(faltam().map((p) => p.avatar_hash as string))]);
  // quem tem a mesma foto só precisa de um download
  const pedir = [...new Map(faltam().map((p) => [p.avatar_hash as string, p.id])).values()];
  const novas: [string, string][] = [];
  for (let i = 0; i < pedir.length; i += 20) {
    const { data } = await supabase
      .from("profiles")
      .select("avatar_url,avatar_hash" as "avatar_url")
      .in("id", pedir.slice(i, i + 20));
    for (const f of (data ?? []) as unknown as {
      avatar_url: string | null;
      avatar_hash: string | null;
    }[])
      if (f.avatar_hash && f.avatar_url) {
        memoria.set(f.avatar_hash, f.avatar_url);
        novas.push([f.avatar_hash, f.avatar_url]);
      }
  }
  void guardar(novas);
  return linhas.map((p) => ({
    ...p,
    avatar_url: p.avatar_hash ? (memoria.get(p.avatar_hash) ?? null) : null,
  }));
}

async function buscar(ids?: string[]): Promise<Perfil[]> {
  let q = supabase.from("profiles").select(`${CAMPOS},avatar_hash` as "id");
  if (ids) q = q.in("id", ids);
  const { data, error } = await q;
  if (error) {
    // banco ainda sem a coluna avatar_hash: do jeito antigo
    let velho = supabase.from("profiles").select(`${CAMPOS},avatar_url` as "id");
    if (ids) velho = velho.in("id", ids);
    return ((await velho).data ?? []) as unknown as Perfil[];
  }
  const linhas = (data ?? []) as unknown as Perfil[];
  const prontas = await porFotos(linhas);
  if (!ids && linhas.length) void faxina(new Set(linhas.map((p) => p.avatar_hash ?? "")));
  return prontas;
}

let ultima: { em: number; lista: Promise<Perfil[]> } | null = null;
/** Todos os membros. Chat, painel e páginas que pedem juntos dividem a mesma consulta. */
export function carregarPerfis(): Promise<Perfil[]> {
  if (!ultima || Date.now() - ultima.em > 10_000) ultima = { em: Date.now(), lista: buscar() };
  return ultima.lista;
}
export const carregarPerfisDe = (ids: string[]) => (ids.length ? buscar(ids) : Promise.resolve([]));

/** Junta uma mudança que chegou ao vivo sem baixar a lista outra vez. */
export async function juntarPerfil<T extends { avatar_url: string | null }>(
  antes: T | undefined,
  novo: Partial<Perfil>,
): Promise<T> {
  let foto = novo.avatar_url || antes?.avatar_url || null;
  if (novo.avatar_hash === null) foto = null;
  else if (novo.avatar_hash && novo.id) {
    if (novo.avatar_url) memoria.set(novo.avatar_hash, novo.avatar_url);
    else if (!memoria.has(novo.avatar_hash)) await porFotos([novo as Perfil]);
    foto = memoria.get(novo.avatar_hash) ?? foto;
  }
  return { ...antes, ...novo, avatar_url: foto } as unknown as T;
}
