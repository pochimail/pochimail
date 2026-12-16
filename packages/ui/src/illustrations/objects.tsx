import { cn } from "@pochimail/ui/lib/utils";
import * as React from "react";
import { contact, lit, obliqueFaces, shade, type Universe } from "./tones";

const GroundFilter = React.createContext("");

type StageProps = React.ComponentProps<"svg"> & { u: Universe };

function Stage({ u, className, children, ...props }: StageProps) {
  const id = `o${React.useId().replace(/[^\w-]/g, "")}`;
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      data-u={u}
      className={cn("block h-auto overflow-visible", className)}
      {...props}
    >
      <defs>
        <filter id={id} x="-30%" y="-200%" width="160%" height="500%">
          <feGaussianBlur stdDeviation={contact.blur} />
        </filter>
      </defs>
      <GroundFilter value={id}>{children}</GroundFilter>
    </svg>
  );
}

type At = { x: number; y: number };

function Shadow({ x, y, w, h = 7 }: At & { w: number; h?: number }) {
  const filter = React.useContext(GroundFilter);
  return <ellipse cx={x} cy={y} rx={w} ry={h} fill={contact.fill} filter={`url(#${filter})`} />;
}

function Box({ x, y, w, h, d, base }: At & { w: number; h: number; d: number; base: string }) {
  const faces = obliqueFaces(x, y, w, h, d);
  return (
    <>
      <path d={faces.top} fill={lit(base)} />
      <path d={faces.right} fill={shade(base)} />
      <rect x={x} y={y} width={w} height={h} fill={base} />
    </>
  );
}

type EnvelopeProps = At & { w?: number; h?: number; r?: number; stamp?: boolean };

function Envelope({ x, y, w = 60, h = 40, r = 0, stamp = true }: EnvelopeProps) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${r})`}>
      <Box x={0} y={0} w={w} h={h} d={3} base="var(--paper)" />
      <path
        d={`M1,1 L${w / 2},${h * 0.58} L${w - 1},1`}
        fill="none"
        stroke="var(--paper-shade)"
        strokeWidth="1.6"
      />
      {stamp ? <rect x={w - 13} y="5" width="8" height="10" rx="1" fill="var(--stamp)" /> : null}
    </g>
  );
}

function Letter({ x, y, w = 44, h = 56, r = 0 }: At & { w?: number; h?: number; r?: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${r})`}>
      <Box x={0} y={0} w={w} h={h} d={2} base="var(--paper)" />
      <path
        d={`M7,12 h${w - 16} M7,20 h${w - 12} M7,28 h${w - 20}`}
        stroke="var(--paper-shade)"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
    </g>
  );
}

function Bundle({ x, y, n = 4, w = 64 }: At & { n?: number; w?: number }) {
  const sheets = Array.from({ length: n }, (_, i) => i);
  return (
    <g>
      <Shadow x={x + w / 2 + 4} y={y + 2} w={w / 2 + 8} />
      {sheets.map((i) => (
        <Box
          key={i}
          x={x + (i % 2 ? 3 : 0)}
          y={y - 9 - i * 9}
          w={w}
          h={8}
          d={6}
          base={i % 3 === 1 ? "var(--kraft)" : "var(--paper)"}
        />
      ))}
      <path
        d={`M${x + w * 0.42},${y - 1} v${-n * 9 - 3} l4.2,-3 M${x},${y - n * 4.5} h${w}`}
        stroke="var(--string)"
        strokeWidth="2"
        fill="none"
      />
    </g>
  );
}

type FolderProps = At & { w?: number; h?: number; base?: string };

function Folder({ x, y, w = 70, h = 52, base = "var(--kraft)" }: FolderProps) {
  return (
    <g>
      <Shadow x={x + w / 2 + 4} y={y + 1} w={w / 2 + 6} />
      <path
        d={`M${x},${y - h} h${w * 0.36} l6,-8 h${w * 0.3} l6,8 h${w * 0.34 - 12} v${h} h${-w}z`}
        fill={shade(base)}
      />
      <rect x={x + 6} y={y - h - 6} width={w - 14} height={h} fill="var(--paper)" />
      <path
        d={`M${x + 14},${y - h + 6} h${w - 34} M${x + 14},${y - h + 14} h${w - 40}`}
        stroke="var(--paper-shade)"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      <Box x={x} y={y - h * 0.72} w={w} h={h * 0.72} d={4} base={base} />
    </g>
  );
}

function Ledger({ x, y, w = 120 }: At & { w?: number }) {
  const half = x + w / 2;
  const rules = [0, 1, 2, 3].map(
    (i) =>
      `M${x + 16 + i * 2},${y - 24 + i * 6} h${w / 2 - 26} M${half + 6},${y - 24 + i * 6} h${w / 2 - 22 - i * 2}`,
  );
  return (
    <g>
      <Shadow x={half} y={y + 2} w={w / 2 + 6} h={6} />
      <path d={`M${x - 4},${y} L${x + 8},${y - 26} H${half} V${y}z`} fill="var(--u-accent)" />
      <path
        d={`M${x},${y - 3} L${x + 12},${y - 30} H${half} L${half},${y - 3}z`}
        fill="var(--paper-lit)"
      />
      <path
        d={`M${half},${y - 3} V${y - 30} H${x + w - 12} L${x + w},${y - 3}z`}
        fill="var(--paper)"
      />
      <path
        d={`M${half},${y} V${y - 3} M${x + w + 4},${y} L${x + w - 8},${y - 26}`}
        stroke={shade("var(--u-accent)")}
        strokeWidth="3"
      />
      <path d={rules.join(" ")} stroke="var(--paper-shade)" strokeWidth="2" />
    </g>
  );
}

function Postmark({ x, y, r = 22 }: At & { r?: number }) {
  const wave = (dy: number) => `M${r + 4},${dy} c8,-5 14,5 22,0 s14,5 22,0`;
  return (
    <g
      transform={`translate(${x} ${y})`}
      opacity=".55"
      fill="none"
      stroke="var(--obj-ink)"
      strokeWidth="2"
    >
      <circle r={r} />
      <circle r={r - 5} strokeDasharray="3 3" />
      <path d={[-6, 2, 10].map(wave).join(" ")} />
    </g>
  );
}

function Plane({ x, y, s = 1, r = -12 }: At & { s?: number; r?: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${r}) scale(${s})`}>
      <path d="M0,0 L44,-14 L14,6z" fill="var(--paper-lit)" />
      <path d="M14,6 L44,-14 L20,14z" fill="var(--paper-shade)" />
      <path d="M14,6 L20,14 L17,7z" fill={shade("var(--paper)")} />
    </g>
  );
}

function Tray({ x, y, w = 80, letters = 0 }: At & { w?: number; letters?: number }) {
  const stack = Array.from({ length: letters }, (_, i) => i);
  return (
    <g>
      <Shadow x={x + w / 2 + 4} y={y + 1} w={w / 2 + 6} h={5} />
      {stack.map((i) => (
        <Envelope
          key={i}
          x={x + 8 + i * 2}
          y={y - 22 - i * 5}
          w={w - 22}
          h={22}
          r={i % 2 ? -3 : 2}
          stamp={i === letters - 1}
        />
      ))}
      <path d={`M${x},${y - 18} h${w} l-4,18 h${-w + 8}z`} fill="var(--u-accent)" />
      <path d={`M${x},${y - 18} l8,-6 h${w} l-8,6z`} fill={lit("var(--u-accent)")} opacity=".6" />
      <path d={`M${x + w},${y - 18} l8,-6 l-4,18 l-8,6z`} fill={shade("var(--u-accent)")} />
    </g>
  );
}

function Mat({ x, y, w = 120 }: At & { w?: number }) {
  return (
    <g>
      <path
        d={`M${x},${y} L${x + 14},${y - 12} H${x + w + 14} L${x + w},${y}z`}
        fill="var(--u-accent)"
        opacity=".75"
      />
      <path
        d={`M${x + 8},${y - 3} L${x + 18},${y - 10} H${x + w + 8} L${x + w - 2},${y - 3}z`}
        fill="none"
        stroke={shade("var(--u-accent)")}
        strokeWidth="1.5"
        strokeDasharray="3 3"
      />
    </g>
  );
}

export {
  type At,
  Box,
  Bundle,
  Envelope,
  Folder,
  Ledger,
  Letter,
  Mat,
  Plane,
  Postmark,
  Shadow,
  Stage,
  type StageProps,
  Tray,
};
