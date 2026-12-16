/** Quem está em cada canal de voz da Neutropia (presença do Supabase Realtime). */
export type VoicePresence = {
  voice: string | null;
  deafened?: boolean;
  at?: number;
  nome: string;
  avatar_url: string | null;
  muted: boolean;
  sharing: boolean;
};

export type VoiceOccupant = VoicePresence & { id: string };

/** Id único desta aba (cada aba é uma conexão separada na presença). */
export const TAB_ID = typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID().slice(0, 8) : Math.random().toString(36).slice(2, 10);
export const presenceKey = (uid: string) => `${uid}|${TAB_ID}`;
export const uidOf = (key: string) => key.split("|")[0];

/**
 * Converte o presenceState (chaves "uid|aba") numa lista com 1 entrada por pessoa.
 * Se a pessoa tem várias abas, vale a atualização mais recente.
 */
export function voiceOccupants(state: Record<string, VoicePresence[]>): VoiceOccupant[] {
  const best = new Map<string, VoicePresence>();
  for (const [key, metas] of Object.entries(state)) {
    const uid = uidOf(key);
    for (const meta of metas) {
      const cur = best.get(uid);
      // vale a ação mais recente (sair depois de entrar ganha de uma entrada antiga)
      const score = (m: VoicePresence) => m.at ?? 0;
      if (!cur || score(meta) > score(cur)) best.set(uid, meta);
    }
  }
  return [...best.entries()]
    .map(([id, m]) => ({ id, voice: m.voice ?? null, nome: m.nome, avatar_url: m.avatar_url, muted: !!m.muted, sharing: !!m.sharing, deafened: !!m.deafened }))
    .sort((a, b) => a.nome.localeCompare(b.nome));
}
