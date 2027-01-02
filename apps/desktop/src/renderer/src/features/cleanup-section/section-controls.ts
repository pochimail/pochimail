import { createContext, use } from "react";
import type { CleanupType } from "#renderer/lib/cleanup-types.ts";
import type { Decision, SectionRow } from "./section-plan.ts";

/** What a sender of a move can have done to it, and which one is focused, open or being asked. */
export interface SectionControls {
  readonly type: CleanupType;
  readonly decisionOf: (row: SectionRow) => Decision | null;
  readonly decide: (row: SectionRow, decision: Decision | null) => void;
  readonly onPick: (row: SectionRow) => void;
  readonly acts: (row: SectionRow) => readonly Decision[];
  readonly onChoose: (row: SectionRow, decision: Decision) => void;
  readonly actOpen: string | null;
  readonly onActOpen: (key: string | null) => void;
  readonly onOpen: (row: SectionRow) => void;
  readonly focused: string | null;
  readonly opened: string | null;
  readonly confirming: string | null;
  readonly onConfirm: (row: SectionRow) => void;
  readonly onCancel: () => void;
  /** The sender is no longer in this move: moved elsewhere or labelled. */
  readonly onLeft: (row: SectionRow) => void;
}

/** For the rows of a move, its sender panel and the panel's menus. */
export const SectionControlsContext = createContext<SectionControls | undefined>(undefined);

export function useSectionControls(): SectionControls {
  const controls = use(SectionControlsContext);
  if (controls === undefined) throw new Error("No SectionControls above this sender");
  return controls;
}
