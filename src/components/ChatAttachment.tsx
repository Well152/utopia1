import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Download, FileText, ImageIcon, Loader2 } from "lucide-react";

const cache = new Map<string, string>();
const perdidos = new Set<string>();

export function useSignedUrl(path: string | null | undefined) {
  const [url, setUrl] = useState<string | null>(() => (path ? cache.get(path) ?? null : null));
  const [falhou, setFalhou] = useState(() => !!path && perdidos.has(path));

  useEffect(() => {
    if (!path || perdidos.has(path)) return;
    const cached = cache.get(path);
    if (cached) {
      setUrl(cached);
      return;
    }
    let active = true;
    supabase.storage
      .from("chat-uploads")
      .createSignedUrl(path, 60 * 60 * 12)
      .then(({ data, error }) => {
        if (!data?.signedUrl) {
          // arquivo que não existe mais no armazenamento
          if (error) perdidos.add(path);
          if (active) setFalhou(true);
          return;
        }
        if (!active) return;
        cache.set(path, data.signedUrl);
        setUrl(data.signedUrl);
      });
    return () => {
      active = false;
    };
  }, [path]);

  return { url, falhou };
}

function prettySize(bytes: number | null) {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export function ChatAttachment({
  path,
  name,
  type,
  size,
}: {
  path: string;
  name: string | null;
  type: string | null;
  size: number | null;
}) {
  const { url, falhou } = useSignedUrl(path);
  const isImage = (type ?? "").startsWith("image/");

  if (falhou)
    return (
      <span className="flex items-center gap-2 py-0.5 text-[13px] opacity-70">
        <FileText className="h-4 w-4 shrink-0" /> Anexo não está mais disponível
      </span>
    );

  if (!url) {
    return (
      <div className="mt-1 flex items-center gap-2 rounded-lg border border-border/60 bg-background/60 px-3 py-2 text-[11px] text-muted-foreground">
        <Loader2 className="h-3.5 w-3.5 animate-spin" /> carregando anexo...
      </div>
    );
  }

  if (isImage) {
    return (
      <a href={url} target="_blank" rel="noreferrer" className="mt-1 block">
        <img
          src={url}
          alt={name ?? "anexo"}
          loading="lazy"
          className="max-h-56 w-auto max-w-full rounded-xl border border-border/60 object-cover transition hover:brightness-110"
        />
      </a>
    );
  }

  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      download={name ?? undefined}
      className="mt-1 flex max-w-[260px] items-center gap-2 rounded-xl border border-border/60 bg-background/70 px-3 py-2 transition hover:border-primary/60"
    >
      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-primary/15 text-primary">
        {(type ?? "").startsWith("video/") ? (
          <ImageIcon className="h-4 w-4" />
        ) : (
          <FileText className="h-4 w-4" />
        )}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-xs font-semibold">{name ?? "arquivo"}</span>
        <span className="block text-[10px] text-muted-foreground">{prettySize(size)}</span>
      </span>
      <Download className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
    </a>
  );
}
