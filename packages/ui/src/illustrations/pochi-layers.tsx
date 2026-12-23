// SPDX-FileCopyrightText: the Pochimail project
// SPDX-License-Identifier: CC-BY-NC-ND-4.0
// Pochi artwork: not covered by the AGPL-3.0. See TRADEMARKS.md and packages/ui/src/assets/brand/LICENSE.

import type * as React from "react";

type Prop = "glasses" | "key" | "cloud" | "nostamp";

type PoseRow = Readonly<{
  eyes: readonly [number, number];
  show?: readonly Prop[];
  face?: "happy";
  flap?: number;
  open?: number;
  letter?: number;
  hands?: readonly [string, string];
  tilt?: string;
  lid?: number;
}>;

type Felt = Readonly<
  Record<
    | "lit"
    | "base"
    | "shade"
    | "seam"
    | "eye"
    | "glint"
    | "rim"
    | "ink"
    | "stamp"
    | "stampPaper"
    | "paper"
    | "paperShade"
    | "metal"
    | "shadow",
    string
  >
>;

type LayerProps = { c: Felt; row: PoseRow; mini: boolean; id: string };

const BODY =
  "M74,60 H166 C196,60 212,74 212,104 C215,120 215,136 212,152 C212,182 196,196 166,196 H74 C44,196 28,182 28,152 C25,136 25,120 28,104 C28,74 44,60 74,60 Z";
const STITCH =
  "M78,72 H162 C186,72 200,84 200,106 V150 C200,172 186,184 162,184 H78 C54,184 40,172 40,150 V106 C40,84 54,72 78,72 Z";
const FLAP =
  "M36,70 C36,64 42,61 50,61 H190 C198,61 204,64 204,70 C190,98 152,124 120,126 C88,124 50,98 36,70 Z";
const FLAP_V = "M38,72 C52,99 89,124 120,126 C151,124 188,99 202,72";
const EYES = [
  [94, 144],
  [146, 144],
] as const;

const at = (x: number, y: number, transform: string): React.CSSProperties => ({
  transformBox: "view-box",
  transformOrigin: `${x}px ${y}px`,
  transform,
});
const own = (origin: string, transform: string): React.CSSProperties => ({
  transformBox: "fill-box",
  transformOrigin: origin,
  transform,
});
const shown = (on: boolean): React.CSSProperties => ({ opacity: on ? 1 : 0 });
const has = (row: PoseRow, prop: Prop) => row.show?.includes(prop) ?? false;

function perforated(w: number, h: number, r = 2.2, step = 6) {
  const holes: string[] = [];
  const hole = (x: number, y: number) =>
    holes.push(`M${x - r},${y} a${r},${r} 0 1 0 ${2 * r},0 a${r},${r} 0 1 0 ${-2 * r},0`);
  for (let x = -w / 2 + step / 2; x < w / 2; x += step) {
    hole(x, -h / 2);
    hole(x, h / 2);
  }
  for (let y = -h / 2 + step / 2; y < h / 2; y += step) {
    hole(-w / 2, y);
    hole(w / 2, y);
  }
  return `M${-w / 2},${-h / 2} h${w} v${h} h${-w} Z ${holes.join(" ")}`;
}
const STAMP_PAPER = perforated(30, 36);

function Defs({ id }: { id: string }) {
  return (
    <defs>
      <clipPath id={`${id}-body`}>
        <path d={BODY} />
      </clipPath>
      {EYES.map(([x, y], i) => (
        <clipPath key={x} id={`${id}-eye${i}`}>
          <ellipse cx={x} cy={y} rx="10" ry="13.5" />
        </clipPath>
      ))}
      <filter id={`${id}-soft`} x="-30%" y="-30%" width="160%" height="160%">
        <feGaussianBlur stdDeviation="9" />
      </filter>
      <filter id={`${id}-ground`} x="-20%" y="-200%" width="140%" height="500%">
        <feGaussianBlur stdDeviation="3.5" />
      </filter>
    </defs>
  );
}

function Hands({ c, row, mini }: LayerProps) {
  if (mini) return null;
  const moves = row.hands ?? ["none", "none"];
  return ([36, 204] as const).map((cx, i) => (
    <g key={cx} data-layer="hand" style={own("50% 50%", moves[i] ?? "none")}>
      <ellipse cx={cx} cy="166" rx="14" ry="11" fill={c.base} />
      <path d={`M${cx - 13},168 a14 11 0 0 0 26 0 a14 8 0 0 1 -26 0z`} fill={c.shade} />
      <ellipse cx={cx} cy="166" rx="14" ry="11" fill="none" stroke={c.rim} strokeWidth="2" />
    </g>
  ));
}

function OpenFlap({ c, row }: LayerProps) {
  return (
    <>
      <g data-layer="flap-open" style={at(120, 64, `scaleY(${row.open ?? 0})`)}>
        <path d="M38,66 C58,36 98,16 120,14 C142,16 182,36 202,66 Z" fill={c.shade} />
        <path
          d="M54,64 C72,42 102,28 120,27 C138,28 168,42 186,64"
          fill="none"
          stroke={c.seam}
          strokeWidth="2"
          opacity=".4"
        />
      </g>
      <g data-layer="letter" style={at(120, 60, `translateY(${row.letter ?? 62}px)`)}>
        <rect
          x="70"
          y="18"
          width="100"
          height="84"
          rx="4"
          fill={c.paper}
          stroke={c.paperShade}
          strokeWidth="1.5"
        />
        <path
          d="M84,36 H150 M84,48 H156 M84,60 H138"
          stroke={c.paperShade}
          strokeWidth="4"
          strokeLinecap="round"
        />
        <path
          d="M146,8 v22 a6 6 0 0 0 12 0 v-18 a3.5 3.5 0 0 0 -7 0 v16"
          fill="none"
          stroke={c.metal}
          strokeWidth="3"
          strokeLinecap="round"
        />
      </g>
    </>
  );
}

function Body({ c, row, mini, id, edge }: LayerProps & { edge: number }) {
  return (
    <>
      <path d={BODY} fill={c.shade} />
      <g clipPath={`url(#${id}-body)`}>
        <path d={BODY} fill={c.base} transform="translate(-7 -9)" />
        {mini ? null : (
          <ellipse
            cx="88"
            cy="98"
            rx="58"
            ry="30"
            fill={c.lit}
            opacity=".85"
            filter={`url(#${id}-soft)`}
          />
        )}
      </g>
      <path data-layer="edge" d={BODY} fill="none" stroke={c.rim} strokeWidth={edge} />
      {mini ? null : (
        <path
          d={STITCH}
          fill="none"
          stroke={c.seam}
          strokeWidth="1.6"
          strokeDasharray="5 6"
          strokeLinecap="round"
          opacity=".45"
        />
      )}
      <g data-layer="flap" style={at(120, 63, `scaleY(${row.flap ?? 1})`)}>
        <path d={FLAP} fill={c.shade} opacity=".55" transform="translate(0 5)" />
        <path d={FLAP} fill={c.base} />
        <path d="M44,64 H196" stroke={c.lit} strokeWidth="3" strokeLinecap="round" opacity=".9" />
        <path
          d={FLAP_V}
          fill="none"
          stroke={c.seam}
          strokeWidth="2.6"
          strokeLinecap="round"
          opacity=".55"
        />
      </g>
    </>
  );
}

function Stamp({ c, row, mini }: LayerProps) {
  return (
    <g transform="translate(174 84) rotate(8)">
      <g data-layer="fade" style={shown(!has(row, "nostamp"))}>
        <path d={STAMP_PAPER} fill={c.stampPaper} fillRule="evenodd" />
        <rect x="-10.5" y="-13.5" width="21" height="27" rx="1.5" fill={c.stamp} />
        {mini ? null : (
          <path
            d="M-6,-6 L0,-1 L6,-6 M-6,-6 H6 V6 H-6 Z"
            fill="none"
            stroke={c.stampPaper}
            strokeWidth="1.6"
            strokeLinejoin="round"
            opacity=".9"
          />
        )}
      </g>
      <rect
        data-layer="fade"
        style={shown(has(row, "nostamp"))}
        x="-14"
        y="-17"
        width="28"
        height="34"
        rx="2"
        fill="none"
        stroke={c.seam}
        strokeWidth="2"
        strokeDasharray="4 3.5"
      />
    </g>
  );
}

export {
  at,
  BODY,
  Body,
  Defs,
  EYES,
  type Felt,
  FLAP_V,
  Hands,
  has,
  type LayerProps,
  OpenFlap,
  own,
  type PoseRow,
  Stamp,
  shown,
};
