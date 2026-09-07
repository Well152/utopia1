import { useState } from "react";

export function Avatar({
  url,
  nome,
  className = "h-8 w-8",
  textClass = "text-xs",
}: {
  url?: string | null;
  nome?: string | null;
  className?: string;
  textClass?: string;
}) {
  const [broken, setBroken] = useState(false);
  const initials = (nome ?? "?").slice(0, 2).toUpperCase();
  const raw = (url ?? "").trim();
  // Normaliza links do Imgur: qualquer variante (imgur.com/abc, imgur.com/gallery/abc,
  // i.imgur.com/abc sem extensão) → imagem direta i.imgur.com/{id}.jpg
  let src = raw;
  const imgurMatch = raw.match(
    /^https?:\/\/(?:www\.|i\.|m\.)?imgur\.com\/(?:a\/|gallery\/|album\/)?([a-zA-Z0-9]{5,})(?:\.[a-zA-Z0-9]+)?(?:\?.*)?$/,
  );
  if (imgurMatch) src = `https://i.imgur.com/${imgurMatch[1]}.jpg`;
  // Links externos passam pelo nosso proxy: alguns sites bloqueiam a exibição
  // direta e a foto acabava não aparecendo.
  if (/^https?:\/\//i.test(src)) src = `/api/public/img?url=${encodeURIComponent(src)}`;


  if (!src || broken) {
    return (
      <span
        className={`grid place-items-center rounded-full bg-primary text-primary-foreground font-bold shrink-0 ${className} ${textClass}`}
      >
        {initials}
      </span>
    );
  }
  return (
    <img
      src={src}
      alt={nome ?? ""}
      onError={() => setBroken(true)}
      referrerPolicy="no-referrer"
      className={`rounded-full object-cover shrink-0 ${className}`}
    />
  );
}
