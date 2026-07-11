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
  // Normaliza links do Imgur: página (imgur.com/abc) → imagem direta (i.imgur.com/abc.jpg)
  const src = raw.replace(
    /^https?:\/\/(?:www\.)?imgur\.com\/([a-zA-Z0-9]+)(?:\.[a-z]+)?(?:\?.*)?$/,
    "https://i.imgur.com/$1.jpg",
  );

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
