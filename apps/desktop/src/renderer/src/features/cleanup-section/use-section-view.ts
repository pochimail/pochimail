import { useLocation } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import type { CleanupType } from "#renderer/lib/cleanup-types.ts";
import { YOUR_CALL } from "#renderer/lib/nav-search.ts";
import { useMoving } from "#renderer/lib/query/review-queries.ts";
import type { SectionControls } from "./section-controls.ts";
import { actsOf, rowKey, type SectionRow } from "./section-plan.ts";
import { FIRST_UNFOLDED, type SectionGroupPages, walkedRows } from "./use-section-groups.ts";
import { useSectionKeys } from "./use-section-keys.ts";
import type { useSectionPlan } from "./use-section-plan.ts";
import { useSendersReady } from "./use-senders-ready.ts";

const latestOf = (rows: readonly SectionRow[], row: SectionRow | null): SectionRow | null =>
  row === null ? null : (rows.find((each) => rowKey(each) === rowKey(row)) ?? row);

const keyedRows = (walked: readonly SectionRow[], covering: SectionRow | null) =>
  covering === null ? walked : [covering];

/** What is unfolded, focused and open in a move's list, and the keys that walk it. */
export function useSectionView(
  type: CleanupType,
  {
    groups,
    loaded,
    shaped,
    listed,
  }: {
    readonly groups: SectionGroupPages;
    readonly loaded: readonly SectionRow[];
    readonly shaped: ReturnType<typeof useSectionPlan>;
    /** Whether the list is on screen, for the keys to act on it. */
    readonly listed: boolean;
  },
) {
  const landing = useLocation({ select: (location) => location.hash === YOUR_CALL });
  const [unfolded, setUnfolded] = useState(() =>
    landing ? new Set([...FIRST_UNFOLDED, "call" as const]) : FIRST_UNFOLDED,
  );
  const [toFocus, setToFocus] = useState(landing);
  const [actOpen, setActOpen] = useState((): string | null => null);
  const [opened, setOpened] = useState((): SectionRow | null => null);
  const senders = useSendersReady(() => {
    shaped.reset();
    setOpened(null);
  });
  const moving = useMoving();
  const locked = moving || senders.preparing;
  const returnTo = useRef<HTMLElement | null>(null);
  const openedNow = latestOf(loaded, opened);
  const keys = useSectionKeys({
    rows: keyedRows(walkedRows(groups, unfolded), openedNow),
    plan: {
      pick: shaped.pick,
      choose: shaped.choose,
      openAct: (row) => setActOpen(rowKey(row)),
      undo: shaped.undo,
    },
    enabled: listed && !locked && actOpen === null,
  });
  // The list stays mounted under a sender, so going back lands on the row that opened it.
  useEffect(() => {
    if (openedNow === null) returnTo.current?.focus();
  }, [openedNow]);
  const firstCall = groups.call.rows[0];
  if (toFocus && firstCall !== undefined) {
    setToFocus(false);
    keys.focus(rowKey(firstCall));
  }
  const close = () => setOpened(null);
  const controls: SectionControls = {
    type,
    decisionOf: shaped.decisionOf,
    decide: shaped.decide,
    onPick: shaped.pick,
    acts: (row) => actsOf(row, type),
    onChoose: shaped.choose,
    actOpen,
    onActOpen: setActOpen,
    onOpen: (row) => {
      returnTo.current = document.activeElement as HTMLElement | null;
      setOpened(row);
      keys.focus(rowKey(row));
    },
    focused: keys.focused,
    opened: opened === null ? null : rowKey(opened),
    confirming: shaped.confirming,
    onConfirm: shaped.confirmProtected,
    onCancel: shaped.cancelProtected,
    onLeft: (row) => {
      shaped.forget(rowKey(row));
      close();
    },
  };
  const working =
    (moving && ("section.pochi.working" as const)) ||
    (senders.preparing && ("section.pochi.preparing" as const)) ||
    undefined;
  return { controls, unfolded, setUnfolded, openedNow, close, working, locked };
}
