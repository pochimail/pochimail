// @vitest-environment jsdom

import { t } from "@pochimail/ui/i18n/format.ts";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PageSay } from "#renderer/lib/page-say.tsx";
import { needsReconnectState } from "./required-states.ts";

afterEach(cleanup);

describe("required states (brief §6)", () => {
  // Guards: a silent or unnamed state, a dead end, or an action that does nothing.
  it("account needs reconnecting: is announced, named, and both its actions fire", async () => {
    const onReconnect = vi.fn();
    const onRemove = vi.fn();
    const lost = { name: "me@example.com", provider: "gmail", onReconnect, onRemove };
    render(<PageSay state={needsReconnectState(lost, t)} />);

    expect(screen.getByRole("status").textContent).toContain(
      "me@example.com signed out, so I can’t read it.",
    );
    expect(screen.getAllByRole("button")).toHaveLength(2);
    await userEvent.click(screen.getByRole("button", { name: "Reconnect Gmail" }));
    await userEvent.click(screen.getByRole("button", { name: "Remove account" }));
    expect(onReconnect).toHaveBeenCalledOnce();
    expect(onRemove).toHaveBeenCalledOnce();
  });
});
