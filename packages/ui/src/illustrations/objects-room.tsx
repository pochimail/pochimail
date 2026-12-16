import { type At, Box, Envelope, Shadow } from "./objects";
import { lit, shade } from "./tones";

type PigeonholesProps = At & { cols?: number; rows?: number; cell?: number };

function Pigeonholes({ x, y, cols = 4, rows = 3, cell = 30 }: PigeonholesProps) {
  const w = cols * cell;
  const h = rows * cell;
  const hollow = shade("var(--kraft)");
  const cells = Array.from({ length: rows * cols }, (_, i) => {
    const r = Math.floor(i / cols);
    const c = i % cols;
    return { i, cx: x + 4 + c * cell, cy: y - h + 4 + r * cell, k: (r * 7 + c * 3) % 5 };
  });
  return (
    <g>
      <Shadow x={x + w / 2 + 8} y={y + 2} w={w / 2 + 14} />
      <Box x={x} y={y - h} w={w} h={h} d={12} base="var(--kraft)" />
      {cells.map(({ i, cx, cy, k }) => (
        <g key={i}>
          <rect x={cx} y={cy} width={cell - 6} height={cell - 6} fill={hollow} />
          <rect x={cx} y={cy} width={cell - 6} height="4" fill={shade(hollow)} opacity=".6" />
          {k < 3 ? (
            <rect
              x={cx + 3}
              y={cy + 8 - k * 2}
              width={cell - 12}
              height={cell - 12 + k * 2}
              fill={k === 1 ? "var(--kraft)" : "var(--paper)"}
            />
          ) : null}
          {k === 0 ? (
            <rect x={cx + cell - 15} y={cy + 9} width="4" height="5" fill="var(--stamp)" />
          ) : null}
        </g>
      ))}
    </g>
  );
}

function Sack({ x, y, s = 1 }: At & { s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <Shadow x={30} y={0} w={40} />
      <path d="M2,0 C-6,-30 6,-58 22,-66 L38,-66 C54,-58 66,-30 58,0 Z" fill="var(--kraft)" />
      <path
        d="M40,-66 C54,-58 66,-30 58,0 L44,0 C52,-26 48,-52 36,-64Z"
        fill="var(--kraft-shade)"
      />
      <path
        d="M10,-40 C14,-52 18,-58 24,-62"
        stroke={lit("var(--kraft)")}
        strokeWidth="5"
        strokeLinecap="round"
        fill="none"
      />
      <path d="M20,-66 l-6,-14 l12,6 l4,-10 l4,10 l12,-6 l-6,14z" fill="var(--kraft)" />
      <path d="M18,-66 h24" stroke="var(--string)" strokeWidth="3.5" strokeLinecap="round" />
      <g transform="translate(16 -26) rotate(-8)">
        <rect width="22" height="14" rx="1" fill="var(--paper)" />
        <rect x="15" y="2" width="5" height="6" fill="var(--stamp)" />
      </g>
    </g>
  );
}

function Mailbox({ x, y, s = 1 }: At & { s?: number }) {
  const accent = "var(--u-accent)";
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <Shadow x={30} y={0} w={34} />
      <rect x="24" y="-70" width="12" height="70" fill="var(--metal)" />
      <rect x="31" y="-70" width="5" height="70" fill="var(--metal-shade)" />
      <path d="M0,-70 v-34 a28 26 0 0 1 56 0 v34z" fill={accent} />
      <path
        d="M56,-104 a28 26 0 0 0 -8 -18 l10 -6 a28 26 0 0 1 8 18 v40 l-10 0z"
        fill={shade(accent)}
      />
      <path
        d="M8,-108 a20 18 0 0 1 22 -16"
        stroke={lit(accent)}
        strokeWidth="5"
        fill="none"
        strokeLinecap="round"
      />
      <rect x="12" y="-94" width="32" height="5" rx="2.5" fill={shade(shade(accent))} />
      <path
        d="M58,-96 v-30 h16 v10 h-12"
        fill="var(--paper)"
        stroke="var(--paper-shade)"
        strokeWidth="1.5"
      />
    </g>
  );
}

function Cabinet({ x, y, w = 70, h = 120 }: At & { w?: number; h?: number }) {
  const drawers = [0, 1, 2].map((i) => y - h + 8 + i * (h / 3));
  const front = h / 3 - 12;
  return (
    <g>
      <Shadow x={x + w / 2 + 8} y={y + 2} w={w / 2 + 12} />
      <Box x={x} y={y - h} w={w} h={h} d={14} base="var(--u-accent)" />
      {drawers.map((dy) => (
        <g key={dy}>
          <rect
            x={x + 7}
            y={dy}
            width={w - 14}
            height={front}
            rx="2"
            fill={lit("var(--u-accent)")}
            opacity=".55"
          />
          <rect
            x={x + w / 2 - 10}
            y={dy + front * 0.29}
            width="20"
            height={front * 0.15}
            rx={front * 0.07}
            fill="var(--metal-shade)"
          />
          <rect
            x={x + w / 2 - 8}
            y={dy + front * 0.58}
            width="16"
            height={front * 0.26}
            fill="var(--paper)"
          />
        </g>
      ))}
    </g>
  );
}

function StampTool({ x, y, s = 1 }: At & { s?: number }) {
  const accent = "var(--u-accent)";
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <Shadow x={24} y={0} w={30} />
      <ellipse cx="24" cy="-56" rx="13" ry="10" fill={accent} />
      <path d="M24,-66 a13 10 0 0 1 13 10 a13 10 0 0 1 -6 8z" fill={shade(accent)} />
      <ellipse cx="19" cy="-60" rx="5" ry="3" fill={lit(accent)} />
      <rect x="19" y="-48" width="10" height="24" fill="var(--kraft)" />
      <rect x="25" y="-48" width="4" height="24" fill="var(--kraft-shade)" />
      <Box x={0} y={-24} w={44} h={16} d={8} base="var(--kraft)" />
      <rect x="0" y="-8" width="44" height="6" fill="var(--obj-ink)" opacity=".75" />
    </g>
  );
}

function InkPad({ x, y }: At) {
  return (
    <g>
      <Shadow x={x + 34} y={y + 1} w={38} h={5} />
      <Box x={x} y={y - 12} w={64} h={12} d={22} base="var(--metal)" />
      <path d={`M${x + 4},${y - 13} l12,-9 h52 l-12,9z`} fill="var(--obj-ink)" opacity=".7" />
    </g>
  );
}

function Scale({ x, y }: At) {
  return (
    <g>
      <Shadow x={x + 36} y={y + 1} w={40} h={6} />
      <Box x={x} y={y - 16} w={64} h={16} d={14} base="var(--metal)" />
      <rect x={x + 28} y={y - 44} width="8" height="28" fill="var(--metal-shade)" />
      <Box x={x + 4} y={y - 52} w={56} h={6} d={12} base="var(--metal-lit)" />
      <circle cx={x + 32} cy={y - 8} r="5" fill="var(--paper)" />
      <Envelope x={x + 10} y={y - 82} w={46} h={30} r={-4} />
    </g>
  );
}

function Lamp({ x, y, s = 1 }: At & { s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M52,-120 L118,0 H-6 Z" fill="var(--u-light)" opacity=".55" />
      <Shadow x={10} y={0} w={22} h={5} />
      <ellipse cx="10" cy="-4" rx="20" ry="6" fill="var(--metal-shade)" />
      <path
        d="M10,-6 L36,-74 L58,-112"
        stroke="var(--metal)"
        strokeWidth="5"
        fill="none"
        strokeLinecap="round"
      />
      <path d="M38,-128 L76,-98 L64,-86 L32,-112z" fill="var(--u-accent)" />
      <path d="M64,-86 L76,-98 L80,-94 L68,-82z" fill={shade("var(--u-accent)")} />
      <circle cx="36" cy="-74" r="4" fill="var(--metal-shade)" />
    </g>
  );
}

function Door({ x, y, w = 110, h = 170 }: At & { w?: number; h?: number }) {
  const panel = shade("var(--u-far)");
  return (
    <g>
      <rect x={x} y={y - h} width={w} height={h} fill="var(--u-far)" />
      <g fill="none" stroke={panel} strokeWidth="2">
        <rect x={x + 12} y={y - h + 14} width={w - 24} height={h * 0.38} rx="2" />
        <rect x={x + 12} y={y - h * 0.48} width={w - 24} height={h * 0.4} rx="2" />
      </g>
      <Box x={x + w / 2 - 26} y={y - h * 0.54} w={52} h={9} d={4} base="var(--metal)" />
      <rect x={x + w / 2 - 22} y={y - h * 0.535} width="44" height="3" fill="var(--metal-shade)" />
      <circle cx={x + w - 16} cy={y - h * 0.55} r="4" fill="var(--metal)" />
    </g>
  );
}

function Plant({ x, y }: At) {
  return (
    <g>
      <Shadow x={x + 14} y={y + 1} w={18} h={4} />
      <path
        d={`M${x + 14},${y - 22} C${x + 2},${y - 40} ${x - 6},${y - 52} ${x + 2},${y - 62} C${x + 12},${y - 52} ${x + 16},${y - 40} ${x + 14},${y - 22}z`}
        fill="var(--u-accent)"
      />
      <path
        d={`M${x + 16},${y - 24} C${x + 24},${y - 44} ${x + 36},${y - 50} ${x + 40},${y - 56} C${x + 40},${y - 40} ${x + 30},${y - 30} ${x + 16},${y - 24}z`}
        fill={shade("var(--u-accent)")}
      />
      <Box x={x} y={y - 22} w={28} h={22} d={6} base="var(--kraft)" />
    </g>
  );
}

function Key({ x, y, s = 1, r = -20 }: At & { s?: number; r?: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${r}) scale(${s})`}>
      <circle r="10" fill="none" stroke="var(--metal)" strokeWidth="6" />
      <path
        d="M10,0 H44 M34,0 v9 M42,0 v7"
        stroke="var(--metal)"
        strokeWidth="6"
        strokeLinecap="round"
      />
      <circle cx="-3" cy="-3" r="3" fill="var(--metal-lit)" />
    </g>
  );
}

type WindowLightProps = At & { w: number; h: number; skew?: number };

function WindowLight({ x, y, w, h, skew = 60 }: WindowLightProps) {
  return (
    <g>
      <path d={`M${x},${y} h${w} l${skew},${h} h${-w}z`} fill="var(--u-light)" />
      <path
        d={`M${x + w / 2},${y} l${skew},${h} M${x + skew / 2},${y + h / 2} h${w}`}
        stroke="var(--u-wall)"
        strokeWidth="5"
      />
    </g>
  );
}

function Star({ x, y, r = 2 }: At & { r?: number }) {
  return <circle cx={x} cy={y} r={r} fill="var(--u-accent)" />;
}

function Floor() {
  return (
    <g>
      <rect x="0" y="176" width="540" height="40" fill="var(--u-far)" />
      <rect x="0" y="176" width="540" height="2" fill={lit("var(--u-far)")} />
    </g>
  );
}

function Walk({ x, y, w }: At & { w: number }) {
  return (
    <path
      d={`M${x},${y} C${x + 30},${y - 14} ${x + 80},${y - 16} ${x + w},${y - 12}`}
      stroke={lit("var(--u-ground)")}
      strokeWidth="16"
      fill="none"
    />
  );
}

export {
  Cabinet,
  Door,
  Floor,
  InkPad,
  Key,
  Lamp,
  Mailbox,
  Pigeonholes,
  Plant,
  Sack,
  Scale,
  StampTool,
  Star,
  Walk,
  WindowLight,
};
