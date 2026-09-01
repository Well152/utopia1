import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const LANG_NAMES: Record<string, string> = {
  pt: "Portuguese (Brazil)",
  en: "English",
  es: "Spanish",
  ko: "Korean",
  zh: "Simplified Chinese",
};

export const translateMessage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { text: string; target: string }) => {
    const text = String(input?.text ?? "").slice(0, 1000);
    const target = String(input?.target ?? "pt");
    if (!text.trim()) throw new Error("Texto vazio");
    return { text, target: LANG_NAMES[target] ? target : "pt" };
  })
  .handler(async ({ data }) => {
    const key = process.env["LOVABLE_API_KEY"];
    if (!key) throw new Error("Tradução indisponível: chave de IA não configurada");

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
      body: JSON.stringify({
        model: "google/gemini-3.7-flash",
        messages: [
          {
            role: "system",
            content: `You are a translation engine for a gaming chat. Translate the user's message into ${LANG_NAMES[data.target]}. Reply with the translation only, no quotes, no explanation. Keep player nicknames and game terms intact.`,
          },
          { role: "user", content: data.text },
        ],
      }),
    });

    if (!response.ok) {
      if (response.status === 429) throw new Error("Muitas traduções seguidas. Tente em alguns segundos.");
      if (response.status === 402) throw new Error("Créditos de IA esgotados para tradução.");
      if (response.status === 403) throw new Error("Tradução bloqueada pelas configurações da IA.");
      throw new Error(`Falha na tradução (${response.status})`);
    }

    const json = (await response.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    const translated = json.choices?.[0]?.message?.content?.trim();
    if (!translated) throw new Error("Tradução vazia");
    return { translated };
  });
