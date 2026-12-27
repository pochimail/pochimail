import { cn } from "@pochimail/ui/lib/utils";
import { FILE_GLYPHS, type Glyph } from "./icon-file-glyphs.tsx";

const tile = (x: number, y: number) => <rect x={x} y={y} width="7" height="7" rx="1.5" />;

const GLYPHS = {
  ...FILE_GLYPHS,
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
  chev: { lines: <path d="M9 6l6 6-6 6" />, size: 16, stroke: 2 },
  clock: {
    lines: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v5l3 2" />
      </>
    ),
  },
  cpu: {
    lines: (
      <>
        <rect x="6" y="6" width="12" height="12" rx="2" />
        <path d="M9 3v3M15 3v3M9 18v3M15 18v3M3 9h3M3 15h3M18 9h3M18 15h3" />
      </>
    ),
  },
  device: {
    lines: (
      <>
        <rect x="3" y="4" width="18" height="12" rx="2" />
        <path d="M8 20h8M12 16v4" />
      </>
    ),
  },
  down: { lines: <path d="M6 9l6 6 6-6" />, size: 16, stroke: 2 },
  download: { lines: <path d="M12 4v11M7 10.5l5 5 5-5M5 20h14" />, stroke: 2 },
  ext: {
    lines: <path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" />,
    size: 14,
    stroke: 2,
  },
  flag: {
    lines: <path d="M5 21V4h13l-2.5 4.5L18 13H5" />,
    plane: "M5 4h13l-2.5 4.5L18 13H5z",
  },
  globe: {
    lines: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" />
      </>
    ),
  },
  hash: { lines: <path d="M10 4L8 20M16 4l-2 16M5 9h15M4 15h15" /> },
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
  mail: {
    lines: (
      <>
        <path d="M4 6h16v12H4z" />
        <path d="M4 7l8 6 8-6" />
      </>
    ),
    plane: "M4 7l8 6 8-6V6H4z",
  },
  moon: {
    lines: <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z" />,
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
  services: {
    lines: (
      <>
        <circle cx="12" cy="12" r="3" />
        <path d="M5.5 5.5a9.2 9.2 0 0 0 0 13M18.5 5.5a9.2 9.2 0 0 1 0 13" />
      </>
    ),
    plane: "M9 12a3 3 0 0 0 6 0z",
  },
  settings: {
    lines: (
      <>
        <circle cx="12" cy="12" r="3" />
        <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
      </>
    ),
  },
  shield: {
    lines: <path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z" />,
    plane: "M12 3l8 3v6c0 5-3.5 8-8 9z",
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
  sun: {
    lines: (
      <>
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5M17.5 6.5L19 5" />
      </>
    ),
  },
  trash: {
    lines: <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />,
    plane: "M12 7h6l-1 13h-5z",
  },
  undo: {
    lines: (
      <>
        <path d="M9 14L4 9l5-5" />
        <path d="M4 9h11a5 5 0 0 1 0 10h-3" />
      </>
    ),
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
      data-icon={name}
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
