import { cn } from "@pochimail/ui/lib/utils";
import type * as React from "react";
import { CalendarPage, Parcel, Tag, Thread } from "./linked-objects";
import { Envelope, Folder, Ledger, Plane, Shadow, Stage, type StageProps, Tray } from "./objects";
import { Cabinet, Door, Key, Mailbox, Pigeonholes, Sack, Scale, StampTool } from "./objects-room";
import type { Universe } from "./tones";

type IconDrawing = { u: Universe; viewBox: string; draw: React.ReactNode };

const OBJECT_ICONS = {
  tray: { u: "overview", viewBox: "0 0 110 84", draw: <Tray x={10} y={70} w={80} /> },
  trayFull: {
    u: "overview",
    viewBox: "0 0 110 84",
    draw: <Tray x={10} y={70} w={80} letters={3} />,
  },
  envelope: {
    u: "overview",
    viewBox: "0 0 110 84",
    draw: (
      <>
        <Shadow x={52} y={64} w={34} h={5} />
        <Envelope x={20} y={30} w={66} h={42} />
      </>
    ),
  },
  door: {
    u: "overview",
    viewBox: "0 0 110 90",
    draw: (
      <>
        <Door x={30} y={84} w={52} h={80} />
        <Envelope x={46} y={76} w={30} h={18} r={-6} />
      </>
    ),
  },
  pigeonholes: {
    u: "cleanup",
    viewBox: "0 0 110 90",
    draw: <Pigeonholes x={14} y={80} cols={3} rows={2} cell={26} />,
  },
  sack: { u: "cleanup", viewBox: "0 0 110 90", draw: <Sack x={26} y={80} s={0.85} /> },
  folder: { u: "documents", viewBox: "0 0 110 90", draw: <Folder x={18} y={78} w={70} h={50} /> },
  cabinet: {
    u: "documents",
    viewBox: "0 0 110 90",
    draw: <Cabinet x={30} y={84} w={48} h={76} />,
  },
  ledger: { u: "activity", viewBox: "0 0 110 84", draw: <Ledger x={12} y={72} w={86} /> },
  stamp: { u: "activity", viewBox: "0 0 110 84", draw: <StampTool x={30} y={76} /> },
  key: {
    u: "linked",
    viewBox: "0 0 110 84",
    draw: (
      <>
        <Shadow x={56} y={72} w={36} h={5} />
        <Tag x={66} y={40} r={8} />
        <Thread d="M32,30 C44,8 72,10 77,29" />
        <Key x={32} y={42} s={1.2} r={50} />
      </>
    ),
  },
  calendar: { u: "linked", viewBox: "0 0 110 84", draw: <CalendarPage x={24} y={76} /> },
  parcel: { u: "linked", viewBox: "0 0 110 84", draw: <Parcel x={20} y={74} h={42} /> },
  mailbox: { u: "setup", viewBox: "0 0 110 90", draw: <Mailbox x={28} y={84} s={0.62} /> },
  plane: { u: "setup", viewBox: "0 0 110 84", draw: <Plane x={26} y={48} s={1.4} r={-14} /> },
  scale: { u: "settings", viewBox: "0 0 110 90", draw: <Scale x={20} y={84} /> },
} satisfies Record<string, IconDrawing>;

type ObjectName = keyof typeof OBJECT_ICONS;

const objectWorld = (name: ObjectName): Universe => OBJECT_ICONS[name].u;

type ObjectIconProps = Omit<StageProps, "u" | "viewBox" | "children"> & { name: ObjectName };

function ObjectIcon({ name, className, ...props }: ObjectIconProps) {
  const { u, viewBox, draw } = OBJECT_ICONS[name];
  return (
    <Stage
      data-slot="object-icon"
      u={u}
      viewBox={viewBox}
      className={cn("w-14", className)}
      {...props}
    >
      {draw}
    </Stage>
  );
}

export { ObjectIcon, type ObjectIconProps, type ObjectName, objectWorld };
