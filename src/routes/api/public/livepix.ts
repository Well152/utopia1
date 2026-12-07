import { createFileRoute } from "@tanstack/react-router";

/**
 * Apoio pelo LivePix.
 *
 * POST  → webhook do LivePix ("nova mensagem"). O aviso só traz o id; buscamos a mensagem
 *         na API do LivePix com as nossas credenciais (assim ninguém consegue inventar uma doação),
 *         procuramos o código UTP-XXXXX na mensagem e liberamos o pacote no banco.
 * GET ?setup=1&key=...  → registra este endereço como webhook na conta do LivePix (só com a chave do dono).
 *
 * Segredos no Cloudflare (Workers → utopia → Settings → Variables and Secrets):
 *   LIVEPIX_CLIENT_ID, LIVEPIX_CLIENT_SECRET  (criados em dashboard.livepix.gg/settings/api)
 *   SUPPORT_HOOK_KEY                           (aparece para o dono na página Apoiar)
 */
const env = (k: string) => (typeof process !== "undefined" ? process.env?.[k] : undefined) ?? "";
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

async function livepixToken(scope: string) {
  const res = await fetch("https://oauth.livepix.gg/oauth2/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "client_credentials", client_id: env("LIVEPIX_CLIENT_ID"), client_secret: env("LIVEPIX_CLIENT_SECRET"), scope }),
  });
  if (!res.ok) throw new Error(`token ${res.status}`);
  const j = (await res.json()) as { access_token?: string };
  if (!j.access_token) throw new Error("sem token");
  return j.access_token;
}

async function grant(p: { ref: string; code: string; amount: number; username: string; message: string }) {
  const url = env("SUPABASE_URL");
  const key = env("SUPABASE_PUBLISHABLE_KEY");
  const res = await fetch(`${url}/rest/v1/rpc/support_grant`, {
    method: "POST",
    headers: { "Content-Type": "application/json", apikey: key, Authorization: `Bearer ${key}` },
    body: JSON.stringify({ p_key: env("SUPPORT_HOOK_KEY"), p_ref: p.ref, p_code: p.code, p_amount: p.amount, p_username: p.username, p_message: p.message }),
  });
  return (await res.text()).replace(/"/g, "");
}

export const Route = createFileRoute("/api/public/livepix")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const u = new URL(request.url);
        if (u.searchParams.get("status") === "1") {
          // diagnóstico: diz o que está configurado, sem mostrar nenhum valor
          const has = { LIVEPIX_CLIENT_ID: !!env("LIVEPIX_CLIENT_ID"), LIVEPIX_CLIENT_SECRET: !!env("LIVEPIX_CLIENT_SECRET"), SUPPORT_HOOK_KEY: !!env("SUPPORT_HOOK_KEY") };
          let livepix = "sem credenciais";
          if (has.LIVEPIX_CLIENT_ID && has.LIVEPIX_CLIENT_SECRET) {
            try { await livepixToken("messages:read"); livepix = "ok"; } catch (e) { livepix = `recusou: ${String(e)}`; }
          }
          let banco = "sem chave";
          if (has.SUPPORT_HOOK_KEY) {
            const r = await grant({ ref: "teste-config", code: "UTP-00000", amount: 0, username: "", message: "" }).catch((e) => String(e));
            banco = r.includes("chave_invalida") ? "chave diferente da do site" : r.includes("codigo_nao_encontrado") ? "ok" : r;
          }
          return json({ ok: livepix === "ok" && banco === "ok", segredos: has, livepix, banco });
        }
        if (u.searchParams.get("setup") !== "1") return json({ ok: true, info: "webhook de apoio da Utopia" });
        if (!env("SUPPORT_HOOK_KEY") || u.searchParams.get("key") !== env("SUPPORT_HOOK_KEY")) return json({ ok: false, error: "chave inválida ou SUPPORT_HOOK_KEY não configurada" }, 403);
        if (!env("LIVEPIX_CLIENT_ID") || !env("LIVEPIX_CLIENT_SECRET")) return json({ ok: false, error: "configure LIVEPIX_CLIENT_ID e LIVEPIX_CLIENT_SECRET no Cloudflare" }, 400);
        try {
          const token = await livepixToken("webhooks");
          const hook = `${u.origin}/api/public/livepix`;
          const list = await fetch("https://api.livepix.gg/v2/webhooks", { headers: { Authorization: `Bearer ${token}` } }).then((r) => r.json()).catch(() => null) as { data?: { url: string }[] } | null;
          if (list?.data?.some((w) => w.url === hook)) return json({ ok: true, info: "webhook já estava registrado", url: hook });
          const r = await fetch("https://api.livepix.gg/v2/webhooks", {
            method: "POST",
            headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
            body: JSON.stringify({ url: hook }),
          });
          return json({ ok: r.ok, status: r.status, url: hook, resposta: await r.text() }, r.ok ? 200 : 502);
        } catch (e) {
          return json({ ok: false, error: String(e) }, 502);
        }
      },
      POST: async ({ request }) => {
        // se der erro (rede, token), responde 500: o LivePix tenta de novo a cada 10 min (a liberação não duplica)
        let body: { event?: string; resource?: { id?: string; type?: string } } = {};
        try { body = await request.json(); } catch { return json({ ok: true }); }
        const id = body.resource?.id;
        if (!id || (body.resource?.type && body.resource.type !== "message")) return json({ ok: true, ignorado: true });
        try {
          const token = await livepixToken("messages:read");
          const r = await fetch(`https://api.livepix.gg/v2/messages/${encodeURIComponent(id)}`, { headers: { Authorization: `Bearer ${token}` } });
          if (!r.ok) { console.error("[livepix] mensagem", r.status); return json({ ok: false }, 500); }
          const m = ((await r.json()) as { data?: { id: string; username?: string; message?: string; amount?: number; currency?: string } }).data;
          if (!m) return json({ ok: true });
          const code = (m.message ?? "").toUpperCase().match(/UTP[-\s]?([A-Z0-9]{5})/);
          if (!code) { console.log("[livepix] doação sem código", m.id); return json({ ok: true, sem_codigo: true }); }
          const out = await grant({ ref: `livepix:${m.id}`, code: `UTP-${code[1]}`, amount: Number(m.amount ?? 0), username: m.username ?? "", message: m.message ?? "" });
          console.log("[livepix]", m.id, out);
          if (out.includes("chave_invalida")) return json({ ok: false, resultado: out }, 500);
          return json({ ok: true, resultado: out });
        } catch (e) {
          console.error("[livepix] erro", e);
          return json({ ok: false }, 500);
        }
      },
    },
  },
});
