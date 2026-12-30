import { type At, Box, Shadow } from "./objects";

function Thread({ d }: { d: string }) {
  return <path d={d} fill="none" stroke="var(--string)" strokeWidth="2.5" strokeLinecap="round" />;
}

function Tag({ x, y, r = 0 }: At & { r?: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${r})`}>
      <path
        d="M0,0 l11,-11 11,11 v30 h-22z"
        fill="var(--paper)"
        stroke="var(--paper-shade)"
        strokeWidth="1.5"
      />
      <circle cx="11" cy="-2" r="3" fill="var(--u-accent)" />
      <path
        d="M5,11 h12 M5,18 h8"
        stroke="var(--paper-shade)"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
    </g>
  );
}

function Parcel({ x, y, w = 62, h = 40 }: At & { w?: number; h?: number }) {
  return (
    <g>
      <Shadow x={x + w / 2 + 6} y={y + 1} w={w / 2 + 10} h={5} />
      <Box x={x} y={y - h} w={w} h={h} d={14} base="var(--kraft)" />
      <path
        d={`M${x + w / 2},${y} v${-h} l10,-7 M${x},${y - h / 2} h${w}`}
        fill="none"
        stroke="var(--string)"
        strokeWidth="3"
      />
    </g>
  );
}

function CalendarPage({ x, y }: At) {
  return (
    <g>
      <Shadow x={x + 34} y={y + 2} w={36} h={5} />
      <Box x={x} y={y - 58} w={60} h={58} d={6} base="var(--paper)" />
      <rect x={x} y={y - 58} width="60" height="14" fill="var(--u-accent)" />
      <path
        d={`M${x + 14},${y - 64} v12 M${x + 46},${y - 64} v12`}
        stroke="var(--metal)"
        strokeWidth="5"
        strokeLinecap="round"
      />
      {Array.from({ length: 12 }, (_, i) => (
        <circle
          key={i}
          cx={x + 10 + (i % 4) * 13}
          cy={y - 33 + Math.floor(i / 4) * 11}
          r="3.5"
          fill={i === 6 ? "var(--u-accent)" : "var(--paper-shade)"}
        />
      ))}
    </g>
  );
}

export { CalendarPage, Parcel, Tag, Thread };
