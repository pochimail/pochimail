import { cn } from "@pochimail/ui/lib/utils";
import type * as React from "react";

type Glyph = {
  lines: React.ReactNode;
  plane?: string;
  size?: number;
  stroke?: number;
  filled?: boolean;
};

const tile = (x: number, y: number) => <rect x={x} y={y} width="7" height="7" rx="1.5" />;

const GLYPHS = {
  activity: {
    lines: (
      <>
        <circle cx="12" cy="12" r="8.5" />
        <path d="M7 12c1.5-2 3.5-2 5 0s3.5 2 5 0" />
        <path d="M7 15c1.5-2 3.5-2 5 0s3.5 2 5 0" />
      </>
    ),
    plane: "M12 3.5a8.5 8.5 0 0 1 0 17z",
  },
  alert: {
    lines: (
      <>
        <path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z" />
        <path d="M10 21h4" />
      </>
    ),
    plane: "M12 5a6 6 0 0 1 6 6v5l1.5 2H12z",
  },
  archive: {
    lines: (
      <>
        <rect x="3" y="4" width="18" height="5" rx="1" />
        <path d="M5 9v10h14V9M10 13h4" />
      </>
    ),
    plane: "M3 4h18v5H3z",
  },
  back: { lines: <path d="M15 6l-6 6 6 6" />, size: 16, stroke: 2 },
  check: { lines: <path d="M5 12l5 5 9-10" />, size: 16, stroke: 2.2 },
  cal: {
    lines: (
      <>
        <rect x="3" y="5" width="18" height="16" rx="2" />
        <path d="M3 10h18M8 3v4M16 3v4" />
      </>
    ),
    plane: "M3 5h18v5H3z",
  },
  chev: { lines: <path d="M9 6l6 6-6 6" />, size: 16, stroke: 2 },
  clip: {
    lines: (
      <path d="M21 11l-8.5 8.5a5 5 0 0 1-7-7L14 4a3.5 3.5 0 0 1 5 5l-8.5 8.5a2 2 0 0 1-3-3L15 7" />
    ),
  },
  contract: {
    lines: (
      <>
        <path d="M6 3h8l4 4v14H6z" />
        <path d="M14 3v4h4" />
        <path d="M9 17c1-3 2.5-3 2.5-1s1.5 1 2-.5 1 0 1.5.5" />
      </>
    ),
    plane: "M14 3v4h4z",
  },
  doc: {
    lines: (
      <>
        <path d="M6 3h8l4 4v14H6z" />
        <path d="M14 3v4h4" />
      </>
    ),
    plane: "M14 3v4h4z",
  },
  down: { lines: <path d="M6 9l6 6 6-6" />, size: 16, stroke: 2 },
  hash: { lines: <path d="M10 4L8 20M16 4l-2 16M5 9h15M4 15h15" /> },
  key: {
    lines: (
      <>
        <circle cx="8" cy="15" r="4" />
        <path d="M11 12l9-9M17 6l3 3" />
      </>
    ),
  },
  lock: {
    lines: (
      <>
        <rect x="5" y="11" width="14" height="10" rx="2" />
        <path d="M8 11V7a4 4 0 0 1 8 0v4" />
      </>
    ),
    size: 14,
    stroke: 2,
  },
  news: {
    lines: (
      <>
        <path d="M4 4h12v16H6a2 2 0 0 1-2-2z" />
        <path d="M16 8h4v10a2 2 0 0 1-2 2" />
        <path d="M8 8h4M8 12h4M8 16h4" />
      </>
    ),
    plane: "M16 8h4v10a2 2 0 0 1-2 2h-2z",
  },
  overview: {
    lines: (
      <>
        {tile(3, 3)}
        {tile(14, 3)}
        {tile(3, 14)}
        {tile(14, 14)}
      </>
    ),
    plane: "M14 14h7v7h-7z",
  },
  pause: {
    lines: (
      <>
        <rect x="6" y="5" width="4" height="14" rx="1" />
        <rect x="14" y="5" width="4" height="14" rx="1" />
      </>
    ),
    size: 14,
    filled: true,
  },
  people: {
    lines: (
      <>
        <circle cx="9" cy="8" r="3.5" />
        <path d="M2.5 20a6.5 6.5 0 0 1 13 0" />
        <path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6.5 6.5 0 0 1 3.5 6" />
      </>
    ),
  },
  person: {
    lines: (
      <>
        <circle cx="12" cy="8" r="4" />
        <path d="M4 21a8 8 0 0 1 16 0" />
      </>
    ),
  },
  play: { lines: <path d="M7 5l12 7-12 7z" />, size: 14, filled: true },
  plus: { lines: <path d="M12 5v14M5 12h14" />, size: 16, stroke: 2 },
  promo: {
    lines: (
      <>
        <path d="M3 12V4h8l10 10-8 8z" />
        <circle cx="7.5" cy="7.5" r="1.5" />
      </>
    ),
    plane: "M21 14l-8 8-4-4 8-8z",
  },
  refresh: {
    lines: (
      <>
        <path d="M20 11a8 8 0 1 0-2.3 5.7" />
        <path d="M20 4v7h-7" />
      </>
    ),
    size: 16,
    stroke: 2,
  },
  settings: {
    lines: (
      <>
        <circle cx="12" cy="12" r="3" />
        <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
      </>
    ),
  },
  sheet: {
    lines: (
      <>
        <rect x="4" y="3" width="16" height="18" rx="2" />
        <path d="M4 9h16M4 15h16M10 3v18" />
      </>
    ),
  },
  stamp: {
    lines: (
      <>
        <path d="M5 4h14v16H5z" strokeDasharray="2 2.2" />
        <path d="M8 13l3-3 2 2 3-3" />
      </>
    ),
    size: 12,
    stroke: 2,
  },
  trash: {
    lines: <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />,
    plane: "M12 7h6l-1 13h-5z",
  },
  unsub: {
    lines: (
      <>
        <path d="M4 6h16v12H4z" />
        <path d="M4 7l8 6 8-6" />
        <path d="M3 21L21 3" />
      </>
    ),
    plane: "M4 7l8 6 8-6V6H4z",
  },
  warn: {
    lines: (
      <>
        <path d="M12 3l10 18H2z" />
        <path d="M12 10v4M12 17.5v.5" />
      </>
    ),
    size: 16,
    stroke: 2,
  },
  x: { lines: <path d="M6 6l12 12M18 6L6 18" />, size: 16, stroke: 2 },
} satisfies Record<string, Glyph>;

type IconName = keyof typeof GLYPHS;

const ICON_NAMES = Object.keys(GLYPHS) as IconName[];

type IconProps = {
  name: IconName;
  label?: string;
  className?: string | undefined;
};

function Icon({ name, label, className }: IconProps) {
  const { lines, plane, size = 18, stroke = 1.8, filled = false }: Glyph = GLYPHS[name];
  return (
    <svg
      data-slot="icon"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={filled ? "currentColor" : "none"}
      stroke={filled ? "none" : "currentColor"}
      strokeWidth={stroke}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn("shrink-0", className)}
      role="img"
      aria-label={label}
      aria-hidden={label === undefined ? true : undefined}
    >
      {plane && <path d={plane} fill="currentColor" fillOpacity=".16" stroke="none" />}
      {lines}
    </svg>
  );
}

export { ICON_NAMES, Icon, type IconName };
