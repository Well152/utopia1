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
  const [resolvedSrc, setResolvedSrc] = useState<string | null>(null);
  const initials = (nome ?? "?").slice(0, 2).toUpperCase();
  const raw0 = (url ?? "").trim();
  // fotos antigas do Lovable ("storage:avatars/...") não existem mais: mostra as iniciais direto
  const raw = raw0.startsWith("storage:") ? "" : raw0;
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
    // O proxy vem primeiro para evitar bloqueios de hotlink do Imgur e Discord.
    return [`/api/public/img?url=${encodeURIComponent(direct)}`, direct];
  }, [raw]);

  useEffect(() => {
    let active = true;
    setResolvedSrc(null);
    if (candidates.length === 0) return () => { active = false; };

    let attempt = 0;
    const tryNext = () => {
      const candidate = candidates[attempt];
      if (!candidate) return;
      const image = new Image();
      image.onload = () => {
        if (active) setResolvedSrc(candidate);
      };
      image.onerror = () => {
        attempt += 1;
        if (active) tryNext();
      };
      image.referrerPolicy = "no-referrer";
      image.src = candidate;
    };
    tryNext();
    return () => {
      active = false;
    };
  }, [candidates]);

  if (!resolvedSrc) {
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
      src={resolvedSrc}
      alt={nome ?? ""}
      onError={() => setResolvedSrc(null)}
      referrerPolicy="no-referrer"
      className={`rounded-full object-cover shrink-0 ${className}`}
    />
  );
}
