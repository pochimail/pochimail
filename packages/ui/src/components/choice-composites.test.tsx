import { EmptyState } from "@pochimail/ui/components/empty-state";
import { Toaster } from "@pochimail/ui/components/sonner";
import { t } from "@pochimail/ui/i18n/format.ts";
import { once } from "@pochimail/ui/lib/once";
import { act, configure, getConfig, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

describe("empty state", () => {
  // Guards: an empty or error state that is a dead end, or that offers two competing primary actions.
  it("always renders exactly one primary action, secondary stays quiet", async () => {
    const onAction = vi.fn();
    const { rerender } = render(
      <EmptyState
        object="pigeonholes"
        title="Nothing to clean here"
        action={{ label: "Back to overview", onClick: onAction }}
      />,
    );
    expect(screen.getAllByRole("button")).toHaveLength(1);
    await userEvent.click(screen.getByRole("button", { name: "Back to overview" }));
    expect(onAction).toHaveBeenCalledTimes(1);

    rerender(
      <EmptyState
        object="mailbox"
        title="I lost access to your Gmail"
        action={{ label: "Reconnect", onClick: onAction }}
        secondaryAction={{ label: "Remove account", onClick: vi.fn() }}
      />,
    );
    const buttons = screen.getAllByRole("button");
    expect(buttons).toHaveLength(2);
    const primary = buttons.filter((b) => b.className.includes("bg-primary"));
    expect(primary).toHaveLength(1);
    expect(primary[0]?.textContent).toBe("Reconnect");
  });

  // Guards: a second h1 per screen (brief §6) or a title that is not a heading.
  it("titles itself with an h2", () => {
    render(
      <EmptyState
        object="plane"
        title="You’re offline"
        action={{ label: "Got it", onClick: vi.fn() }}
      />,
    );
    expect(screen.getByRole("heading", { level: 2, name: "You’re offline" })).toBeTruthy();
    expect(screen.queryByRole("heading", { level: 1 })).toBeNull();
  });

  // Guards: Pochi back in an empty state, or an object drawn in another section's colours.
  it("shows its object in the object's world, never Pochi", () => {
    render(<EmptyState object="ledger" title="Nothing done yet" />);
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
