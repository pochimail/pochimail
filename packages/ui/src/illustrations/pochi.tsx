// SPDX-FileCopyrightText: the Pochimail project
// SPDX-License-Identifier: CC-BY-NC-ND-4.0
// Pochi artwork: not covered by the AGPL-3.0. See TRADEMARKS.md and packages/ui/src/assets/brand/LICENSE.

import { cn } from "@pochimail/ui/lib/utils";
import { color } from "@pochimail/ui/tokens.json";
import * as React from "react";
import { Face, Props } from "./pochi-face";
import {
  at,
  Body,
  Defs,
  type Felt,
  Hands,
  type LayerProps,
  OpenFlap,
  type PoseRow,
  Stamp,
} from "./pochi-layers";

const POSES = {
  idle: { eyes: [0, 0] },
  reading: { eyes: [0, 4], show: ["glasses"] },
  happy: {
    eyes: [0, 0],
    face: "happy",
    flap: 0.82,
    hands: ["translate(-6px,-40px) rotate(-30deg)", "translate(6px,-40px) rotate(30deg)"],
  },
  sleepy: { eyes: [0, 1], lid: 0.62, tilt: "rotate(-4deg) translateY(2px)", flap: 1.05 },
  lean: {
    eyes: [7, 2],
    tilt: "rotate(8deg)",
    hands: ["none", "translate(14px,-12px) rotate(-24deg)"],
  },
  signedout: { eyes: [6, 4], show: ["nostamp", "key"], hands: ["none", "translate(-4px,4px)"] },
  offline: { eyes: [5, -5], lid: 0.3, show: ["cloud"] },
  docs: {
    eyes: [-2, -5],
    flap: 0,
    open: 1,
    letter: 0,
    hands: ["translate(6px,-30px) rotate(-20deg)", "translate(-6px,-30px) rotate(20deg)"],
  },
} as const satisfies Record<string, PoseRow>;

type PochiPose = keyof typeof POSES;

type Token = Readonly<{ $value: string }>;
type FeltTokens = Readonly<
  Record<
    | "feltLit"
    | "felt"
    | "feltShade"
    | "feltSeam"
    | "feltEye"
    | "objInk"
    | "stampPaper"
    | "paper"
    | "paperShade"
    | "metal"
    | "shadowInk",
    Token
  >
>;

const bake = (t: FeltTokens, rim: Token, stamp: Token): Felt => ({
  lit: t.feltLit.$value,
  base: t.felt.$value,
  shade: t.feltShade.$value,
  seam: t.feltSeam.$value,
  eye: t.feltEye.$value,
  glint: t.stampPaper.$value,
  rim: rim.$value,
  ink: t.objInk.$value,
  stamp: stamp.$value,
  stampPaper: t.stampPaper.$value,
  paper: t.paper.$value,
  paperShade: t.paperShade.$value,
  metal: t.metal.$value,
  shadow: t.shadowInk.$value,
});

const FELT_HEX = {
  light: bake(color.light, color.light.feltRim, color.type.notification.light),
  dark: bake(color.dark, color.dark.mascotRim, color.type.notification.dark),
} as const;

const FELT_VAR: Felt = {
  lit: "var(--felt-lit)",
  base: "var(--felt)",
  shade: "var(--felt-shade)",
  seam: "var(--felt-seam)",
  eye: "var(--felt-eye)",
  glint: "var(--stamp-paper)",
  rim: "var(--felt-rim)",
  ink: "var(--obj-ink)",
  stamp: "var(--stamp)",
  stampPaper: "var(--stamp-paper)",
  paper: "var(--paper)",
  paperShade: "var(--paper-shade)",
  metal: "var(--metal)",
  shadow: "var(--shadow-ink)",
};

const POCHI_ASPECT = "268 / 256";

type Lod = "mini" | "std";

type FigureProps = Omit<React.ComponentProps<"svg">, "children"> & {
  pose: PochiPose;
  c: Felt;
  lod: Lod;
  edge: number;
  baked: boolean;
  bodyClassName?: string | undefined;
};

function Figure({ pose, c, lod, edge, baked, bodyClassName, className, ...props }: FigureProps) {
  const row: PoseRow = POSES[pose];
  const layer: LayerProps = {
    c,
    row,
    mini: lod === "mini",
    id: `p${React.useId().replace(/[^\w-]/g, "")}`,
  };
  return (
    <svg
      viewBox="-14 -40 268 256"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      data-pose={pose}
      className={cn("block h-auto w-full overflow-visible", className)}
      {...props}
    >
      <Defs id={layer.id} />
      <ellipse
        data-layer="shadow"
        cx="120"
        cy="204"
        rx="80"
        ry="7"
        fill={c.shadow}
        filter={`url(#${layer.id}-ground)`}
      />
      <g
        data-layer="all"
        style={at(
          120,
          204,
          baked ? (row.tilt ?? "none") : `var(--pochi-tilt, ${row.tilt ?? "none"})`,
        )}
      >
        <g
          data-slot="pochi-body"
          className={bodyClassName}
          style={{ transformBox: "view-box", transformOrigin: "120px 204px" }}
        >
          <Hands {...layer} />
          <OpenFlap {...layer} />
          <Body {...layer} edge={edge} />
          <Stamp {...layer} />
          <Face {...layer} />
          <Props {...layer} />
        </g>
      </g>
    </svg>
  );
}

type PochiProps = Omit<FigureProps, "c" | "lod" | "edge" | "baked"> & { lod?: Lod };

function Pochi({ lod = "std", ...props }: PochiProps) {
  return <Figure data-slot="pochi" c={FELT_VAR} lod={lod} edge={2.5} baked={false} {...props} />;
}

type PochiStillProps = Omit<FigureProps, "c" | "lod" | "edge" | "baked" | "bodyClassName"> & {
  theme: keyof typeof FELT_HEX;
  lod?: Lod;
};

function PochiStill({ theme, lod = "mini", ...props }: PochiStillProps) {
  return (
    <Figure
      data-slot="pochi-still"
      c={FELT_HEX[theme]}
      lod={lod}
      baked
      edge={theme === "light" && lod === "mini" ? 5 : 2.5}
      {...props}
    />
  );
}

export {
  FELT_HEX,
  POCHI_ASPECT,
  POSES,
  Pochi,
  type PochiPose,
  type PochiProps,
  PochiStill,
  type PochiStillProps,
};
