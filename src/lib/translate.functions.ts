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
    // Opção 1 (melhor qualidade): qualquer API compatível com OpenAI, configurada por variáveis de ambiente.
    //   AI_API_KEY, AI_API_URL (padrão: Groq, que tem plano gratuito), AI_MODEL
    const key = process.env["AI_API_KEY"];
    if (key) {
      const url = process.env["AI_API_URL"] || "https://api.groq.com/openai/v1/chat/completions";
      const model = process.env["AI_MODEL"] || "llama-3.1-8b-instant";
      const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
        body: JSON.stringify({
          model,
          messages: [
            {
              role: "system",
              content: `You are a translation engine for a gaming chat. Translate the user's message into ${LANG_NAMES[data.target]}. Reply with the translation only, no quotes, no explanation. Keep player nicknames and game terms intact.`,
            },
            { role: "user", content: data.text },
          ],
        }),
      });
      if (response.ok) {
        const json = (await response.json()) as { choices?: { message?: { content?: string } }[] };
        const translated = json.choices?.[0]?.message?.content?.trim();
        if (translated) return { translated };
      } else if (response.status === 429) {
        throw new Error("Muitas traduções seguidas. Tente em alguns segundos.");
      }
    }

    // Opção 2 (sem chave, gratuita): MyMemory.
    const target = data.target === "zh" ? "zh-CN" : data.target === "pt" ? "pt-BR" : data.target;
    const mm = await fetch(
      `https://api.mymemory.translated.net/get?q=${encodeURIComponent(data.text.slice(0, 450))}&langpair=autodetect|${target}`,
    );
    if (!mm.ok) throw new Error(`Falha na tradução (${mm.status})`);
    const mmJson = (await mm.json()) as { responseData?: { translatedText?: string } };
    const translated = mmJson.responseData?.translatedText?.trim();
    if (!translated) throw new Error("Tradução vazia");
    return { translated };
  });
