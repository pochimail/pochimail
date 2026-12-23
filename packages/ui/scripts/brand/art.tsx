import { readFileSync } from "node:fs";
import { PochiStill } from "@pochimail/ui/illustrations/pochi";
import { BODY, FLAP_V } from "@pochimail/ui/illustrations/pochi-layers";
import { color } from "@pochimail/ui/tokens.json";
import type * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";

type Theme = "light" | "dark";
type Lod = "mini" | "std";

const MARK = { x: 6, y: 54, w: 228, h: 158 };
const MARK_VB = `${MARK.x} ${MARK.y} ${MARK.w} ${MARK.h}`;
const TRAY_VB = "0 40 240 180";
const INK = { light: color.light.primary.$value, dark: color.dark.primary.$value };
const BRAND = color.brand;
const BACKGROUND = color.light.background.$value;

const svgFile = (element: React.ReactElement): string => renderToStaticMarkup(element);

const source = readFileSync(
  new URL("../../src/assets/brand/source/wordmark.svg", import.meta.url),
  "utf8",
);
const attr = (name: string) => source.match(new RegExp(`${name}="([^"]+)"`))?.[1] ?? "";
const WORDMARK = {
  box: attr("viewBox").split(" ").map(Number) as [number, number, number, number],
  transform: attr("transform"),
  paths: source.match(/<g[^>]*>([\s\S]*)<\/g>/)?.[1] ?? "",
};

function Doc({ viewBox, children }: { viewBox: string; children: React.ReactNode }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={viewBox}>
      <title>Pochimail</title>
      {children}
    </svg>
  );
}

function Name({ ink }: { ink: string }) {
  return (
    <g
      fill={ink}
      transform={WORDMARK.transform}
      dangerouslySetInnerHTML={{ __html: WORDMARK.paths }}
    />
  );
}

function Silhouette({ ink }: { ink: string }) {
  return (
    <>
      <defs>
        <mask id="k">
          <rect x="-50" y="-50" width="400" height="400" fill="white" />
          <path d={FLAP_V} fill="none" stroke="black" strokeWidth="9" strokeLinecap="round" />
          <ellipse cx="94" cy="146" rx="11" ry="15" fill="black" />
          <ellipse cx="146" cy="146" rx="11" ry="15" fill="black" />
          <rect
            x="162"
            y="68"
            width="24"
            height="30"
            rx="2"
            fill="black"
            transform="rotate(8 174 83)"
          />
        </mask>
      </defs>
      <path d={BODY} fill={ink} mask="url(#k)" />
    </>
  );
}

type Box = { x?: number; y?: number; width?: number; height?: number };

function Figure({ theme, lod, ...box }: Box & { theme: Theme; lod: Lod }) {
  return (
    <PochiStill pose="idle" theme={theme} lod={lod} viewBox={MARK_VB} overflow="visible" {...box} />
  );
}

const markColor = (theme: Theme, lod: Lod = "std") =>
  svgFile(
    <Doc viewBox={MARK_VB}>
      <Figure theme={theme} lod={lod} x={MARK.x} y={MARK.y} width={MARK.w} height={MARK.h} />
    </Doc>,
  );

const markMono = (ink: string, viewBox = MARK_VB) =>
  svgFile(
    <Doc viewBox={viewBox}>
      <Silhouette ink={ink} />
    </Doc>,
  );

const wordmark = (ink: string) =>
  svgFile(
    <Doc viewBox={WORDMARK.box.join(" ")}>
      <Name ink={ink} />
    </Doc>,
  );

type LogoVariant = Theme | "mono-black" | "mono-white";

const LOGO_INK: Record<LogoVariant, string> = {
  ...INK,
  "mono-black": "black",
  "mono-white": "white",
};

const logo = (variant: LogoVariant) => {
  const [x, y, w, h] = WORDMARK.box;
  const s = (h / MARK.h) * 1.05;
  const nameAt = MARK.w * s + 40;
  const ink = LOGO_INK[variant];
  return svgFile(
    <Doc viewBox={`0 0 ${(nameAt + w).toFixed(1)} ${(h + 8).toFixed(1)}`}>
      <g transform={`scale(${s.toFixed(4)}) translate(${-MARK.x} ${-MARK.y})`}>
        {variant === "light" || variant === "dark" ? (
          <Figure theme={variant} lod="std" x={MARK.x} y={MARK.y} width={MARK.w} height={MARK.h} />
        ) : (
          <Silhouette ink={ink} />
        )}
      </g>
      <g transform={`translate(${(nameAt - x).toFixed(1)} ${(4 - y).toFixed(1)})`}>
        <Name ink={ink} />
      </g>
    </Doc>,
  );
};

type StageOptions = {
  size: number;
  inset: number;
  radius: number;
  scale: number;
  floorAt: number;
  lod: Lod;
  drop?: boolean;
  light?: boolean;
};

const stage = (o: StageOptions) => {
  const box = o.size - o.inset * 2;
  const width = box * o.scale;
  const height = width * (MARK.h / MARK.w);
  const floor = o.inset + box * o.floorAt;
  return svgFile(
    <Doc viewBox={`0 0 ${o.size} ${o.size}`}>
      <defs>
        <clipPath id="sq">
          <rect x={o.inset} y={o.inset} width={box} height={box} rx={o.radius} />
        </clipPath>
        {o.drop ? (
          <filter id="dr" x="-10%" y="-10%" width="120%" height="130%">
            <feDropShadow
              dx="0"
              dy={o.size * 0.01}
              stdDeviation={o.size * 0.012}
              floodColor="black"
              floodOpacity=".28"
            />
          </filter>
        ) : null}
      </defs>
      <rect
        x={o.inset}
        y={o.inset}
        width={box}
        height={box}
        rx={o.radius}
        fill={BRAND.wall.$value}
        filter={o.drop ? "url(#dr)" : undefined}
      />
      <g clipPath="url(#sq)">
        {o.light ? (
          <path
            d={`M${o.inset + box * 0.12},${o.inset} h${box * 0.3} l${box * 0.28},${box * o.floorAt} h${-box * 0.3}z`}
            fill={BRAND.windowLight.$value}
          />
        ) : null}
        <rect x={o.inset} y={floor} width={box} height={box} fill={BRAND.floor.$value} />
        <rect
          x={o.inset}
          y={floor}
          width={box}
          height={box * 0.012 + 1}
          fill={BRAND.floorLip.$value}
        />
        <Figure
          theme="light"
          lod={o.lod}
          x={o.inset + (box - width) / 2}
          y={floor - height + box * 0.06}
          width={width}
          height={height}
        />
      </g>
    </Doc>,
  );
};

const favicon = () =>
  svgFile(
    <Doc viewBox="0 0 64 64">
      <style>
        {
          "@media (prefers-color-scheme: dark){.l{display:none}}@media (prefers-color-scheme: light){.d{display:none}}"
        }
      </style>
      <g className="l">
        <Figure theme="light" lod="mini" width={64} height={64} />
      </g>
      <g className="d">
        <Figure theme="dark" lod="mini" width={64} height={64} />
      </g>
    </Doc>,
  );

const trayGlyph = (ink: string) => markMono(ink, TRAY_VB);

export { BACKGROUND, BRAND, favicon, INK, logo, markColor, markMono, stage, trayGlyph, wordmark };
