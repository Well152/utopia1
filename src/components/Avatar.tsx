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
  const src = (url ?? "").trim();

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
