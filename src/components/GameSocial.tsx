import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Link } from "@tanstack/react-router";
import { Check, Coins, Search, ShoppingCart, Tag, Trash2, UserMinus, UserPlus, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import {
  HEROES, RARITIES, SLOTS, fmt, heroStats, normalizeSave, petById, sellPrice, setInfo, type HeroId, type Item, type Save, type Slot,
} from "@/game/adventure";
import { HeroSprite, lookOf } from "@/game/heroes";
import { PetSprite } from "@/game/pets";
import { ItemIcon } from "@/game/ItemArt";
import { ItemCard, ItemTile } from "@/components/LissAdventurePanel";
import { Avatar } from "@/components/Avatar";
import { sfx } from "@/game/sfx";
import type { useAdvStore } from "@/game/adventure";

type Store = ReturnType<typeof useAdvStore>;
const names = new Map<string, { nome: string; avatar: string | null }>();
export async function loadProfiles(ids: string[]) {
  const miss = [...new Set(ids)].filter((i) => i && !names.has(i));
  if (!miss.length) return;
  const { data } = await supabase.from("profiles").select("id,nome,avatar_url").in("id", miss);
  for (const p of (data ?? []) as { id: string; nome: string | null; avatar_url: string | null }[]) names.set(p.id, { nome: p.nome || "Membro", avatar: p.avatar_url });
}
export const profileName = (id: string) => names.get(id)?.nome ?? "Membro";
export const profileAvatar = (id: string) => names.get(id)?.avatar ?? null;

/* ============================== Inspecionar jogador ============================== */
export function InspectModal({
  userId, me, onClose, actions,
}: {
  userId: string; me: string; onClose: () => void;
  actions?: { friend?: () => void; invite?: () => void; attack?: () => void; sell?: () => void; attackLabel?: string };
}) {
  const [save, setSave] = useState<Save | null>(null);
  const [hero, setHero] = useState<HeroId | null>(null);
  const [sel, setSel] = useState<Slot | null>(null);
  useEffect(() => {
    void (async () => {
      await loadProfiles([userId]);
      const { data } = await supabase.from("adventure_saves" as never).select("data").eq("user_id", userId).maybeSingle();
      const raw = (data as { data?: Record<string, unknown> } | null)?.data;
      if (!raw) return setSave(null);
      const s = normalizeSave(raw);
      setSave(s);
      setHero(s.explore?.hero && s.heroes[s.explore.hero]?.owned ? s.explore.hero : (s.party[0] as HeroId));
    })();
  }, [userId]);
  const isMe = userId === me;
  const st = save && hero ? heroStats(save, hero) : null;
  const lk = save && hero ? lookOf(save, hero) : null;
  const set = save && hero ? setInfo(save, hero) : null;
  const pet = save ? petById(save.pets?.active) : null;
  const it = save && hero && sel ? save.heroes[hero].eq[sel] : null;
  const owned = save ? (Object.keys(save.heroes) as HeroId[]).filter((h) => save.heroes[h].owned) : [];
  return (
    <div className="xp-reward" onClick={onClose}>
      <div className="xi-card" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-3">
          <Avatar url={profileAvatar(userId) ?? undefined} nome={profileName(userId)} className="h-11 w-11" />
          <div className="min-w-0 flex-1">
            <p className="xp-eyebrow">{isMe ? "Meu personagem" : "Personagem"}</p>
            <h3 className="truncate font-display text-xl font-bold">{profileName(userId)}</h3>
            {save && <p className="text-[11.5px] text-muted-foreground">Nv {save.lvl} · melhor fase {save.best} · {save.explore?.pk ?? 0} abates PvP · {save.explore?.bossKills ?? 0} chefes mundiais</p>}
          </div>
          <button className="xp-link" onClick={onClose}><X className="h-4 w-4" /></button>
        </div>
        {!save ? (
          <p className="py-8 text-center text-sm text-muted-foreground">Carregando…</p>
        ) : (
          <>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {owned.map((h) => (
                <button key={h} className={`xi-hero ${hero === h ? "is-on" : ""}`} style={{ ["--hc" as string]: HEROES[h].color }} onClick={() => { setHero(h); setSel(null); }}>
                  {HEROES[h].name}
                </button>
              ))}
            </div>
            {hero && st && lk && (
              <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_1fr]">
                <div className="mir-char" style={{ ["--hc" as string]: HEROES[hero].color }}>
                  <div className="mir-char-head">
                    <div className="min-w-0">
                      <p className="mir-name" style={{ color: HEROES[hero].color }}>{HEROES[hero].name}</p>
                      <p className="mir-cls">{HEROES[hero].cls} · {HEROES[hero].role}</p>
                    </div>
                    <div className="mir-cp"><small>Poder de Combate</small><b>{st.power.toLocaleString("pt-BR")}</b></div>
                  </div>
                  <div className="mir-doll">
                    <div className="mir-col">{SLOTS.slice(0, 4).map((x) => <div key={x.id} className="mir-slot"><ItemTile it={save.heroes[hero].eq[x.id]} empty={x.id} active={sel === x.id} onClick={() => setSel(x.id)} /><span className="mir-slot-lbl">{x.label}</span></div>)}</div>
                    <div className="mir-fig">
                      <span className="mir-aura" />
                      <div className="mir-fig-in"><HeroSprite id={hero} pose="idle" weapon={lk.weapon} wr={lk.wr} look={lk.look} /></div>
                      {pet && <span className="xi-pet" title={pet.name}><PetSprite species={pet.species} size={36} /></span>}
                    </div>
                    <div className="mir-col">{SLOTS.slice(4).map((x) => <div key={x.id} className="mir-slot"><ItemTile it={save.heroes[hero].eq[x.id]} empty={x.id} active={sel === x.id} onClick={() => setSel(x.id)} /><span className="mir-slot-lbl">{x.label}</span></div>)}</div>
                  </div>
                </div>
                <div className="space-y-2">
                  <div className="mir-attr">
                    {([["Ataque", fmt(st.atk)], ["Vida", fmt(st.hp)], ["Defesa", fmt(st.def)], ["Crítico", `${st.crit.toFixed(0)}%`], ["Vel. de ataque", `${st.aspd.toFixed(2)}/s`], ["DPS", fmt(st.dps)],
                      ["Conjunto", set?.rSet ? `${RARITIES[set.rSet.r].name} +${set.rSet.pct}%` : "—"], ["Aprimoramento total", `+${set?.plusTotal ?? 0}`], ["Pet", pet ? pet.name : "—"]] as [string, string][]).map(([k, v]) => (
                      <div key={k}><span>{k}</span><b>{v}</b></div>
                    ))}
                  </div>
                  {it ? <ItemCard it={it} /> : <p className="text-[11px] text-muted-foreground">Clique num equipamento para ver os detalhes.</p>}
                </div>
              </div>
            )}
            <div className="mt-3 flex flex-wrap gap-2">
              {isMe ? (
                <Link to="/aventura" className="xp-btn xp-btn-gold">Melhorar meu personagem</Link>
              ) : (
                <>
                  {actions?.friend && <button className="xp-btn xp-btn-dark" onClick={actions.friend}><UserPlus className="h-4 w-4" /> Adicionar amigo</button>}
                  {actions?.invite && <button className="xp-btn xp-btn-dark" onClick={actions.invite}>🛡️ Convidar para equipe</button>}
                  {actions?.sell && <button className="xp-btn xp-btn-dark" onClick={actions.sell}><Tag className="h-4 w-4" /> Vender item para ele</button>}
                  {actions?.attack && <button className="xp-btn xp-btn-red" onClick={actions.attack}>⚔️ {actions.attackLabel ?? "Atacar"}</button>}
                </>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

/* ============================== Amigos ============================== */
type FriendRow = { user_id: string; friend_id: string; status: "pending" | "accepted" };
export function useFriends(me: string) {
  const [rows, setRows] = useState<FriendRow[]>([]);
  const load = useCallback(async () => {
    const { data } = await supabase.from("game_friends" as never).select("user_id,friend_id,status");
    const r = ((data ?? []) as unknown) as FriendRow[];
    await loadProfiles(r.flatMap((x) => [x.user_id, x.friend_id]));
    setRows(r);
  }, []);
  useEffect(() => {
    void load();
    const ch = supabase.channel(`gf-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "game_friends" }, () => void load())
      .subscribe();
    return () => { void supabase.removeChannel(ch); };
  }, [load]);
  const friends = rows.filter((r) => r.user_id === me && r.status === "accepted").map((r) => r.friend_id);
  const incoming = rows.filter((r) => r.friend_id === me && r.status === "pending" && !friends.includes(r.user_id)).map((r) => r.user_id);
  const outgoing = rows.filter((r) => r.user_id === me && r.status === "pending").map((r) => r.friend_id);
  const request = async (to: string) => {
    const { data } = await supabase.rpc("friend_request" as never, { p_to: to } as never);
    const r = data as unknown as string;
    if (r === "aceito") toast.success(`Agora vocês são amigos! 🤝`);
    else if (r === "enviado") toast.success(`Pedido de amizade enviado para ${profileName(to)}`);
    else if (r === "ja") toast("Vocês já são amigos");
    void load();
  };
  const remove = async (o: string) => {
    await supabase.rpc("friend_remove" as never, { p_other: o } as never);
    void load();
  };
  return { friends, incoming, outgoing, request, remove };
}

/* ============================== Mercado ============================== */
type Listing = { id: number; seller: string; item: Item; name: string; rarity: number; slot: Slot; lvl: number; price: number; only_for: string | null; status: string; buyer: string | null; created_at: string; sold_at: string | null };

export function MarketModal({ store, me, onClose, sellTo, inline }: { store: Store; me: string; onClose: () => void; sellTo?: string | null; /** dentro do menu do jogo, sem fundo escuro */ inline?: boolean }) {
  const [tab, setTab] = useState<"buy" | "sell" | "mine">(sellTo ? "sell" : "buy");
  const [rows, setRows] = useState<Listing[]>([]);
  const [q, setQ] = useState("");
  const [fr, setFr] = useState<number | -1>(-1);
  const [fs, setFs] = useState<Slot | "all">("all");
  const [sort, setSort] = useState<"new" | "cheap" | "rare">("new");
  const s = store.s;

  const load = useCallback(async () => {
    const { data } = await supabase.from("market_listings" as never).select("*").order("created_at", { ascending: false }).limit(200);
    const r = ((data ?? []) as unknown) as Listing[];
    await loadProfiles(r.map((x) => x.seller));
    setRows(r);
  }, []);
  useEffect(() => {
    void load();
    // recebe o ouro das vendas
    void supabase.rpc("market_collect" as never).then(({ data }) => {
      const g = Number(data ?? 0);
      if (g > 0) { store.addGold(g); sfx("coin"); toast.success(`Você vendeu itens no mercado: +${fmt(g)} de ouro (já com 5% de taxa)`); }
    });
    const ch = supabase.channel(`mk-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "market_listings" }, () => void load())
      .subscribe();
    return () => { void supabase.removeChannel(ch); };
  }, [load, store]);

  const open = rows.filter((r) => r.status === "open" && r.seller !== me);
  const list = useMemo(() => {
    let l = open.filter((r) => (fr === -1 || r.rarity === fr) && (fs === "all" || r.slot === fs) && (!q || r.name.toLowerCase().includes(q.toLowerCase())));
    if (sort === "cheap") l = [...l].sort((a, b) => a.price - b.price);
    if (sort === "rare") l = [...l].sort((a, b) => b.rarity - a.rarity || b.lvl - a.lvl);
    return l;
  }, [open, fr, fs, q, sort]);
  const mine = rows.filter((r) => r.seller === me);

  const buy = async (l: Listing) => {
    if (s.inv.length >= store.bagMax) return toast.error("Mochila cheia");
    if (!store.spendGold(l.price)) return toast.error("Ouro insuficiente");
    const { data } = await supabase.rpc("market_buy" as never, { p_id: l.id } as never);
    const res = data as unknown as { item: Item; price: number } | null;
    if (!res) { store.addGold(l.price); toast.error("Alguém comprou antes de você"); return void load(); }
    store.receiveItem(res.item);
    sfx("item");
    toast.success(`Comprou ${res.item.name} por ${fmt(l.price)} de ouro`);
    void load();
  };
  const cancel = async (l: Listing) => {
    const { data } = await supabase.rpc("market_cancel" as never, { p_id: l.id } as never);
    if (!data) return toast.error("Não deu para cancelar (já foi vendido?)");
    if (!store.receiveItem(data as unknown as Item)) toast.error("Mochila cheia: libere espaço e tente de novo");
    else toast.success("Anúncio cancelado, o item voltou para a mochila");
    void load();
  };

  return (
    <div className={inline ? "pt-2" : "xp-reward"} onClick={inline ? undefined : onClose}>
      <div className={inline ? "xm-inline" : "xm-card"} onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-3">
          <ShoppingCart className="h-6 w-6 text-[#f3d98c]" />
          <div className="min-w-0 flex-1">
            <p className="xp-eyebrow">Mercado da guilda</p>
            <h3 className="font-display text-xl font-bold">Compre e venda itens com o pessoal</h3>
          </div>
          <span className="text-sm font-bold text-[#ffd34d]"><Coins className="mr-1 inline h-4 w-4" />{fmt(s.gold)}</span>
          {!inline && <button className="xp-link" onClick={onClose} aria-label="Fechar"><X className="h-4 w-4" /></button>}
        </div>
        <div className="adv-seg mt-3">
          <button className={tab === "buy" ? "on" : ""} onClick={() => setTab("buy")}>Comprar ({open.length})</button>
          <button className={tab === "sell" ? "on" : ""} onClick={() => setTab("sell")}>Anunciar item</button>
          <button className={tab === "mine" ? "on" : ""} onClick={() => setTab("mine")}>Meus anúncios ({mine.filter((m) => m.status === "open").length})</button>
        </div>

        {tab === "buy" && (
          <div className="mt-3 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="xm-search"><Search className="h-3.5 w-3.5" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar item…" /></span>
              <select className="xm-sel" value={fr} onChange={(e) => setFr(Number(e.target.value))}>
                <option value={-1}>Toda raridade</option>
                {RARITIES.map((r, i) => <option key={i} value={i}>{r.name}</option>)}
              </select>
              <select className="xm-sel" value={fs} onChange={(e) => setFs(e.target.value as Slot | "all")}>
                <option value="all">Todo tipo</option>
                {SLOTS.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
              </select>
              <select className="xm-sel" value={sort} onChange={(e) => setSort(e.target.value as "new")}>
                <option value="new">Mais novos</option><option value="cheap">Mais baratos</option><option value="rare">Mais raros</option>
              </select>
            </div>
            <div className="xm-list">
              {!list.length && <p className="p-6 text-center text-xs text-muted-foreground">Nenhum item à venda com esses filtros.</p>}
              {list.map((l) => (
                <div key={l.id} className="xm-row" style={{ ["--rc" as string]: RARITIES[l.rarity]?.color }}>
                  <ItemTile it={l.item} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-bold" style={{ color: RARITIES[l.rarity]?.color }}>{l.name}{l.item.plus ? ` +${l.item.plus}` : ""}</p>
                    <p className="text-[11px] text-muted-foreground">{RARITIES[l.rarity]?.name} · {SLOTS.find((x) => x.id === l.slot)?.label}{l.item.cls ? ` de ${HEROES[l.item.cls].cls}` : ""} · Nv {l.lvl}{l.item.ex ? " · exclusivo" : ""} · por {profileName(l.seller)}{l.only_for ? " · reservado para você" : ""}</p>
                  </div>
                  <button className="xp-btn xp-btn-gold" disabled={s.gold < l.price} onClick={() => buy(l)}>🪙 {fmt(l.price)}</button>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === "sell" && <SellPane store={store} sellTo={sellTo ?? null} onDone={() => { setTab("mine"); void load(); }} />}

        {tab === "mine" && (
          <div className="xm-list mt-3">
            {!mine.length && <p className="p-6 text-center text-xs text-muted-foreground">Você ainda não anunciou nada.</p>}
            {mine.map((l) => (
              <div key={l.id} className="xm-row" style={{ ["--rc" as string]: RARITIES[l.rarity]?.color }}>
                <ItemTile it={l.item} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-bold" style={{ color: RARITIES[l.rarity]?.color }}>{l.name}</p>
                  <p className="text-[11px] text-muted-foreground">
                    🪙 {fmt(l.price)} · {l.status === "open" ? "à venda" : l.status === "sold" ? `vendido para ${profileName(l.buyer ?? "")}` : "cancelado"}{l.only_for ? ` · só para ${profileName(l.only_for)}` : ""}
                  </p>
                </div>
                {l.status === "open" && <button className="xp-btn xp-btn-dark" onClick={() => cancel(l)}><Trash2 className="h-3.5 w-3.5" /> Cancelar</button>}
                {l.status === "sold" && <Check className="h-4 w-4 text-emerald-400" />}
              </div>
            ))}
            <p className="mt-2 text-[10.5px] text-muted-foreground">O ouro das vendas cai na sua conta sozinho quando você abre o mercado (taxa de 5%).</p>
          </div>
        )}
      </div>
    </div>
  );
}

function SellPane({ store, sellTo, onDone }: { store: Store; sellTo: string | null; onDone: () => void }) {
  const s = store.s;
  const [sel, setSel] = useState<string | null>(null);
  const it = s.inv.find((x) => x.id === sel) ?? null;
  const [price, setPrice] = useState("");
  const items = [...s.inv].filter((x) => !x.lock && x.trade).sort((a, b) => b.r - a.r || b.lvl - a.lvl);
  const suggest = it ? sellPrice(it) * (it.ex ? 12 : 6) : 0;
  const list = async () => {
    if (!it) return;
    const p = Math.round(Number(price.replace(/\D/g, "")));
    if (!p || p < 1) return toast.error("Coloque um preço");
    const taken = store.takeForMarket(it.id);
    if (!taken) return toast.error("Esse item não pode ser vendido");
    const { error } = await supabase.rpc("market_list" as never, { p_item: taken, p_price: p, p_only: sellTo } as never);
    if (error) { store.receiveItem(taken); toast.error(error.message.includes("limite") ? "Você já tem 20 anúncios abertos" : "Não deu para anunciar"); return; }
    sfx("coin");
    toast.success(`${taken.name} anunciado por ${fmt(p)} de ouro${sellTo ? ` (só para ${profileName(sellTo)})` : ""}`);
    setSel(null); setPrice("");
    onDone();
  };
  return (
    <div className="mt-3 grid gap-3 md:grid-cols-[1fr_260px]">
      <div>
        <p className="mb-2 text-[12px] text-muted-foreground">Só itens com <b>⚖️ balança</b> (negociáveis) podem ser vendidos.</p>
        {sellTo && <p className="mb-2 text-[12px]">Venda direta: só <b>{profileName(sellTo)}</b> vai ver e poder comprar.</p>}
        <div className="xm-grid">
          {items.map((x) => <ItemTile key={x.id} it={x} active={sel === x.id} onClick={() => { setSel(x.id); setPrice(String(sellPrice(x) * (x.ex ? 12 : 6))); }} />)}
          {!items.length && <p className="text-xs text-muted-foreground">Você ainda não tem itens com ⚖️ balança. Itens <b>Raros ou melhores</b> que caem de monstros e baús têm 35% de chance de vir com ela, e tudo que você <b>fabrica na Oficina</b> vem com ela.</p>}
        </div>
      </div>
      <div className="space-y-2">
        {it ? (
          <>
            <ItemCard it={it} />
            <label className="block text-[11px] font-bold text-muted-foreground">Preço em ouro</label>
            <input className="xm-price" value={price} onChange={(e) => setPrice(e.target.value)} inputMode="numeric" />
            <p className="text-[10.5px] text-muted-foreground">Sugestão: {fmt(suggest)} · a loja pagaria {fmt(sellPrice(it))}</p>
            <button className="xp-btn xp-btn-gold w-full justify-center" onClick={list}><Tag className="h-4 w-4" /> Anunciar</button>
          </>
        ) : (
          <p className="text-xs text-muted-foreground">Escolha um item da mochila para anunciar.</p>
        )}
      </div>
    </div>
  );
}

/** linha de amigo (usada no painel da exploração) */
export function FriendRowView({ id, online, onInspect, onRemove }: { id: string; online: boolean; onInspect: () => void; onRemove: () => void }) {
  return (
    <div className="xp-mem">
      <Avatar url={profileAvatar(id) ?? undefined} nome={profileName(id)} className="h-6 w-6" />
      <button className="min-w-0 flex-1 truncate text-left text-[12px] hover:underline" onClick={onInspect}>{profileName(id)}</button>
      <i className={online ? "is-on" : ""} title={online ? "explorando agora" : "fora"} />
      <button className="xp-link text-rose-300" onClick={onRemove} title="Desfazer amizade"><UserMinus className="h-3 w-3" /></button>
    </div>
  );
}
export { ItemIcon };
