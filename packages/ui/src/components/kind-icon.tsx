import { Folder, Shadow, Stage } from "@pochimail/ui/illustrations/objects";
import { cn } from "@pochimail/ui/lib/utils";
import type * as React from "react";

type DocKind = "invoice" | "payslip" | "contract" | "id" | "ticket" | "other";

const sheet = (
  <>
    <Shadow x={52} y={72} w={28} h={5} />
    <rect x="30" y="8" width="44" height="62" rx="2" fill="var(--paper-shade)" />
    <rect x="28" y="6" width="44" height="62" rx="2" fill="var(--paper)" />
  </>
);
const line = { stroke: "var(--paper-shade)", strokeWidth: 3, strokeLinecap: "round" } as const;

const DRAWINGS: Record<DocKind, React.ReactNode> = {
  invoice: (
    <>
      {sheet}
      <rect x="35" y="14" width="18" height="6" rx="1" fill="var(--u-accent)" />
      <path d="M35,28 h22 M62,28 h3 M35,36 h18 M62,36 h3 M35,44 h20 M62,44 h3" {...line} />
      <rect x="47" y="53" width="19" height="8" rx="1" fill="var(--stamp)" />
    </>
  ),
  payslip: (
    <>
      {sheet}
      <rect x="35" y="14" width="30" height="10" rx="1" fill="var(--u-accent)" />
      <path
        d="M35,32 h30 M35,42 h30 M35,52 h30 M35,62 h30 M50,32 v30"
        fill="none"
        {...line}
        strokeWidth={2}
      />
    </>
  ),
  contract: (
    <>
      {sheet}
      <path d="M36,16 h28 M36,24 h28 M36,32 h28 M36,40 h20" {...line} />
      <path
        d="M36,58 c4,-10 8,-8 7,-1 s5,3 9,-4 s2,8 12,3"
        fill="none"
        stroke="var(--obj-ink)"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </>
  ),
  id: (
    <>
      <Shadow x={52} y={66} w={38} h={5} />
      <rect x="14" y="20" width="76" height="46" rx="6" fill="var(--paper-shade)" />
      <rect x="12" y="18" width="76" height="46" rx="6" fill="var(--paper)" />
      <rect x="12" y="24" width="76" height="8" fill="var(--u-accent)" />
      <circle cx="28" cy="43" r="6" fill="var(--kraft)" />
      <path d="M18,58 c1,-10 19,-10 20,0z" fill="var(--kraft)" />
      <path d="M46,42 h32 M46,50 h24 M46,57 h28" {...line} />
    </>
  ),
  ticket: (
    <>
      <Shadow x={52} y={64} w={38} h={5} />
      <path
        d="M10,22 h80 v13 a7,7 0 0 0 0,14 v13 h-80 v-13 a7,7 0 0 0 0,-14z"
        fill="var(--kraft)"
      />
      <path d="M66,24 v36" stroke="var(--paper)" strokeWidth="2" strokeDasharray="4 4" />
      <path
        d="M24,34 h30 M24,43 h22 M24,52 h26"
        stroke="var(--paper)"
        strokeWidth="3.5"
        strokeLinecap="round"
      />
      <circle cx="78" cy="42" r="6" fill="var(--paper)" />
    </>
  ),
  other: <Folder x={16} y={70} w={70} h={50} />,
};

function KindIcon({ kind, className }: { kind: DocKind; className?: string | undefined }) {
  return (
    <Stage u="documents" viewBox="0 0 104 80" className={cn("forced-colors:hidden", className)}>
      {DRAWINGS[kind]}
    </Stage>
  );
}

export { KindIcon };
