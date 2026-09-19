import { useEffect, useMemo, useState } from "react";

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
  const [attempt, setAttempt] = useState(0);
  const initials = (nome ?? "?").slice(0, 2).toUpperCase();
  const raw = (url ?? "").trim();
  // Normaliza links do Imgur: qualquer variante (imgur.com/abc, imgur.com/gallery/abc,
  // i.imgur.com/abc sem extensão) → imagem direta i.imgur.com/{id}.jpg
  const candidates = useMemo(() => {
    if (!raw) return [];
    let direct = raw;
    const imgurMatch = raw.match(
      /^https?:\/\/(?:www\.|i\.|m\.)?imgur\.com\/(?:a\/|gallery\/|album\/)?([a-zA-Z0-9]{5,})(?:\.[a-zA-Z0-9]+)?(?:\?.*)?$/,
    );
    if (imgurMatch) direct = `https://i.imgur.com/${imgurMatch[1]}.jpg`;
    if (!/^https?:\/\//i.test(direct)) return [direct];
    return [direct, `/api/public/img?url=${encodeURIComponent(direct)}`];
  }, [raw]);

  useEffect(() => setAttempt(0), [raw]);

  const src = candidates[attempt];


  if (!src) {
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
      onError={() => setAttempt((current) => current + 1)}
      referrerPolicy="no-referrer"
      className={`rounded-full object-cover shrink-0 ${className}`}
    />
  );
}
