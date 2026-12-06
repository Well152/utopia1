import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Swords, Trophy, History, Eye, Shield, Flame, Crown, Loader2, Heart, Crosshair, Zap, Send, Link2, Check, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { useGuildData } from "@/hooks/use-guild-data";
import { Avatar } from "@/components/Avatar";
import { PageHeader } from "@/components/PageHeader";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ArenaBattle, lineupOf } from "@/components/ArenaBattle";
import { HEROES, HERO_IDS, RARITIES, SLOTS, fmt, heroStats, normalizeSave, type Save } from "@/game/adventure";
import { HeroSprite, lookOf, HeroFace } from "@/game/heroes";
import { SLOT_ICON } from "@/game/sprites";
import { ItemIcon } from "@/game/ItemArt";

export const Route = createFileRoute("/_app/arena")({
  head: () => ({ meta: [{ title: "Arena — Utopia" }] }),
  component: ArenaPage,
});

type Row = { user_id: string; data: Save; power: number; best: number; lvl: number; rating: number; wins: number; losses: number; updated_at: string };
type Invite = { id: string; from_user: string; to_user: string; status: string; created_at: string };
type Battle = { id: string; attacker: string; defender: string; attacker_won: boolean; delta: number; created_at: string };

const tierOf = (r: number) =>
  r >= 1600 ? { n: "Lenda", c: "#ff5fae" } : r >= 1400 ? { n: "Diamante", c: "#8ab4ff" } : r >= 1250 ? { n: "Ouro", c: "#ffcf3d" } : r >= 1100 ? { n: "Prata", c: "#c9d4e4" } : { n: "Bronze", c: "#d08a4a" };

function ArenaPage() {
  const { user } = useAuth();
  const { profiles } = useGuildData();
  const [rows, setRows] = useState<Row[]>([]);
  const [battles, setBattles] = useState<Battle[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<"fight" | "rank" | "log">("fight");
  const [view, setView] = useState<Row | null>(null);
  const [fight, setFight] = useState<Row | null>(null);
  const [busy, setBusy] = useState(false);
  const [fightN, setFightN] = useState(0);
  const [invites, setInvites] = useState<Invite[]>([]);
  const [inviteFrom, setInviteFrom] = useState<string | null>(null);

  const load = useCallback(async () => {
    const inv = await supabase.from("arena_invites" as never).select("*").eq("status", "pending").order("created_at", { ascending: false }).limit(30);
    setInvites((inv.data as Invite[] | null) ?? []);
    const [a, b] = await Promise.all([
      supabase.from("adventure_saves" as never).select("user_id,data,power,best,lvl,rating,wins,losses,updated_at").order("rating", { ascending: false }),
      supabase.from("arena_battles" as never).select("*").order("created_at", { ascending: false }).limit(60),
    ]);
    setRows(((a.data as Row[] | null) ?? []).map((r) => ({ ...r, data: normalizeSave(r.data as unknown as Record<string, unknown>) })));
    setBattles((b.data as Battle[] | null) ?? []);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
    if (!user) return;
    const ch = supabase
      .channel(`arena-${user.id}`)
      .on("postgres_changes" as never, { event: "*", schema: "public", table: "arena_invites" } as never, () => load())
      .on("postgres_changes" as never, { event: "INSERT", schema: "public", table: "arena_battles" } as never, () => load())
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [load, user]);

  // link de desafio: /arena?desafio=<id>
  const [autoFoe, setAutoFoe] = useState<string | null>(() => (typeof window === "undefined" ? null : new URLSearchParams(window.location.search).get("desafio")));
  useEffect(() => {
    if (!autoFoe || loading) return;
    const r = rows.find((x) => x.user_id === autoFoe);
    setAutoFoe(null);
    window.history.replaceState(null, "", "/arena");
    if (r && r.user_id !== user?.id) startFight(r);
    else if (!r) toast.error("Esse membro ainda não tem grupo na aventura");
  }, [autoFoe, loading, rows]); // eslint-disable-line react-hooks/exhaustive-deps

  const invite = async (to: string) => {
    if (!user) return;
    const { error } = await supabase.from("arena_invites" as never).insert({ from_user: user.id, to_user: to } as never);
    if (error) toast.error(error.message);
    else toast.success(`Convite enviado para ${nameOf(to)}! Ele vai receber um aviso no site.`);
  };
  const copyLink = async () => {
    const link = `${window.location.origin}/arena?desafio=${user?.id}`;
    try {
      await navigator.clipboard.writeText(link);
      toast.success("Link de desafio copiado! Mande no WhatsApp/Discord da guilda.");
    } catch {
      toast(link);
    }
  };
  const answer = async (iv: Invite, accept: boolean) => {
    await supabase.from("arena_invites" as never).update({ status: accept ? "accepted" : "declined" } as never).eq("id", iv.id);
    setInvites((l) => l.filter((x) => x.id !== iv.id));
    if (accept) {
      const r = rows.find((x) => x.user_id === iv.from_user);
      if (r) {
        setInviteFrom(iv.from_user);
        startFight(r);
      } else toast.error("O grupo desse membro não foi encontrado");
    }
  };

  const me = rows.find((r) => r.user_id === user?.id);
  const nameOf = (id: string) => profiles[id]?.nome ?? "Membro";
  const today = battles.filter((b) => b.attacker === user?.id && Date.now() - new Date(b.created_at).getTime() < 86400000).length;
  const opponents = useMemo(() => {
    const mine = me?.rating ?? 1000;
    return rows.filter((r) => r.user_id !== user?.id).sort((a, b) => Math.abs(a.rating - mine) - Math.abs(b.rating - mine));
  }, [rows, me, user]);

  const finish = async (won: boolean) => {
    if (!fight) return;
    setBusy(true);
    const { data, error } = await supabase.rpc("arena_result" as never, { p_defender: fight.user_id, p_won: won } as never);
    setBusy(false);
    if (error) toast.error(error.message);
    else {
      const d = (data as { delta: number }).delta;
      toast[won ? "success" : "error"](won ? `Vitória contra ${nameOf(fight.user_id)}! +${d} pontos` : `Derrota para ${nameOf(fight.user_id)}. -${d} pontos`);
      setInviteFrom(null);
    }
    load();
  };

  const startFight = (r: Row) => {
    if (!me) return toast.error("Abra o Painel primeiro para criar o seu grupo");
    if (!lineupOf(r.data).length) return toast.error("Esse membro ainda não tem heróis");
    if (today >= 30) return toast.error("Limite de 30 batalhas por dia");
    setFightN((n) => n + 1);
    setFight(r);
  };

  const myTier = tierOf(me?.rating ?? 1000);

  return (
    <main className="page-shell">
      <PageHeader eyebrow="Aventura" title="Arena" icon={<Swords className="h-7 w-7 text-primary" />} />

      {/* meu cartão */}
      <section className="arena-me mb-5">
        <div className="flex items-center gap-3">
          <Avatar url={profiles[user?.id ?? ""]?.avatar_url} nome={nameOf(user?.id ?? "")} className="h-12 w-12" />
          <div>
            <p className="text-lg font-bold">{nameOf(user?.id ?? "")}</p>
            <p className="text-xs text-muted-foreground">
              {me ? <>Nv {me.lvl} · fase {me.best} · poder <b className="text-foreground">{fmt(me.power)}</b></> : "Abra o Painel para criar o seu grupo de heróis"}
            </p>
          </div>
        </div>
        <div className="flex items-end gap-1.5">
          {me && lineupOf(me.data).map((h) => {
            const lk = lookOf(me.data, h);
            return (
              <div key={h} className="arena-mini-fig" title={HEROES[h].name}>
                <HeroSprite id={h} pose="idle" weapon={lk.weapon} wr={lk.wr} look={lk.look} />
              </div>
            );
          })}
        </div>
        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="arena-stat"><span style={{ color: myTier.c }}><Crown className="mx-auto h-4 w-4" /></span><b>{me?.rating ?? 1000}</b><small>{myTier.n}</small></div>
          <div className="arena-stat"><Trophy className="mx-auto h-4 w-4 text-emerald-400" /><b>{me?.wins ?? 0}–{me?.losses ?? 0}</b><small>vitórias–derrotas</small></div>
          <div className="arena-stat"><Swords className="mx-auto h-4 w-4 text-primary" /><b>{30 - today}</b><small>batalhas hoje</small></div>
        </div>
      </section>

      {invites.filter((i) => i.to_user === user?.id).length > 0 && (
        <section className="mb-4 space-y-2">
          {invites.filter((i) => i.to_user === user?.id).map((iv) => (
            <div key={iv.id} className="arena-invite">
              <Avatar url={profiles[iv.from_user]?.avatar_url} nome={nameOf(iv.from_user)} className="h-9 w-9" />
              <span className="min-w-0 flex-1">
                <b>{nameOf(iv.from_user)}</b> te desafiou para uma batalha! ⚔️
                <small className="block text-muted-foreground">{new Date(iv.created_at).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}</small>
              </span>
              <button className="arena-btn flex-none" onClick={() => answer(iv, true)}><Check className="h-3.5 w-3.5" /> Aceitar</button>
              <button className="arena-btn-s flex-none" onClick={() => answer(iv, false)}><X className="h-3.5 w-3.5" /> Recusar</button>
            </div>
          ))}
        </section>
      )}

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <button className="arena-btn-s flex-none" onClick={copyLink}><Link2 className="h-3.5 w-3.5" /> Copiar meu link de desafio</button>
        {invites.filter((i) => i.from_user === user?.id).length > 0 && (
          <span className="text-xs text-muted-foreground">
            Convites enviados aguardando: {invites.filter((i) => i.from_user === user?.id).map((i) => nameOf(i.to_user)).join(", ")}
          </span>
        )}
      </div>

      <div className="adv-seg mb-4">
        <button className={tab === "fight" ? "on" : ""} onClick={() => setTab("fight")}><Swords className="h-3.5 w-3.5" /> Desafiar</button>
        <button className={tab === "rank" ? "on" : ""} onClick={() => setTab("rank")}><Trophy className="h-3.5 w-3.5" /> Ranking</button>
        <button className={tab === "log" ? "on" : ""} onClick={() => setTab("log")}><History className="h-3.5 w-3.5" /> Histórico</button>
      </div>

      {loading ? (
        <div className="grid place-items-center py-16"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>
      ) : tab === "fight" ? (
        <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {opponents.map((r) => {
            const t = tierOf(r.rating);
            return (
              <div key={r.user_id} className="arena-card" style={{ ["--tc" as string]: t.c }}>
                <div className="flex items-center gap-2.5">
                  <Avatar url={profiles[r.user_id]?.avatar_url} nome={nameOf(r.user_id)} className="h-10 w-10" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{nameOf(r.user_id)}</p>
                    <p className="text-[11px] text-muted-foreground">Nv {r.lvl} · fase {r.best} · <span style={{ color: t.c }}>{t.n} {r.rating}</span></p>
                  </div>
                  <span className="text-right text-[11px] text-muted-foreground"><Flame className="inline h-3 w-3 text-[#ff8a3d]" /> {fmt(r.power)}</span>
                </div>
                <div className="arena-card-team">
                  {lineupOf(r.data).map((h) => {
                    const lk = lookOf(r.data, h);
                    return (
                      <div key={h} className="arena-mini-fig">
                        <HeroSprite id={h} pose="idle" weapon={lk.weapon} wr={lk.wr} look={lk.look} />
                      </div>
                    );
                  })}
                </div>
                <div className="flex gap-1.5">
                  <button className="arena-btn-s" onClick={() => setView(r)} title="Ver perfil"><Eye className="h-3.5 w-3.5" /> Perfil</button>
                  <button className="arena-btn-s" onClick={() => invite(r.user_id)} title="Enviar convite para ele te desafiar"><Send className="h-3.5 w-3.5" /> Convidar</button>
                  <button className="arena-btn" disabled={busy} onClick={() => startFight(r)}><Swords className="h-3.5 w-3.5" /> Batalhar</button>
                </div>
              </div>
            );
          })}
          {!opponents.length && (
            <p className="col-span-full rounded-2xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
              Ainda ninguém da guilda jogou a aventura. Quando os membros abrirem o painel, os grupos deles aparecem aqui para você desafiar!
            </p>
          )}
        </section>
      ) : tab === "rank" ? (
        <section className="space-y-1.5">
          {rows.map((r, i) => {
            const t = tierOf(r.rating);
            return (
              <button key={r.user_id} onClick={() => setView(r)} className={`arena-rank ${r.user_id === user?.id ? "is-me" : ""}`}>
                <span className="w-7 text-center font-bold">{i < 3 ? ["🥇", "🥈", "🥉"][i] : i + 1}</span>
                <Avatar url={profiles[r.user_id]?.avatar_url} nome={nameOf(r.user_id)} className="h-8 w-8" />
                <span className="min-w-0 flex-1 truncate text-left font-semibold">{nameOf(r.user_id)}</span>
                <span className="hidden items-center gap-0.5 sm:flex">{lineupOf(r.data).map((h) => <HeroFace key={h} id={h} size={22} look={lookOf(r.data, h).look} />)}</span>
                <span className="w-20 text-right text-xs text-muted-foreground"><Flame className="inline h-3 w-3 text-[#ff8a3d]" /> {fmt(r.power)}</span>
                <span className="w-16 text-right text-xs">{r.wins}–{r.losses}</span>
                <span className="w-24 text-right font-bold" style={{ color: t.c }}>{r.rating} <small className="font-normal">{t.n}</small></span>
              </button>
            );
          })}
        </section>
      ) : (
        <section className="space-y-1.5">
          {battles.map((b) => {
            const mine = b.attacker === user?.id || b.defender === user?.id;
            const iWon = (b.attacker === user?.id && b.attacker_won) || (b.defender === user?.id && !b.attacker_won);
            return (
              <div key={b.id} className={`arena-log ${mine ? (iWon ? "win" : "lose") : ""}`}>
                <span className={b.attacker_won ? "font-bold text-emerald-400" : ""}>{nameOf(b.attacker)}</span>
                <Swords className="h-3.5 w-3.5 text-muted-foreground" />
                <span className={!b.attacker_won ? "font-bold text-emerald-400" : ""}>{nameOf(b.defender)}</span>
                <span className="ml-auto text-xs text-muted-foreground">±{b.delta} · {new Date(b.created_at).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}</span>
              </div>
            );
          })}
          {!battles.length && <p className="text-sm text-muted-foreground">Nenhuma batalha ainda.</p>}
        </section>
      )}

      {/* perfil de outro membro */}
      <Dialog open={!!view} onOpenChange={(o) => !o && setView(null)}>
        <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
          {view && <PlayerProfile row={view} name={nameOf(view.user_id)} onFight={view.user_id !== user?.id ? () => { setView(null); startFight(view); } : undefined} />}
        </DialogContent>
      </Dialog>

      {/* batalha */}
      <Dialog open={!!fight} onOpenChange={(o) => !o && !busy && setFight(null)}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>Batalha na Arena</DialogTitle>
            <DialogDescription>{nameOf(user?.id ?? "")} contra {fight ? nameOf(fight.user_id) : ""}{inviteFrom ? " · desafio aceito" : ""}</DialogDescription>
          </DialogHeader>
          {fight && (
            <ArenaBattle
              key={fightN}
              me={me!.data}
              foe={fight.data}
              meName={nameOf(user?.id ?? "")}
              foeName={nameOf(fight.user_id)}
              onEnd={finish}
            />
          )}
        </DialogContent>
      </Dialog>
    </main>
  );
}

function PlayerProfile({ row, name, onFight }: { row: Row; name: string; onFight?: () => void }) {
  const s = row.data;
  const t = tierOf(row.rating);
  return (
    <>
      <DialogHeader>
        <DialogTitle className="flex items-center gap-2">
          {name} <span className="text-sm font-normal" style={{ color: t.c }}>{t.n} · {row.rating}</span>
        </DialogTitle>
        <DialogDescription>
          Nv {s.lvl} · melhor fase {s.best} · poder {fmt(row.power)} · {row.wins} vitórias e {row.losses} derrotas na arena · {fmt(s.total)} monstros
        </DialogDescription>
      </DialogHeader>
      <div className="space-y-2">
        {HERO_IDS.filter((h) => s.heroes[h]?.owned).map((h) => {
          const st = heroStats(s, h);
          const lk = lookOf(s, h);
          const d = HEROES[h];
          return (
            <div key={h} className="adv-prof" style={{ ["--hc" as string]: d.color }}>
              <div className="adv-prof-fig"><HeroSprite id={h} pose="idle" weapon={lk.weapon} wr={lk.wr} look={lk.look} /></div>
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-2 text-sm font-bold">
                  <span style={{ color: d.color }}>{d.name}</span> <small className="font-normal text-muted-foreground">{d.cls}</small>
                  {!s.party.includes(h) && <small className="rounded bg-muted px-1.5 text-[10px]">reserva</small>}
                  <span className="ml-auto text-xs text-[#ff8a3d]"><Flame className="inline h-3 w-3" /> {fmt(st.dps)} DPS</span>
                </p>
                <div className="mt-1 flex flex-wrap gap-x-3 text-[11px]">
                  <span><Swords className="inline h-3 w-3" /> {fmt(st.atk)}</span>
                  <span><Heart className="inline h-3 w-3" /> {fmt(st.hp)}</span>
                  <span><Shield className="inline h-3 w-3" /> {fmt(st.def)}</span>
                  <span><Crosshair className="inline h-3 w-3" /> {st.crit.toFixed(0)}%</span>
                  <span><Zap className="inline h-3 w-3" /> {st.aspd.toFixed(2)}/s</span>
                </div>
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {SLOTS.map((sl) => {
                    const it = s.heroes[h].eq[sl.id];
                    const Icon = SLOT_ICON[sl.id];
                    return (
                      <span key={sl.id} className="arena-eq" title={it ? `${it.name} +${it.plus} (${RARITIES[it.r].name})` : sl.label} style={{ ["--rc" as string]: it ? RARITIES[it.r].color : "#555" }}>
                        {it ? <ItemIcon it={it} size={22} /> : <Icon className="h-3.5 w-3.5" />}
                        {it && it.plus > 0 && <i>+{it.plus}</i>}
                      </span>
                    );
                  })}
                </div>
              </div>
            </div>
          );
        })}
      </div>
      {onFight && (
        <button className="arena-btn mt-3 w-full justify-center" onClick={onFight}>
          <Swords className="h-4 w-4" /> Desafiar {name}
        </button>
      )}
    </>
  );
}
