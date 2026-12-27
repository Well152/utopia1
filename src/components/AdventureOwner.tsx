import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Gift as GiftIcon, RefreshCw, RotateCcw, Send, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import {
  CHESTS, CRAFT_MATS, HEROES, HERO_IDS, MAX_PLUS, PETS, RARITIES, SLOTS, fmt, giftLabel,
  type AdvStore, type ChestKind, type CraftMat, type Gift, type HeroId, type Slot,
} from "@/game/adventure";

/**
 * Painel do dono: envia presentes, mostra o que mais consome o banco e faz wipe.
 * Quem garante que só o owner usa é o banco (adventure_is_owner), não esta tela.
 */
type Profile = { id: string; nome: string | null };
type Sent = { id: number; user_id: string; gift: Gift; note: string | null; created_at: string; claimed_at: string | null; cancelled_at: string | null };
type Stats = {
  db_bytes: number;
  tables: { name: string; bytes: number; rows: number; writes: number; reads: number }[];
  players: { total: number; day: number; week: number; save_bytes: number; gold: number };
  top: { user_id: string; bytes: number; rev: number; power: number; best: number; gold: number; updated_at: string }[];
  market_open: number;
  wipes: { id: number; user_id: string | null; kind: "wipe" | "undo"; undone: boolean; players: number; created_at: string; has_backup: boolean }[];
};
const KINDS: { id: Gift["kind"]; label: string }[] = [
  { id: "item", label: "Item" }, { id: "gold", label: "Ouro" }, { id: "chest", label: "Baú" }, { id: "mat", label: "Material da Oficina" },
  { id: "potions", label: "Poções" }, { id: "tickets", label: "Pergaminhos" }, { id: "protect", label: "Pedras de Proteção" }, { id: "pet", label: "Pet" },
];
const size = (b: number) => (b >= 1048576 ? `${(b / 1048576).toFixed(1)} MB` : b >= 1024 ? `${(b / 1024).toFixed(0)} KB` : `${b} B`);
const when = (d: string) => new Date(d).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
const btn = "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition disabled:cursor-not-allowed disabled:opacity-50";
const btnP = `${btn} bg-primary text-primary-foreground hover:opacity-90`;
const btnS = `${btn} border border-border bg-card hover:bg-muted`;
const btnR = `${btn} bg-rose-600 text-white hover:bg-rose-500`;

function why(msg: string) {
  if (/Could not find the function|does not exist|schema cache/i.test(msg)) return "Falta rodar o arquivo 20261227010000_adventure_owner_panel.sql no Supabase.";
  if (msg.includes("sem_permissao")) return "Só o dono do site pode fazer isso.";
  if (msg.includes("quantidade_invalida")) return "Quantidade inválida (máximo 10 mil; ouro, 1 trilhão).";
  if (msg.includes("sem_backup")) return "Esse backup não existe mais.";
  return msg;
}

export function AdventureOwner({ store, me }: { store: AdvStore; me: string }) {
  const [tab, setTab] = useState<"send" | "system">("send");
  const [people, setPeople] = useState<Profile[]>([]);
  useEffect(() => {
    void supabase.from("profiles").select("id,nome").then(({ data }) => setPeople(((data ?? []) as Profile[]).sort((a, b) => (a.nome ?? "").localeCompare(b.nome ?? ""))));
  }, []);
  const nameOf = useCallback((id: string) => people.find((p) => p.id === id)?.nome ?? id.slice(0, 8), [people]);
  return (
    <div className="space-y-3 pt-2">
      <div className="adv-seg">
        <button className={tab === "send" ? "on" : ""} onClick={() => setTab("send")}>Enviar itens</button>
        <button className={tab === "system" ? "on" : ""} onClick={() => setTab("system")}>Sistema</button>
      </div>
      {tab === "send" ? <SendPane store={store} me={me} people={people} nameOf={nameOf} /> : <SystemPane store={store} people={people} nameOf={nameOf} />}
    </div>
  );
}

function SendPane({ store, me, people, nameOf }: { store: AdvStore; me: string; people: Profile[]; nameOf: (id: string) => string }) {
  const [kind, setKind] = useState<Gift["kind"]>("item");
  const [amount, setAmount] = useState("1");
  const [chest, setChest] = useState<ChestKind>("e");
  const [mat, setMat] = useState<CraftMat>("ore");
  const [pet, setPet] = useState(PETS[0].id);
  const [slot, setSlot] = useState<Slot>("weapon");
  const [r, setR] = useState(3);
  const [cls, setCls] = useState<HeroId>("liss");
  const [plus, setPlus] = useState("0");
  const [lvl, setLvl] = useState("");
  const [note, setNote] = useState("");
  const [q, setQ] = useState("");
  const [to, setTo] = useState<string[]>([]);
  const [all, setAll] = useState(false);
  const [ask, setAsk] = useState(false);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState<Sent[]>([]);
  const load = useCallback(() => {
    void supabase.from("adventure_gifts" as never).select("id,user_id,gift,note,created_at,claimed_at,cancelled_at").order("id", { ascending: false }).limit(40).then(({ data }) => setSent((data ?? []) as never));
  }, []);
  useEffect(load, [load]);

  const gift: Gift =
    kind === "item" ? { kind, item: { slot, r, plus: Math.min(MAX_PLUS, Math.max(0, Math.floor(Number(plus) || 0))), lvl: Math.floor(Number(lvl)) || null, ...(slot === "weapon" ? { cls } : {}) } }
    : kind === "pet" ? { kind, pet }
    : { kind, amount: Math.floor(Number(amount) || 0), ...(kind === "chest" ? { chest } : {}), ...(kind === "mat" ? { mat } : {}) };
  const list = useMemo(() => people.filter((p) => (p.nome ?? "").toLowerCase().includes(q.toLowerCase())), [people, q]);
  const pick = (id: string) => { setAsk(false); setTo((l) => (l.includes(id) ? l.filter((x) => x !== id) : [...l, id])); };

  const send = async () => {
    if (all && !ask) return setAsk(true);
    setAsk(false);
    setBusy(true);
    const { data, error } = await supabase.rpc("adventure_gift_send" as never, { p_users: to, p_all: all, p_gift: gift, p_note: note } as never);
    setBusy(false);
    if (error) return void toast.error("Não enviou", { description: why(error.message) });
    toast.success(`${giftLabel(gift)} enviado para ${Number(data)} jogador(es)`, { description: "Chega em até 1 minuto para quem está jogando, ou quando a pessoa abrir o jogo." });
    if (all || to.includes(me)) store.watchGrants();
    setTo([]); setNote("");
    load();
  };
  const cancel = async (id: number) => {
    const { data, error } = await supabase.rpc("adventure_gift_cancel" as never, { p_id: id } as never);
    if (error || !data) toast.error(error ? why(error.message) : "A pessoa já recebeu esse presente");
    else toast.success("Envio cancelado");
    load();
  };

  return (
    <>
      <section className="own-card">
        <h4>O que enviar</h4>
        <div className="own-form">
          <label>Tipo<select value={kind} onChange={(e) => setKind(e.target.value as Gift["kind"])}>{KINDS.map((k) => <option key={k.id} value={k.id}>{k.label}</option>)}</select></label>
          {kind === "item" && (
            <>
              <label>Peça<select value={slot} onChange={(e) => setSlot(e.target.value as Slot)}>{SLOTS.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}</select></label>
              {slot === "weapon" && <label>Herói<select value={cls} onChange={(e) => setCls(e.target.value as HeroId)}>{HERO_IDS.map((h) => <option key={h} value={h}>{HEROES[h].name}</option>)}</select></label>}
              <label>Raridade<select value={r} onChange={(e) => setR(Number(e.target.value))} style={{ color: RARITIES[r].color }}>{RARITIES.map((x, i) => <option key={i} value={i}>{x.name}</option>)}</select></label>
              <label>Aprimoramento (+)<input type="number" min={0} max={MAX_PLUS} value={plus} onChange={(e) => setPlus(e.target.value)} className="w-24" /></label>
              <label>Nível<input type="number" min={1} max={500} value={lvl} onChange={(e) => setLvl(e.target.value)} placeholder="o da pessoa" className="w-32" /></label>
            </>
          )}
          {kind === "chest" && <label>Baú<select value={chest} onChange={(e) => setChest(e.target.value as ChestKind)}>{(Object.keys(CHESTS) as ChestKind[]).map((k) => <option key={k} value={k}>{CHESTS[k].name}</option>)}</select></label>}
          {kind === "mat" && <label>Material<select value={mat} onChange={(e) => setMat(e.target.value as CraftMat)}>{(Object.keys(CRAFT_MATS) as CraftMat[]).map((k) => <option key={k} value={k}>{CRAFT_MATS[k].name}</option>)}</select></label>}
          {kind === "pet" && <label>Pet<select value={pet} onChange={(e) => setPet(e.target.value)}>{PETS.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>}
          {kind !== "item" && kind !== "pet" && <label>Quantidade<input type="number" min={1} value={amount} onChange={(e) => setAmount(e.target.value)} className="w-36" /></label>}
          <label className="flex-1">Recado (opcional)<input value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} placeholder="Ex.: valeu pela ajuda no boss!" /></label>
        </div>
      </section>

      <section className="own-card space-y-2">
        <h4>Para quem</h4>
        <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={all} onChange={(e) => { setAll(e.target.checked); setAsk(false); }} /> Todos que jogam a Aventura</label>
        {!all && (
          <>
            <input className="own-in w-full" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Procurar membro" aria-label="Procurar membro" />
            <div className="own-people">
              {list.map((p) => <button key={p.id} aria-pressed={to.includes(p.id)} className={to.includes(p.id) ? "on" : ""} onClick={() => pick(p.id)}>{p.nome ?? p.id.slice(0, 8)}{p.id === me ? " (você)" : ""}</button>)}
              {!list.length && <span className="text-xs text-muted-foreground">Ninguém com esse nome.</span>}
            </div>
          </>
        )}
        <button className={ask ? btnR : btnP} disabled={busy || (!all && !to.length)} onClick={send}>
          <Send className="h-3.5 w-3.5" /> {ask ? `Confirmar: ${giftLabel(gift)} para TODOS` : `Enviar ${giftLabel(gift)}${all ? " para todos" : to.length ? ` para ${to.length === 1 ? nameOf(to[0]) : `${to.length} pessoas`}` : ""}`}
        </button>
      </section>

      <section className="own-card">
        <h4><GiftIcon className="mr-1 inline h-4 w-4" />Últimos envios</h4>
        {!sent.length && <p className="text-xs text-muted-foreground">Nenhum envio ainda.</p>}
        {!!sent.length && (
          <div className="own-tw"><table>
            <thead><tr><th>Jogador</th><th>Presente</th><th>Quando</th><th>Situação</th></tr></thead>
            <tbody>{sent.map((g) => (
              <tr key={g.id}>
                <td>{nameOf(g.user_id)}</td><td>{giftLabel(g.gift)}</td><td>{when(g.created_at)}</td>
                <td>{g.cancelled_at ? "cancelado" : g.claimed_at ? "recebido" : <button className="text-rose-300 underline" onClick={() => cancel(g.id)}>esperando · cancelar</button>}</td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
      </section>
    </>
  );
}

function SystemPane({ store, people, nameOf }: { store: AdvStore; people: Profile[]; nameOf: (id: string) => string }) {
  const [st, setSt] = useState<Stats | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [target, setTarget] = useState("all");
  const [word, setWord] = useState("");
  const [busy, setBusy] = useState(false);
  const [undo, setUndo] = useState<number | null>(null);
  const load = useCallback(async () => {
    const { data, error } = await supabase.rpc("adventure_system_stats" as never);
    setErr(error ? why(error.message) : null);
    if (!error) setSt(data as unknown as Stats);
  }, []);
  useEffect(() => { void load(); }, [load]);

  const wipe = async () => {
    setBusy(true);
    const { data, error } = await supabase.rpc("adventure_wipe" as never, { p_user: target === "all" ? null : target, p_confirm: word } as never);
    setBusy(false);
    if (error) return void toast.error("O wipe não foi feito", { description: why(error.message) });
    setWord("");
    toast.success(`Wipe feito: ${(data as unknown as { players: number }).players} jogador(es)`, { description: "O backup ficou guardado aqui embaixo." });
    await store.takeOver();
    void load();
  };
  const doUndo = async (id: number) => {
    if (undo !== id) return setUndo(id);
    setUndo(null);
    setBusy(true);
    const { data, error } = await supabase.rpc("adventure_wipe_undo" as never, { p_wipe: id } as never);
    setBusy(false);
    if (error) return void toast.error("Não deu para desfazer", { description: why(error.message) });
    toast.success(`${Number(data)} save(s) devolvidos`);
    await store.takeOver();
    void load();
  };

  return (
    <>
      <section className="own-card space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h4 className="!mb-0">O que está gastando mais</h4>
          <button className={btnS} onClick={() => void load()}><RefreshCw className="h-3.5 w-3.5" /> Atualizar</button>
        </div>
        {err && <p className="text-xs text-rose-300">{err}</p>}
        {!st && !err && <p className="text-xs text-muted-foreground">Carregando…</p>}
        {st && (
          <>
            <div className="own-kpis">
              <div><b>{size(st.db_bytes)}</b>banco inteiro</div>
              <div><b>{size(st.players.save_bytes)}</b>saves do jogo</div>
              <div><b>{st.players.day} de {st.players.total}</b>jogaram em 24 h</div>
              <div><b>{fmt(Number(st.players.gold))}</b>ouro somado</div>
              <div><b>{st.market_open}</b>anúncios abertos</div>
            </div>
            <div className="own-tw"><table>
              <thead><tr><th>Tabela</th><th>Espaço</th><th>Linhas</th><th>Leituras</th><th>Gravações</th></tr></thead>
              <tbody>{st.tables.map((t) => <tr key={t.name}><td>{t.name}</td><td>{size(t.bytes)}</td><td>{fmt(t.rows)}</td><td>{fmt(Number(t.reads))}</td><td>{fmt(Number(t.writes))}</td></tr>)}</tbody>
            </table></div>
            <p className="mir-sec">Jogadores que mais gastam tráfego de save</p>
            <div className="own-tw"><table>
              <thead><tr><th>Jogador</th><th>Save</th><th>Gravações</th><th>Tráfego estimado</th><th>Ouro</th><th>Fase</th></tr></thead>
              <tbody>{st.top.map((t) => <tr key={t.user_id}><td>{nameOf(t.user_id)}</td><td>{size(t.bytes)}</td><td>{fmt(t.rev)}</td><td>{size(t.bytes * t.rev)}</td><td>{fmt(Number(t.gold))}</td><td>{t.best}</td></tr>)}</tbody>
            </table></div>
            <p className="text-[11px] text-muted-foreground">Leituras e gravações são linhas tocadas desde a última vez que o banco zerou a contagem. O tráfego cobrado de verdade aparece no Supabase, em Usage.</p>
          </>
        )}
      </section>

      <section className="own-card own-danger space-y-2">
        <h4>Wipe (zerar o progresso)</h4>
        <p className="text-xs text-muted-foreground">Apaga níveis, itens, ouro, pets e pontos da arena, cancela os anúncios do Mercado e os presentes que ainda não chegaram. Quem ganhou a Samy continua com ela. Os 3 últimos wipes ficam com backup.</p>
        <div className="own-form">
          <label>Quem<select value={target} onChange={(e) => { setTarget(e.target.value); setWord(""); }}><option value="all">Todos os jogadores</option>{people.map((p) => <option key={p.id} value={p.id}>{p.nome ?? p.id.slice(0, 8)}</option>)}</select></label>
          <label>Escreva WIPE para liberar<input value={word} onChange={(e) => setWord(e.target.value)} autoComplete="off" /></label>
          <button className={btnR} disabled={word !== "WIPE" || busy} onClick={wipe}><Trash2 className="h-3.5 w-3.5" /> Zerar {target === "all" ? "todos" : nameOf(target)}</button>
        </div>
        {!!st?.wipes.length && (
          <div className="own-tw"><table>
            <thead><tr><th>Histórico</th><th>Quando</th><th>Saves</th><th></th></tr></thead>
            <tbody>{st.wipes.map((w) => (
              <tr key={w.id}>
                <td>{w.kind === "undo" ? "Desfeito" : "Wipe"} · {w.user_id ? nameOf(w.user_id) : "todos"}</td><td>{when(w.created_at)}</td><td>{w.players}</td>
                <td>{w.kind === "wipe" && !w.undone && w.has_backup && <button className={undo === w.id ? btnR : btnS} disabled={busy} onClick={() => void doUndo(w.id)}><RotateCcw className="h-3.5 w-3.5" /> {undo === w.id ? "Confirmar: perde o que jogaram depois" : "Desfazer"}</button>}</td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
      </section>
    </>
  );
}
