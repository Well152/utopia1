import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Copy, ExternalLink, Gift, HeartHandshake, KeyRound, Search, Sparkles } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { useRoles } from "@/hooks/use-roles";
import { HeroSprite } from "@/game/heroes";
import { skinById } from "@/game/adventure";

export const Route = createFileRoute("/_app/apoiar")({
  head: () => ({ meta: [{ title: "Apoiar o site — Utopia" }] }),
  component: ApoiarPage,
});

const brl = (c: number) => (c / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

function RubiShow({ skin }: { skin?: string }) {
  const k = skinById(skin);
  const look = k ? { o1: k.o1, o2: k.o2, head: k.head, hc1: k.hc1, hc2: k.hc2, back: k.back, bc1: k.bc1, bc2: k.bc2, aura: k.aura } : {};
  return <HeroSprite id="rubi" pose="idle" look={look} weapon="#ff4fd8" wr={7} />;
}

function ApoiarPage() {
  const { user } = useAuth();
  const { topRole } = useRoles();
  const owner = topRole(user?.id) === "owner";
  const [code, setCode] = useState<string | null>(null);
  const [info, setInfo] = useState<{ min_cents: number; livepix_user: string } | null>(null);
  const [mine, setMine] = useState<{ source: string; created_at: string }[]>([]);

  useEffect(() => {
    void supabase.rpc("support_public_info" as never).then(({ data }) => setInfo(data as never));
    if (!user) return;
    void supabase.rpc("support_my_code" as never).then(({ data }) => setCode((data as unknown as string) ?? null));
    void supabase.from("hero_grants" as never).select("source,created_at").eq("user_id", user.id).then(({ data }) => setMine((data ?? []) as never));
  }, [user]);

  const link = info?.livepix_user ? `https://livepix.gg/${info.livepix_user.toLowerCase()}` : null;
  const has = mine.length > 0;

  return (
    <main className="page-shell">
      <PageHeader eyebrow="Ajude a guilda a manter o site no ar" title="Apoiar o site" icon={<HeartHandshake className="h-7 w-7 text-primary" />} />

      <section className="sup-hero">
        <div className="sup-fig"><RubiShow skin="sk-rubi-apoiadora" /></div>
        <div className="min-w-0">
          <span className="sup-tag">Heroína especial</span>
          <h2 className="sup-title">Samy, a Espadachim Cyber</h2>
          <p className="sup-sub">Lança <b>cortes de energia</b> com a <b>katana rosa</b>. Habilidade <b>Tempestade de Cortes</b>: 6 cortes seguidos (10 com a árvore), e o último sempre é crítico. Joga na Aventura, na Exploração e na Arena.</p>
          <ul className="sup-pack">
            <li>💖 <b>Samy</b> liberada para sempre</li>
            <li>✨ Skin exclusiva <b>Samy Apoiadora</b> (com aura)</li>
            <li>🎟️ <b>20</b> tickets de invocação de pet</li>
            <li>🛡️ <b>10</b> Pedras de Proteção (aprimorar sem quebrar)</li>
            <li>🎒 <b>+25</b> espaços na mochila</li>
          </ul>
          {has && <p className="sup-have">✅ Você já tem a Samy. Obrigado pelo apoio! 💖</p>}
        </div>
      </section>

      <section className="sup-grid">
        <div className="sup-card">
          <h3><Sparkles className="h-4 w-4" /> Como apoiar</h3>
          <ol className="sup-steps">
            <li>
              Copie o seu código:
              <div className="sup-code">
                <b>{user ? code ?? "…" : "entre na sua conta"}</b>
                {code && <button onClick={() => { void navigator.clipboard.writeText(code); toast.success("Código copiado!"); }}><Copy className="h-3.5 w-3.5" /> Copiar</button>}
              </div>
            </li>
            <li>
              Abra o LivePix da guilda e doe <b>{info ? brl(info.min_cents) : "…"} ou mais</b>.
              {link ? (
                <a className="sup-btn" href={link} target="_blank" rel="noreferrer"><ExternalLink className="h-4 w-4" /> Abrir LivePix</a>
              ) : (
                <span className="sup-warn">O dono ainda não configurou o LivePix.</span>
              )}
            </li>
            <li><b>Cole o código na mensagem</b> da doação. É assim que o site sabe que foi você.</li>
            <li>Pronto! Em até 1 minuto a Samy aparece no seu jogo (Heróis). Se o jogo estiver aberto, aparece um aviso.</li>
          </ol>
        </div>
        <div className="sup-card">
          <h3><Gift className="h-4 w-4" /> Outras formas de ter a Samy</h3>
          <p><b>Sala Secreta:</b> de vez em quando o GM abre uma Sala Secreta na <Link to="/exploracao" className="text-primary underline">Exploração</Link>. Um portal aparece no acampamento; lá dentro tem um chefe. Quem ajudar a derrotar ganha um sorteio com <b>5% de chance</b> da <b>Caixa da Samy</b>.</p>
          <p className="mt-2"><b>Presente:</b> o dono da guilda pode enviar a Samy de presente para qualquer membro.</p>
        </div>
      </section>

      {owner && <OwnerPanel onSaved={setInfo} />}
    </main>
  );
}

function OwnerPanel({ onSaved }: { onSaved: (i: { min_cents: number; livepix_user: string }) => void }) {
  const [, setCfg] = useState<{ hook_key: string; min_cents: number; livepix_user: string } | null>(null);
  const [min, setMin] = useState("10");
  const [lp, setLp] = useState("");
  const [cid, setCid] = useState("");
  const [csec, setCsec] = useState("");
  const [check, setCheck] = useState<{ usuario_livepix: boolean; credenciais: boolean; livepix_aceitou: boolean } | null>(null);
  const runCheck = () => { void supabase.rpc("support_check" as never).then(({ data }) => setCheck(data as never)); };
  const [profiles, setProfiles] = useState<{ id: string; nome: string | null }[]>([]);
  const [q, setQ] = useState("");
  const [grants, setGrants] = useState<{ user_id: string; source: string; amount: number | null; created_at: string; note: string | null }[]>([]);

  const load = () => {
    void supabase.rpc("support_admin" as never).then(({ data }) => {
      const c = data as unknown as { hook_key: string; min_cents: number; livepix_user: string } | null;
      if (c) { setCfg(c); setMin(String(c.min_cents / 100)); setLp(c.livepix_user); }
    });
    void supabase.from("hero_grants" as never).select("user_id,source,amount,created_at,note").order("created_at", { ascending: false }).limit(50).then(({ data }) => setGrants((data ?? []) as never));
  };
  useEffect(() => {
    load();
    runCheck();
    void supabase.from("profiles").select("id,nome").then(({ data }) => setProfiles((data ?? []) as never));
  }, []);
  const nameOf = (id: string) => profiles.find((p) => p.id === id)?.nome ?? id.slice(0, 8);
  const list = useMemo(() => profiles.filter((p) => (p.nome ?? "").toLowerCase().includes(q.toLowerCase())).slice(0, 12), [profiles, q]);
  const hookUrl = typeof window !== "undefined" ? `${window.location.origin}/api/public/livepix` : "/api/public/livepix";

  return (
    <section className="sup-card sup-owner">
      <h3><KeyRound className="h-4 w-4" /> Painel do dono</h3>

      <div className="sup-row">
        <label>Usuário do LivePix<input value={lp} onChange={(e) => setLp(e.target.value)} placeholder="ex.: utopiamir4" /></label>
        <label>Valor mínimo (R$)<input type="number" min={1} value={min} onChange={(e) => setMin(e.target.value)} /></label>
        <button className="sup-btn" onClick={async () => {
          const cents = Math.round(Number(min.replace(",", ".")) * 100);
          const { error } = await supabase.rpc("support_set_config" as never, { p_min_cents: cents, p_livepix_user: lp.replace(/^https?:\/\/livepix\.gg\//, "").replace(/\/$/, "") } as never);
          if (error) return toast.error("Não salvou: " + error.message);
          toast.success("Salvo!");
          onSaved({ min_cents: Math.max(100, cents), livepix_user: lp });
          load();
          runCheck();
        }}>Salvar</button>
      </div>

      <div className="sup-setup">
        <b>Recebimento automático pelo LivePix</b>
        <ol className="sup-steps">
          <li>No LivePix, em <a className="text-primary underline" href="https://dashboard.livepix.gg/settings/api" target="_blank" rel="noreferrer">Configurações → API</a>, no seu aplicativo, coloque em <b>URL de notificações</b>:
            <span className="sup-key"><code>{hookUrl}</code><button onClick={() => { void navigator.clipboard.writeText(hookUrl); toast.success("Endereço copiado"); }}><Copy className="h-3 w-3" /></button></span>
          </li>
          <li>Cole aqui o <b>ID do cliente</b> e o <b>Segredo do cliente</b> do aplicativo (o segredo fica guardado só no banco e ninguém consegue ver depois):
            <div className="sup-row mt-1">
              <label>ID do cliente<input value={cid} onChange={(e) => setCid(e.target.value)} placeholder="xxxxxxxx-xxxx-…" autoComplete="off" /></label>
              <label>Segredo do cliente<input type="password" value={csec} onChange={(e) => setCsec(e.target.value)} placeholder={check?.credenciais ? "•••••• (já salvo)" : "cole aqui"} autoComplete="new-password" /></label>
              <button className="sup-btn" onClick={async () => {
                const { error } = await supabase.rpc("support_set_creds" as never, { p_client_id: cid, p_client_secret: csec } as never);
                if (error) return toast.error("Não salvou: " + error.message);
                setCsec("");
                toast.success("Credenciais salvas! Conferindo com o LivePix…");
                runCheck();
              }}>Salvar credenciais</button>
            </div>
          </li>
        </ol>
        <div className="sup-status">
          <span className={check?.usuario_livepix ? "ok" : ""}>{check?.usuario_livepix ? "✅" : "⬜"} Usuário do LivePix</span>
          <span className={check?.credenciais ? "ok" : ""}>{check?.credenciais ? "✅" : "⬜"} Credenciais salvas</span>
          <span className={check?.livepix_aceitou ? "ok" : ""}>{check?.livepix_aceitou ? "✅" : check?.credenciais ? "❌" : "⬜"} LivePix aceitou as credenciais</span>
          <button className="sup-link" onClick={runCheck}>conferir de novo</button>
        </div>
        {check?.credenciais && !check.livepix_aceitou && <p className="sup-warn">O LivePix recusou: confira se o ID e o segredo são do mesmo aplicativo e se ele tem a permissão <b>messages:read</b>.</p>}
      </div>

      <div className="mt-4">
        <h4 className="sup-h4"><Gift className="h-4 w-4" /> Enviar a Samy de presente</h4>
        <div className="sup-search"><Search className="h-4 w-4" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Procurar membro" /></div>
        <div className="sup-members">
          {list.map((p) => (
            <button key={p.id} onClick={async () => {
              const { error } = await supabase.rpc("hero_gift" as never, { p_user: p.id, p_hero: "rubi" } as never);
              if (error) return toast.error("Sem permissão");
              toast.success(`Samy enviada para ${p.nome ?? "membro"}! 🎁`);
              load();
            }}>🎁 {p.nome ?? p.id.slice(0, 8)}</button>
          ))}
        </div>
      </div>

      <div className="mt-4">
        <h4 className="sup-h4">Últimas liberações</h4>
        <div className="sup-log">
          {grants.length === 0 && <span className="text-muted-foreground">Nenhuma ainda.</span>}
          {grants.map((g, i) => (
            <span key={i}>
              <b>{nameOf(g.user_id)}</b> · {g.source === "apoio" ? `apoio ${g.amount ? brl(g.amount) : ""}` : g.source === "sala_secreta" ? "Sala Secreta (5%)" : "presente"} · {new Date(g.created_at).toLocaleString("pt-BR")}
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}
