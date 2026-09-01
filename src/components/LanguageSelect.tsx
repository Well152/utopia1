import { Globe } from "lucide-react";
import { LANGS, useI18n, type Lang } from "@/lib/i18n";

export function LanguageSelect({ className = "" }: { className?: string }) {
  const { lang, setLang, t } = useI18n();
  const current = LANGS.find((l) => l.code === lang) ?? LANGS[0];

  return (
    <label
      className={`relative inline-flex items-center gap-1.5 rounded-md border border-border bg-secondary/60 px-2.5 py-1.5 text-xs font-semibold hover:border-primary/60 transition ${className}`}
      title={t("nav.language")}
    >
      <Globe className="h-3.5 w-3.5 text-primary" />
      <span aria-hidden>{current.flag}</span>
      <span className="hidden md:inline">{current.label}</span>
      <select
        value={lang}
        onChange={(e) => setLang(e.target.value as Lang)}
        aria-label={t("nav.language")}
        className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
      >
        {LANGS.map((l) => (
          <option key={l.code} value={l.code}>
            {l.flag} {l.label}
          </option>
        ))}
      </select>
    </label>
  );
}
