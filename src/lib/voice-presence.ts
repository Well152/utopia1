/** Quem está em cada canal de voz da Neutropia (presença do Supabase Realtime). */
export type VoicePresence = {
  voice: string | null;
  nome: string;
  avatar_url: string | null;
  muted: boolean;
  sharing: boolean;
};

export type VoiceOccupant = VoicePresence & { id: string };

/** Converte o presenceState (várias abas por usuário) numa lista com 1 entrada por pessoa. */
export function voiceOccupants(state: Record<string, VoicePresence[]>): VoiceOccupant[] {
  const out: VoiceOccupant[] = [];
  for (const [id, metas] of Object.entries(state)) {
    // se a pessoa tem várias abas, vale a que está numa call
    const meta = metas.find((m) => m.voice) ?? metas[0];
    if (meta) out.push({ id, voice: meta.voice ?? null, nome: meta.nome, avatar_url: meta.avatar_url, muted: !!meta.muted, sharing: !!meta.sharing });
  }
  return out.sort((a, b) => a.nome.localeCompare(b.nome));
}
