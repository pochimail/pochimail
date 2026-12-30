import { Deckle } from "@pochimail/ui/components/masthead";
import { Parcel, Tag, Thread } from "@pochimail/ui/illustrations/linked-objects";
import {
  Box,
  Envelope,
  Folder,
  Ledger,
  Letter,
  Mat,
  Plane,
  Postmark,
  Stage,
} from "@pochimail/ui/illustrations/objects";
import {
  Cabinet,
  Door,
  Key,
  Mailbox,
  Pigeonholes,
  Plant,
  StampTool,
  WindowLight,
} from "@pochimail/ui/illustrations/objects-room";
import { Pochi } from "@pochimail/ui/illustrations/pochi";
import { type ReactNode, useId } from "react";

const ROOMS = ["overview", "cleanup", "setup", "documents", "activity", "linked"] as const;

/* The wall and floor run through the colours of the app's rooms, left to right. */
export function Paint({ tone }: { readonly tone: "wall" | "far" }) {
  const id = `paint-${useId().replace(/[^\w-]/g, "")}`;
  return (
    <svg aria-hidden="true" className={`paint paint-${tone}`} preserveAspectRatio="none">
      <defs>
        <linearGradient id={id}>
          {ROOMS.map((u, i) => (
            <stop key={u} data-u={u} offset={0.07 + i * 0.172} />
          ))}
        </linearGradient>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${id})`} />
    </svg>
  );
}

export function Wall({ children }: { readonly children: ReactNode }) {
  return (
    <div className="wall">
      <Paint tone="wall" />
      {children}
      <Deckle className="-mb-px" />
    </div>
  );
}

const GRID = { x: 94, y: 170, cols: 5, rows: 4, cell: 30 };
/* the empty cubbies that fill as email is sorted: same grid as Pigeonholes */
const EMPTY = Array.from({ length: GRID.rows * GRID.cols }, (_, i) => ({
  r: Math.floor(i / GRID.cols),
  c: i % GRID.cols,
}))
  .filter(({ r, c }) => (r * 7 + c * 3) % 5 >= 3)
  .slice(0, 6);

const BOX = { viewBox: "0 0 260 180", preserveAspectRatio: "xMidYMax meet" } as const;

const DRAWINGS = {
  waiting: (
    <Stage u="overview" {...BOX}>
      <WindowLight x={26} y={0} w={62} h={170} skew={34} />
      <Door x={130} y={170} w={94} h={154} />
      <Mat x={104} y={178} w={120} />
      <Envelope x={118} y={158} w={42} h={27} r={-9} />
      <Envelope x={196} y={164} w={40} h={25} r={8} stamp={false} />
      <clipPath id="below-slot">
        <rect x="100" y="90" width="160" height="100" />
      </clipPath>
      <g clipPath="url(#below-slot)">
        <g data-part="mail">
          <Envelope x={156} y={151} w={42} h={27} r={4} />
        </g>
      </g>
    </Stage>
  ),
  cleanup: (
    <Stage u="cleanup" {...BOX}>
      <WindowLight x={20} y={0} w={60} h={170} skew={34} />
      <Pigeonholes {...GRID} />
      {EMPTY.map(({ r, c }) => (
        <g key={`${r}${c}`} data-part="filed">
          <Envelope
            x={GRID.x + 6 + c * GRID.cell}
            y={GRID.y - GRID.rows * GRID.cell + 13 + r * GRID.cell}
            w={19}
            h={14}
          />
        </g>
      ))}
    </Stage>
  ),
  unsubscribe: (
    <Stage u="setup" {...BOX}>
      <WindowLight x={24} y={0} w={60} h={170} skew={34} />
      <Plant x={212} y={170} />
      <Mailbox x={128} y={171} s={1.12} />
      <g data-part="plane">
        <Plane x={150} y={66} s={0.9} r={-14} />
      </g>
    </Stage>
  ),
  documents: (
    <Stage u="documents" {...BOX}>
      <WindowLight x={24} y={0} w={60} h={170} skew={34} />
      <Folder x={90} y={170} w={66} h={48} />
      <Cabinet x={174} y={170} w={66} h={142} />
      <g data-part="drawer">
        <rect x="181" y="36" width="52" height="35" rx="2" fill="var(--u-accent)" />
        <rect x="181" y="36" width="52" height="35" rx="2" fill="var(--paper-lit)" opacity=".3" />
        <rect x="197" y="46" width="20" height="5" rx="2.5" fill="var(--metal-shade)" />
        <rect x="199" y="56" width="16" height="9" fill="var(--paper)" />
      </g>
      <g data-part="doc">
        <Letter x={104} y={94} w={30} h={38} />
      </g>
    </Stage>
  ),
  undo: (
    <Stage u="activity" {...BOX}>
      <WindowLight x={22} y={0} w={60} h={170} skew={34} />
      <Ledger x={96} y={170} w={138} />
      <g data-part="mark">
        <Postmark x={188} y={96} r={17} />
      </g>
      <g data-part="stamp">
        <StampTool x={160} y={126} s={1} />
      </g>
    </Stage>
  ),
  connections: (
    <Stage u="linked" {...BOX}>
      <WindowLight x={24} y={0} w={60} h={170} skew={34} />
      <Box x={118} y={24} w={112} h={12} d={6} base="var(--kraft)" />
      <Thread d="M136,36 v16 M175,36 v36 M214,36 v12" />
      <Key x={136} y={60} r={90} />
      <Tag x={164} y={82} r={-5} />
      <Key x={214} y={56} r={90} />
      <Parcel x={166} y={170} />
      <g data-part="mail">
        <Envelope x={106} y={146} w={46} h={30} r={-5} />
      </g>
    </Stage>
  ),
} as const;

export type Job = keyof typeof DRAWINGS;
export const JOBS = Object.keys(DRAWINGS) as readonly Job[];

/* The drawings in a row, with Pochi walking between them. */
export function Tour() {
  return (
    <div className="stage" aria-hidden="true">
      <Paint tone="far" />
      {JOBS.map((job) => (
        <div key={job} className="art" data-job={job}>
          {DRAWINGS[job]}
        </div>
      ))}
      <div className="pochi">
        <Pochi pose="idle" />
      </div>
    </div>
  );
}

/* One drawing with Pochi beside it, standing still. */
export function Still({ job }: { readonly job: Job }) {
  return (
    <div className="still" aria-hidden="true" data-animated="false">
      <Paint tone="far" />
      <Pochi pose="idle" className="still-pochi" />
      {DRAWINGS[job]}
    </div>
  );
}
