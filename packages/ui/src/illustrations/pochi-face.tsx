// SPDX-FileCopyrightText: the Pochimail project
// SPDX-License-Identifier: CC-BY-NC-ND-4.0
// Pochi artwork: not covered by the AGPL-3.0. See TRADEMARKS.md and packages/ui/src/assets/brand/LICENSE.

import { at, EYES, has, type LayerProps, own, shown } from "./pochi-layers";

function Face({ c, row, id }: LayerProps) {
  const happy = row.face === "happy";
  return (
    <g data-layer="look" style={at(0, 0, `translate(${row.eyes[0]}px,${row.eyes[1]}px)`)}>
      <g data-layer="fade" style={shown(!happy)}>
        {EYES.map(([x, y], i) => (
          <g key={x}>
            <ellipse cx={x} cy={y} rx="8.5" ry="12" fill={c.eye} />
            <circle cx={x - 2.6} cy={y - 5} r="3" fill={c.glint} opacity=".92" />
            <circle cx={x + 2.6} cy={y + 5.2} r="1.4" fill={c.glint} opacity=".5" />
            <g clipPath={`url(#${id}-eye${i})`}>
              <rect
                data-layer={row.lid === undefined ? "lid" : "lid-held"}
                x={x - 12}
                y={y - 14}
                width="24"
                height="28"
                fill={c.base}
                style={own("50% 0", `scaleY(${row.lid ?? 0})`)}
              />
            </g>
          </g>
        ))}
      </g>
      <g data-layer="fade" style={shown(happy)}>
        {EYES.map(([x, y]) => (
          <path
            key={x}
            d={`M${x - 9},${y + 3} Q${x},${y - 10} ${x + 9},${y + 3}`}
            fill="none"
            stroke={c.eye}
            strokeWidth="5"
            strokeLinecap="round"
          />
        ))}
      </g>
      <g data-layer="fade" style={shown(has(row, "glasses"))}>
        {EYES.map(([x, y]) => (
          <circle
            key={x}
            cx={x}
            cy={y}
            r="19"
            fill={c.lit}
            fillOpacity=".18"
            stroke={c.ink}
            strokeWidth="4.5"
          />
        ))}
        <path
          d="M113,141 Q120,135 127,141 M75,140 L46,132 M165,140 L194,132"
          fill="none"
          stroke={c.ink}
          strokeWidth="4.5"
          strokeLinecap="round"
        />
        <path
          d="M84,133 a12 12 0 0 1 9 -4 M136,133 a12 12 0 0 1 9 -4"
          fill="none"
          stroke={c.glint}
          strokeWidth="2.5"
          strokeLinecap="round"
          opacity=".7"
        />
      </g>
    </g>
  );
}

function Props({ c, row }: LayerProps) {
  return (
    <>
      <g
        data-layer="fade"
        style={shown(has(row, "key"))}
        transform="translate(206 160) rotate(-28)"
      >
        <circle cx="0" cy="0" r="9" fill="none" stroke={c.metal} strokeWidth="5" />
        <path
          d="M9,0 H36 M28,0 v8 M34,0 v6"
          stroke={c.metal}
          strokeWidth="5"
          strokeLinecap="round"
        />
        <ellipse cx="2" cy="10" rx="13" ry="10" fill={c.base} stroke={c.rim} strokeWidth="2" />
      </g>
      <g data-layer="fade" style={shown(has(row, "cloud"))}>
        <path
          d="M182,-6 a14 14 0 0 1 26 -6 a12 12 0 0 1 20 10 a10 10 0 0 1 -2 20 h-42 a12 12 0 0 1 -2 -24z"
          fill={c.paper}
          stroke={c.paperShade}
          strokeWidth="2"
        />
        <path d="M186,18 h40" stroke={c.paperShade} strokeWidth="3" strokeLinecap="round" />
        <path
          d="M196,26 L186,40 M182,46 L172,58"
          stroke={c.seam}
          strokeWidth="2.5"
          strokeDasharray="4 5"
          strokeLinecap="round"
        />
      </g>
    </>
  );
}

export { Face, Props };
