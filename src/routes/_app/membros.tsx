import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Users, Search, Swords, CalendarDays, X } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { useGuildData } from "@/hooks/use-guild-data";
import { janelaOnline, useConsumo } from "@/hooks/use-consumo";
import { useRoles, type AppRole } from "@/hooks/use-roles";
import { useCustomRoles } from "@/hooks/use-custom-roles";
import { RoleBadge } from "@/components/RoleBadge";
import { CustomRoleBadge } from "@/components/CustomRoleBadge";
import { Avatar } from "@/components/Avatar";
import { PageHeader } from "@/components/PageHeader";
import { timeAgo } from "@/lib/spawn";

export const Route = createFileRoute("/_app/membros")({
  head: () => ({ meta: [{ title: "Membros — Utopia" }] }),
  component: MembrosPage,
});

/** foto em tamanho grande: as do Google vêm em 96px, pede a de 640px */
const bigPhoto = (u: string | null) => (u ? u.replace(/=s\d+(-c)?$/, "=s640-c") : u);

const ROLE_ORDER: AppRole[] = ["owner", "admin", "gm", "mod", "vip", "member"];

function MembrosPage() {
  const { kills, profiles, loaded } = useGuildData();
  const { topRole, roles } = useRoles();
  const janela = janelaOnline(useConsumo());
  const { user } = useAuth();
  // o owner pode clicar na foto de qualquer membro para ver em tamanho grande
  const isOwner = !!user && (roles[user.id] ?? []).includes("owner");
  const [photo, setPhoto] = useState<{ url: string | null; nome: string } | null>(null);
  const { rolesOf } = useCustomRoles();
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<"cargo" | "online" | "kills" | "nome">("cargo");

  const killCount = useMemo(() => {
    const m = new Map<string, number>();
    for (const k of kills) m.set(k.user_id, (m.get(k.user_id) ?? 0) + 1);
    return m;
  }, [kills]);

  const list = useMemo(() => {
    const term = q.trim().toLowerCase();
    const arr = Object.values(profiles).filter(
      (p) => !term || p.nome.toLowerCase().includes(term) || (p.classe ?? "").toLowerCase().includes(term),
    );
    const roleIdx = (id: string) => ROLE_ORDER.indexOf(topRole(id) ?? "member");
    arr.sort((a, b) => {
      if (sort === "nome") return a.nome.localeCompare(b.nome);
      if (sort === "kills") return (killCount.get(b.id) ?? 0) - (killCount.get(a.id) ?? 0);
      if (sort === "online") return (b.last_seen_at ?? "").localeCompare(a.last_seen_at ?? "");
      return roleIdx(a.id) - roleIdx(b.id) || a.nome.localeCompare(b.nome);
    });
    return arr;
  }, [profiles, q, sort, topRole, killCount]);

  const onlineNow = Object.values(profiles).filter(
    (p) => p.last_seen_at && Date.now() - new Date(p.last_seen_at).getTime() < janela,
  ).length;

  return (
    <main className="page-shell">
      <PageHeader
        eyebrow={`${Object.keys(profiles).length} membros • ${onlineNow} online agora`}
        title="Membros da guilda"
        icon={<Users className="h-6 w-6 text-primary" />}
      />

      <div className="command-panel mb-5 flex flex-col gap-3 p-3 sm:flex-row sm:items-center">
        <label className="flex flex-1 items-center gap-2 rounded-lg border border-border/60 bg-background/50 px-3 py-2.5">
          <Search className="h-4 w-4 text-muted-foreground" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Buscar por nome ou classe…"
            className="w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground/70"
          />
        </label>
        <div className="seg">
          {(
            [
              ["cargo", "Cargo"],
              ["online", "Online"],
              ["kills", "Kills"],
              ["nome", "A–Z"],
            ] as const
          ).map(([id, label]) => (
            <button key={id} onClick={() => setSort(id)} className={sort === id ? "seg-item seg-item-active" : "seg-item"}>
              {label}
            </button>
          ))}
        </div>
      </div>

      {!loaded ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="command-panel h-44 animate-pulse" />
          ))}
        </div>
      ) : (
        <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {list.map((p) => {
            const online = p.last_seen_at && Date.now() - new Date(p.last_seen_at).getTime() < janela;
            return (
              <article
                key={p.id}
                className={`command-panel member-card flex flex-col items-center p-5 text-center ${isOwner ? "cursor-pointer transition hover:border-primary/50" : ""}`}
                onClick={isOwner ? () => setPhoto({ url: p.avatar_url, nome: p.nome }) : undefined}
                title={isOwner ? "Ver foto do perfil" : undefined}
              >
                <div className="relative">
                  {isOwner ? (
                    <button type="button" onClick={(e) => { e.stopPropagation(); setPhoto({ url: p.avatar_url, nome: p.nome }); }} className="block rounded-full transition hover:scale-105 hover:ring-2 hover:ring-primary/60" title="Ver foto do perfil">
                      <Avatar
                        url={p.avatar_url}
                        nome={p.nome}
                        className="h-16 w-16 rounded-full border-2 border-border ring-4 ring-primary/5"
                        textClass="text-base"
                      />
                    </button>
                  ) : (
                    <Avatar
                      url={p.avatar_url}
                      nome={p.nome}
                      className="h-16 w-16 rounded-full border-2 border-border ring-4 ring-primary/5"
                      textClass="text-base"
                    />
                  )}
                  <span
                    className={`absolute bottom-0.5 right-0.5 h-3.5 w-3.5 rounded-full border-2 border-card ${online ? "bg-success" : "bg-muted-foreground/40"}`}
                    title={online ? "Online" : "Offline"}
                  />
                </div>
                <p className="mt-3 w-full truncate font-semibold text-foreground">{p.nome}</p>
                <p className="text-xs text-muted-foreground">{p.classe || "Classe não informada"}</p>
                <div className="mt-2 flex min-h-5 flex-wrap justify-center gap-1">
                  <RoleBadge role={topRole(p.id)} />
                  {rolesOf(p.id).map((r) => (
                    <CustomRoleBadge key={r.id} role={r} />
                  ))}
                </div>
                <div className="mt-4 grid w-full grid-cols-2 gap-2 border-t border-border/50 pt-3 text-xs">
                  <span className="flex items-center justify-center gap-1.5 text-muted-foreground">
                    <Swords className="h-3.5 w-3.5 text-primary" />
                    <b className="text-foreground">{killCount.get(p.id) ?? 0}</b> kills
                  </span>
                  <span className={`flex items-center justify-center gap-1.5 ${online ? "text-success" : "text-muted-foreground"}`}>
                    <CalendarDays className="h-3.5 w-3.5" />
                    {timeAgo(p.last_seen_at)}
                  </span>
                </div>
              </article>
            );
          })}
          {list.length === 0 && (
            <div className="command-panel col-span-full p-10 text-center text-muted-foreground">Nenhum membro encontrado.</div>
          )}
        </section>
      )}
      {photo && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/75 p-4 backdrop-blur-sm" onClick={() => setPhoto(null)} role="dialog" aria-label={`Foto de ${photo.nome}`}>
          <div className="command-panel relative flex flex-col items-center gap-3 p-5" onClick={(e) => e.stopPropagation()}>
            <button type="button" onClick={() => setPhoto(null)} className="absolute right-2 top-2 rounded-full p-1.5 text-muted-foreground hover:bg-white/10 hover:text-foreground" aria-label="Fechar">
              <X className="h-4 w-4" />
            </button>
            <Avatar url={bigPhoto(photo.url)} nome={photo.nome} className="h-[min(70vh,28rem)] w-[min(80vw,28rem)] rounded-2xl! border-2 border-border" textClass="text-7xl" />
            <p className="font-semibold text-foreground">{photo.nome}</p>
            {!photo.url && <p className="text-xs text-muted-foreground">Este membro ainda não colocou foto.</p>}
          </div>
        </div>
      )}
    </main>
  );
}
