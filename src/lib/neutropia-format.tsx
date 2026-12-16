import type { ReactNode } from "react";

/*
 * Formatação das mensagens da Neutropia (sem HTML cru, só nós React):
 * **negrito**, *itálico*, __sublinhado__, ~~riscado~~, `código`, ```bloco```,
 * links clicáveis, imagens/GIFs por link e @menções.
 */

const URL_RE = /(https?:\/\/[^\s<]+[^\s<.,;:!?)\]'"])/g;
const IMG_RE = /\.(png|jpe?g|gif|webp|avif)(\?.*)?$/i;

export function mentionsMe(content: string, myName?: string | null) {
  if (!myName) return false;
  const low = content.toLowerCase();
  return low.includes(`@${myName.toLowerCase()}`) || low.includes("@everyone") || low.includes("@todos");
}

function inline(text: string, names: string[], myName: string | null | undefined, keyBase: string): ReactNode[] {
  const out: ReactNode[] = [];
  // tokens: código, negrito, sublinhado, riscado, itálico, menção
  const sorted = [...names].sort((a, b) => b.length - a.length).map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  const mention = sorted.length ? `@(?:${sorted.join("|")}|everyone|todos)` : "@(?:everyone|todos)";
  const re = new RegExp("(`[^`]+`|\\*\\*[^*]+\\*\\*|__[^_]+__|~~[^~]+~~|\\*[^*\\s][^*]*\\*|" + mention + ")", "gi");
  let last = 0;
  let m: RegExpExecArray | null;
  let i = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const t = m[0];
    const k = `${keyBase}-${i++}`;
    if (t.startsWith("`")) out.push(<code key={k} className="rounded bg-black/40 px-1 py-0.5 font-mono text-[12.5px] text-amber-200">{t.slice(1, -1)}</code>);
    else if (t.startsWith("**")) out.push(<strong key={k}>{t.slice(2, -2)}</strong>);
    else if (t.startsWith("__")) out.push(<u key={k}>{t.slice(2, -2)}</u>);
    else if (t.startsWith("~~")) out.push(<s key={k} className="opacity-70">{t.slice(2, -2)}</s>);
    else if (t.startsWith("*")) out.push(<em key={k}>{t.slice(1, -1)}</em>);
    else {
      const me = !!myName && (t.toLowerCase() === `@${myName.toLowerCase()}` || /^@(everyone|todos)$/i.test(t));
      out.push(
        <span key={k} className={`rounded px-1 font-semibold ${me ? "bg-amber-400/25 text-amber-200" : "bg-primary/20 text-primary"}`}>{t}</span>,
      );
    }
    last = m.index + t.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

export function renderMessage(content: string, names: string[], myName?: string | null): ReactNode {
  const blocks: ReactNode[] = [];
  const images: string[] = [];
  // blocos de código ```...```
  const parts = content.split(/```/);
  parts.forEach((part, bi) => {
    if (bi % 2 === 1) {
      blocks.push(
        <pre key={`b${bi}`} className="my-1 overflow-x-auto rounded-lg border border-white/10 bg-black/40 p-2.5 font-mono text-[12.5px] leading-relaxed text-emerald-200">
          {part.replace(/^\n/, "")}
        </pre>,
      );
      return;
    }
    const segs = part.split(URL_RE);
    segs.forEach((seg, si) => {
      if (si % 2 === 1) {
        if (IMG_RE.test(seg) && !images.includes(seg)) images.push(seg);
        blocks.push(
          <a key={`l${bi}-${si}`} href={seg} target="_blank" rel="noopener noreferrer nofollow" className="break-all text-sky-300 underline-offset-2 hover:underline">
            {seg}
          </a>,
        );
      } else if (seg) {
        blocks.push(...inline(seg, names, myName, `t${bi}-${si}`));
      }
    });
  });
  return (
    <>
      <span className="whitespace-pre-wrap break-words">{blocks}</span>
      {images.slice(0, 4).map((src) => (
        <a key={src} href={src} target="_blank" rel="noopener noreferrer nofollow" className="mt-1.5 block w-fit">
          <img src={src} alt="" loading="lazy" referrerPolicy="no-referrer" className="max-h-72 max-w-full rounded-xl border border-white/10 object-contain sm:max-w-md" />
        </a>
      ))}
    </>
  );
}

export const EMOJIS = [
  "😀", "😂", "🤣", "😊", "😍", "😎", "🤔", "😅", "😭", "😡", "🥳", "😴",
  "👍", "👎", "👏", "🙏", "💪", "🤝", "👀", "🔥", "💯", "❤️", "💜", "⭐",
  "⚔️", "🛡️", "🏹", "🗡️", "💀", "👑", "💎", "🪙", "🎉", "✅", "❌", "⚠️",
];
