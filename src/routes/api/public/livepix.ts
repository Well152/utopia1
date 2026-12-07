import { createFileRoute } from "@tanstack/react-router";

/**
 * Apoio pelo LivePix (webhook).
 *
 * O LivePix avisa "nova mensagem" só com o id. Repassamos o id para o banco (função support_process),
 * que busca a mensagem na API do LivePix com as credenciais guardadas lá (o dono cola na página Apoiar),
 * acha o código UTP-XXXXX e libera o pacote. Como a conferência é feita no LivePix, ninguém inventa doação.
 * Não precisa de nenhum segredo no Cloudflare.
 *
 * GET ?status=1 → diagnóstico (sem mostrar segredos).
 */
const env = (k: string) => (typeof process !== "undefined" ? process.env?.[k] : undefined) ?? "";
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

async function rpc(fn: string, args: Record<string, unknown>) {
  const url = env("SUPABASE_URL") || "https://eootewdssuurtrebbmmz.supabase.co";
  const key = env("SUPABASE_PUBLISHABLE_KEY");
  const res = await fetch(`${url}/rest/v1/rpc/${fn}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", apikey: key, Authorization: `Bearer ${key}` },
    body: JSON.stringify(args),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`${fn} ${res.status} ${text.slice(0, 200)}`);
  try { return JSON.parse(text) as unknown; } catch { return text; }
}

export const Route = createFileRoute("/api/public/livepix")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const u = new URL(request.url);
        if (u.searchParams.get("status") !== "1") return json({ ok: true, info: "webhook de apoio da Utopia" });
        try {
          const c = (await rpc("support_check", {})) as { usuario_livepix: boolean; credenciais: boolean; livepix_aceitou: boolean; valor_minimo: number };
          return json({ ok: c.usuario_livepix && c.credenciais && c.livepix_aceitou, ...c, webhook: `${u.origin}/api/public/livepix` });
        } catch (e) {
          return json({ ok: false, error: String(e) }, 502);
        }
      },
      POST: async ({ request }) => {
        let body: { event?: string; resource?: { id?: string; type?: string } } = {};
        try { body = await request.json(); } catch { return json({ ok: true }); }
        const id = body.resource?.id;
        if (!id || (body.resource?.type && body.resource.type !== "message")) return json({ ok: true, ignorado: true });
        try {
          const out = String(await rpc("support_process", { p_message_id: id }));
          console.log("[livepix]", id, out);
          // erro de token/rede: responde 500 para o LivePix tentar de novo (a liberação não duplica)
          if (out.startsWith("erro")) return json({ ok: false, resultado: out }, 500);
          return json({ ok: true, resultado: out });
        } catch (e) {
          console.error("[livepix] erro", e);
          return json({ ok: false }, 500);
        }
      },
    },
  },
});
