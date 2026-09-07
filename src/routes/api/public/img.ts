import { createFileRoute } from "@tanstack/react-router";

/**
 * Proxy de imagens: muitos hosts (Imgur, Discord, etc.) bloqueiam o carregamento
 * direto de outros sites. Buscamos a imagem no servidor e devolvemos para o site,
 * assim a foto de perfil não "cai" mais.
 */
export const Route = createFileRoute("/api/public/img")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url).searchParams.get("url") ?? "";
        let target: URL;
        try {
          target = new URL(url);
        } catch {
          return new Response("URL inválida", { status: 400 });
        }
        if (target.protocol !== "https:" && target.protocol !== "http:") {
          return new Response("Protocolo não suportado", { status: 400 });
        }
        const upstream = await fetch(target.toString(), {
          headers: {
            Accept: "image/avif,image/webp,image/apng,image/*,*/*;q=0.8",
            "User-Agent":
              "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36",
            Referer: `${target.protocol}//${target.host}/`,
          },
        }).catch(() => null);

        const type = upstream?.headers.get("content-type") ?? "";
        if (!upstream?.ok || !type.startsWith("image/")) {
          return new Response("Imagem indisponível", { status: 404 });
        }
        return new Response(upstream.body, {
          headers: {
            "Content-Type": type,
            "Cache-Control": "public, max-age=86400",
          },
        });
      },
    },
  },
});
