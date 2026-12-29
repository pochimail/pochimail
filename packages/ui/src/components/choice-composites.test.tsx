import { EmptyState, EmptyStateTitle } from "@pochimail/ui/components/empty-state";
import { Toaster } from "@pochimail/ui/components/sonner";
import { t } from "@pochimail/ui/i18n/format.ts";
import { once } from "@pochimail/ui/lib/once";
import { act, configure, getConfig, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

describe("empty state", () => {
  // Guards: an empty or error state whose section is not named by its heading, or a second h1 per screen.
  it("is a section named by its h2", () => {
    render(
      <EmptyState object="plane">
        <EmptyStateTitle>You’re offline</EmptyStateTitle>
      </EmptyState>,
    );
    expect(screen.getByRole("region", { name: "You’re offline" })).toBeTruthy();
    expect(screen.getByRole("heading", { level: 2, name: "You’re offline" })).toBeTruthy();
    expect(screen.queryByRole("heading", { level: 1 })).toBeNull();
  });

  // Guards: Pochi back in an empty state, or an object drawn in another section's colours.
  it("shows its object in the object's world, never Pochi", () => {
    render(<EmptyState object="ledger" />);
    const state = document.querySelector("[data-slot=empty-state]");
    expect(state?.getAttribute("data-u")).toBe("activity");
    expect(state?.querySelector("[data-slot=object-icon]")?.getAttribute("aria-hidden")).toBe(
      "true",
    );
    expect(document.querySelector("[data-slot=mascot]")).toBeNull();
  });
});

const flush = () => act(() => vi.advanceTimersByTimeAsync(50));

type ShowUndo = (message: string, undo: () => void) => void;
function UndoHarness({ showRef }: { showRef: { current: ShowUndo } }) {
  showRef.current = (message, undo) => {
    toast(message, {
      duration: 5000,
      action: { label: t("action.undo"), onClick: once(undo) },
    });
  };
  return <Toaster theme="dark" />;
}

describe("undo toast", () => {
  const { asyncWrapper } = getConfig();
  beforeEach(() => configure({ asyncWrapper: (cb) => cb() }));
  afterEach(() => {
    configure({ asyncWrapper });
    vi.useRealTimers();
  });

  // Guards: Undo firing twice (double click while the toast animates out), or the toast sticking past 5s.
  it("fires undo once and auto-dismisses after 5 seconds", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime, delay: null });
    const onUndo = vi.fn();
    const showRef: { current: ShowUndo } = { current: () => {} };
    render(<UndoHarness showRef={showRef} />);
    act(() => {
      showRef.current("24 emails archived", onUndo);
    });
    await flush();
    expect(screen.getByText("24 emails archived")).toBeTruthy();

    await user.dblClick(screen.getByRole("button", { name: t("action.undo") }));
    expect(onUndo).toHaveBeenCalledTimes(1);

    await user.unhover(screen.getByRole("button", { name: t("action.undo") }));
    act(() => {
      showRef.current("Left alone", vi.fn());
    });
    await flush();
    expect(screen.getByText("Left alone")).toBeTruthy();
    act(() => {
      vi.advanceTimersByTime(5000 - 100);
    });
    expect(screen.queryByText("Left alone")).not.toBeNull();
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(screen.queryByText("Left alone")).toBeNull();
  });
});
