import type { CSSProperties, ReactNode, SVGProps } from "react";

/**
 * Ícones próprios em estilo "duotone" (camada preenchida suave + traço fino).
 * Todos em grade 24×24, traço 1.6, cantos arredondados — mesma linguagem visual.
 */
export type ProIconName =
  | "dashboard" | "trophy" | "gamepad" | "swords" | "users" | "chart" | "sparkles"
  | "search" | "gem" | "shield" | "bell" | "bellOff" | "logout" | "eraser"
  | "compass" | "skull" | "check" | "alert" | "activity" | "clock" | "pin" | "user" | "chat" | "crown" | "heart" | "coins";

const F = { fill: "currentColor", fillOpacity: 0.22, stroke: "none" } as const;

const P: Record<ProIconName, ReactNode> = {
  coins: (<>
    <circle cx="9" cy="9" r="5.5" {...F} />
    <circle cx="9" cy="9" r="5.5" />
    <path d="M9 6.5v5M7.5 8h2.2a1 1 0 0 1 0 2H8.3" />
    <path d="M16.8 9.7a5.5 5.5 0 1 1-7.1 7.1" />
  </>),
  dashboard: (<>
    <rect x="3.5" y="3.5" width="7" height="9" rx="2" {...F} />
    <rect x="13.5" y="11.5" width="7" height="9" rx="2" {...F} />
    <rect x="3.5" y="3.5" width="7" height="9" rx="2" />
    <rect x="13.5" y="3.5" width="7" height="5" rx="2" />
    <rect x="13.5" y="11.5" width="7" height="9" rx="2" />
    <rect x="3.5" y="15.5" width="7" height="5" rx="2" />
  </>),
  trophy: (<>
    <path d="M7 4h10v5a5 5 0 0 1-10 0V4Z" {...F} />
    <path d="M7 4h10v5a5 5 0 0 1-10 0V4Z" />
    <path d="M7 6H4.5v1.5A3.5 3.5 0 0 0 8 11M17 6h2.5v1.5A3.5 3.5 0 0 1 16 11" />
    <path d="M12 14v3M8.5 20.5h7M9.5 20.5l.5-3.5h4l.5 3.5" />
    <path d="m12 6.6.7 1.4 1.5.2-1.1 1 .3 1.5-1.4-.7-1.4.7.3-1.5-1.1-1 1.5-.2.7-1.4Z" fill="currentColor" stroke="none" />
  </>),
  gamepad: (<>
    <path d="M7.5 7h9a4.5 4.5 0 0 1 4.4 3.6l.9 4.6a2.6 2.6 0 0 1-4.5 2.2L15.6 15H8.4l-1.7 2.4a2.6 2.6 0 0 1-4.5-2.2l.9-4.6A4.5 4.5 0 0 1 7.5 7Z" {...F} />
    <path d="M7.5 7h9a4.5 4.5 0 0 1 4.4 3.6l.9 4.6a2.6 2.6 0 0 1-4.5 2.2L15.6 15H8.4l-1.7 2.4a2.6 2.6 0 0 1-4.5-2.2l.9-4.6A4.5 4.5 0 0 1 7.5 7Z" />
    <path d="M7.5 9.5v3M6 11h3" />
    <circle cx="15.5" cy="10" r=".9" fill="currentColor" stroke="none" />
    <circle cx="17.5" cy="12" r=".9" fill="currentColor" stroke="none" />
  </>),
  swords: (<>
    <path d="M14.5 17.5 3 6V3h3l11.5 11.5-3 3Z" {...F} />
    <path d="M14.5 17.5 3 6V3h3l11.5 11.5M13 19l6-6M16 16l4 4M19 21l2-2" />
    <path d="M9.5 11.5 18 3h3v3l-8.5 8.5" {...F} />
    <path d="M14.5 6.5 18 3h3v3l-3.5 3.5M5 14l4 4M7 17l-3 3M3 19l2 2" />
  </>),
  users: (<>
    <circle cx="9" cy="8" r="3.5" {...F} />
    <path d="M2.5 20a6.5 6.5 0 0 1 13 0" {...F} />
    <circle cx="9" cy="8" r="3.5" />
    <path d="M2.5 20a6.5 6.5 0 0 1 13 0" />
    <path d="M15.5 4.7a3.5 3.5 0 0 1 0 6.6M18 14.4a6.5 6.5 0 0 1 3.5 5.6" />
  </>),
  chart: (<>
    <rect x="5" y="12" width="3.5" height="7" rx="1" {...F} />
    <rect x="10.5" y="7" width="3.5" height="12" rx="1" {...F} />
    <rect x="16" y="4" width="3.5" height="15" rx="1" {...F} />
    <rect x="5" y="12" width="3.5" height="7" rx="1" />
    <rect x="10.5" y="7" width="3.5" height="12" rx="1" />
    <rect x="16" y="4" width="3.5" height="15" rx="1" />
    <path d="M3 21h18" />
  </>),
  sparkles: (<>
    <path d="M10 3.5 11.8 8a3 3 0 0 0 1.7 1.7L18 11.5l-4.5 1.8a3 3 0 0 0-1.7 1.7L10 19.5l-1.8-4.5a3 3 0 0 0-1.7-1.7L2 11.5l4.5-1.8A3 3 0 0 0 8.2 8L10 3.5Z" {...F} />
    <path d="M10 3.5 11.8 8a3 3 0 0 0 1.7 1.7L18 11.5l-4.5 1.8a3 3 0 0 0-1.7 1.7L10 19.5l-1.8-4.5a3 3 0 0 0-1.7-1.7L2 11.5l4.5-1.8A3 3 0 0 0 8.2 8L10 3.5Z" />
    <path d="M18.5 2.5v4M16.5 4.5h4M19 16.5v3M17.5 18h3" />
  </>),
  search: (<>
    <circle cx="10.5" cy="10.5" r="6.5" {...F} />
    <circle cx="10.5" cy="10.5" r="6.5" />
    <path d="m15.5 15.5 5 5M7.8 8.4a3.4 3.4 0 0 1 2.7-1.4" />
  </>),
  gem: (<>
    <path d="M6.5 4h11l4 5.5L12 20.5 2.5 9.5 6.5 4Z" {...F} />
    <path d="M6.5 4h11l4 5.5L12 20.5 2.5 9.5 6.5 4Z" />
    <path d="M2.5 9.5h19M9 4 7.5 9.5 12 20.5l4.5-11L15 4" />
  </>),
  shield: (<>
    <path d="M12 3 19.5 6v5.5c0 4.6-3.2 8.2-7.5 9.5-4.3-1.3-7.5-4.9-7.5-9.5V6L12 3Z" {...F} />
    <path d="M12 3 19.5 6v5.5c0 4.6-3.2 8.2-7.5 9.5-4.3-1.3-7.5-4.9-7.5-9.5V6L12 3Z" />
    <path d="m8.8 12 2.3 2.3 4.2-4.6" />
  </>),
  bell: (<>
    <path d="M6 10a6 6 0 0 1 12 0c0 4.5 2 6 2 6H4s2-1.5 2-6Z" {...F} />
    <path d="M6 10a6 6 0 0 1 12 0c0 4.5 2 6 2 6H4s2-1.5 2-6Z" />
    <path d="M10 19.5a2.2 2.2 0 0 0 4 0M19.5 3.5a7 7 0 0 1 2 4M4.5 3.5a7 7 0 0 0-2 4" />
  </>),
  bellOff: (<>
    <path d="M6 10a6 6 0 0 1 12 0c0 4.5 2 6 2 6H4s2-1.5 2-6Z" {...F} opacity={0.5} />
    <path d="M8.3 5.3A6 6 0 0 1 18 10c0 4.5 2 6 2 6h-4M6.2 8.6A6 6 0 0 0 6 10c0 4.5-2 6-2 6h8" />
    <path d="M10 19.5a2.2 2.2 0 0 0 4 0M3 3l18 18" />
  </>),
  logout: (<>
    <path d="M4 5.5A2 2 0 0 1 6 3.5h6v17H6a2 2 0 0 1-2-2v-13Z" {...F} />
    <path d="M12 3.5H6a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h6" />
    <path d="M10 12h10.5M17 8.5l3.5 3.5-3.5 3.5" />
  </>),
  eraser: (<>
    <path d="m14.5 4.5 5 5-7.5 7.5-5-5 7.5-7.5Z" {...F} />
    <path d="M8.5 20.5 3.9 15.9a1.8 1.8 0 0 1 0-2.5l9.3-9.3a1.8 1.8 0 0 1 2.5 0l4.2 4.2a1.8 1.8 0 0 1 0 2.5l-9.9 9.7M7 12l5 5M8.5 20.5H21" />
  </>),
  compass: (<>
    <circle cx="12" cy="12" r="9" {...F} />
    <circle cx="12" cy="12" r="9" />
    <path d="m15.8 8.2-2.2 5.4-5.4 2.2 2.2-5.4 5.4-2.2Z" fill="currentColor" fillOpacity={0.35} />
    <path d="m15.8 8.2-2.2 5.4-5.4 2.2 2.2-5.4 5.4-2.2Z" />
  </>),
  skull: (<>
    <path d="M12 3a8 8 0 0 0-5 14.2V20a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1v-2.8A8 8 0 0 0 12 3Z" {...F} />
    <path d="M12 3a8 8 0 0 0-5 14.2V20a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1v-2.8A8 8 0 0 0 12 3Z" />
    <circle cx="9" cy="11.5" r="1.8" fill="currentColor" stroke="none" />
    <circle cx="15" cy="11.5" r="1.8" fill="currentColor" stroke="none" />
    <path d="M10.5 21v-2.5M13.5 21v-2.5M11.2 15.2l.8-1.4.8 1.4" />
  </>),
  check: (<>
    <circle cx="12" cy="12" r="9" {...F} />
    <circle cx="12" cy="12" r="9" />
    <path d="m8 12.3 2.8 2.8L16.2 9.5" />
  </>),
  alert: (<>
    <path d="M10.3 4.2a2 2 0 0 1 3.4 0l7.6 13.2a2 2 0 0 1-1.7 3H4.4a2 2 0 0 1-1.7-3l7.6-13.2Z" {...F} />
    <path d="M10.3 4.2a2 2 0 0 1 3.4 0l7.6 13.2a2 2 0 0 1-1.7 3H4.4a2 2 0 0 1-1.7-3l7.6-13.2Z" />
    <path d="M12 9.5v4" />
    <circle cx="12" cy="16.8" r=".9" fill="currentColor" stroke="none" />
  </>),
  activity: (<>
    <rect x="2.5" y="3.5" width="19" height="17" rx="3" {...F} opacity={0.5} />
    <path d="M5 12h2.5l2-5 4 10 2.5-6.5 1.2 1.5H19" />
  </>),
  clock: (<>
    <circle cx="12" cy="12" r="9" {...F} />
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5l3.2 2" />
  </>),
  pin: (<>
    <path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21Z" {...F} />
    <path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21Z" />
    <circle cx="12" cy="9.5" r="2.5" />
  </>),
  user: (<>
    <circle cx="12" cy="12" r="9" {...F} />
    <circle cx="12" cy="12" r="9" />
    <circle cx="12" cy="10" r="3" />
    <path d="M6.2 18.6a6.5 6.5 0 0 1 11.6 0" />
  </>),
  chat: (<>
    <path d="M4 6.5A2.5 2.5 0 0 1 6.5 4h11A2.5 2.5 0 0 1 20 6.5v8a2.5 2.5 0 0 1-2.5 2.5H10l-4.5 3.5V17A2.5 2.5 0 0 1 4 14.5v-8Z" {...F} />
    <path d="M4 6.5A2.5 2.5 0 0 1 6.5 4h11A2.5 2.5 0 0 1 20 6.5v8a2.5 2.5 0 0 1-2.5 2.5H10l-4.5 3.5V17A2.5 2.5 0 0 1 4 14.5v-8Z" />
    <path d="M8.5 9h7M8.5 12.5h4.5" />
  </>),
  crown: (<>
    <path d="M3.5 7.5 8 11l4-6 4 6 4.5-3.5-1.8 10H5.3l-1.8-10Z" {...F} />
    <path d="M3.5 7.5 8 11l4-6 4 6 4.5-3.5-1.8 10H5.3l-1.8-10Z" />
    <path d="M5.5 20.5h13" />
  </>),
  heart: (<>
    <path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.2a4.3 4.3 0 0 1 7.5 2.6C19.5 15.4 12 20 12 20Z" {...F} />
    <path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.2a4.3 4.3 0 0 1 7.5 2.6C19.5 15.4 12 20 12 20Z" />
  </>),
};

export function ProIcon({ name, size = 20, className, strokeWidth = 1.6, ...rest }: SVGProps<SVGSVGElement> & { name: ProIconName; size?: number | string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className={`pro-icon ${className ?? ""}`}
      {...rest}
    >
      {P[name]}
    </svg>
  );
}

/** Ícone dentro de um "tile" com gradiente — usado em menus e cards. */
export function IconTile({ name, tone, className, size = 18 }: { name: ProIconName; tone?: string; className?: string; size?: number }) {
  return (
    <span className={`icon-tile ${className ?? ""}`} style={tone ? ({ "--tile": tone } as CSSProperties) : undefined}>
      <ProIcon name={name} size={size} />
    </span>
  );
}

/** Ícones "pro" equivalentes aos slots do tema. */
export const PRO_SLOTS: Record<string, ProIconName> = {
  brand: "swords", panel: "dashboard", bosses: "skull", done: "check", pending: "alert", kills: "users",
  invocation: "sparkles", search: "search", nft: "gem", admin: "shield", profile: "user", chat: "chat", logout: "logout",
};
