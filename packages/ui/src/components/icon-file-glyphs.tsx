import type * as React from "react";

export type Glyph = {
  lines: React.ReactNode;
  plane?: string;
  size?: number;
  stroke?: number;
  filled?: boolean;
};

export const FILE_GLYPHS = {
  cal: {
    lines: (
      <>
        <rect x="3" y="5" width="18" height="16" rx="2" />
        <path d="M3 10h18M8 3v4M16 3v4" />
      </>
    ),
    plane: "M3 5h18v5H3z",
  },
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
  key: {
    lines: (
      <>
        <circle cx="8" cy="15" r="4" />
        <path d="M11 12l9-9M17 6l3 3" />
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
  folder: {
    lines: <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />,
    plane: "M3 7a2 2 0 0 1 2-2h4l2 2z",
  },
  image: {
    lines: (
      <>
        <rect x="3" y="4" width="18" height="16" rx="2" />
        <circle cx="9" cy="10" r="2" />
        <path d="M21 17l-5-5-9 8" />
      </>
    ),
  },
  shapes: {
    lines: (
      <>
        <circle cx="17" cy="7" r="4" />
        <rect x="7" y="14" width="7" height="7" rx="1" />
        <path d="M7.5 3l4.5 8H3z" />
      </>
    ),
  },
  text: {
    lines: (
      <>
        <path d="M6 3h8l4 4v14H6z" />
        <path d="M14 3v4h4" />
        <path d="M9 11h6M9 14h6M9 17h4" />
      </>
    ),
    plane: "M14 3v4h4z",
  },
  zip: {
    lines: (
      <>
        <path d="M6 3h8l4 4v14H6z" />
        <path d="M10 6h2M10 9h2M10 12h2M10 15h2v3h-2z" />
      </>
    ),
  },
} satisfies Record<string, Glyph>;
