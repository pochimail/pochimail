// @vitest-environment jsdom
// Guards: a blank window when the key cannot be produced, or a screen where nothing is wrong.

import { I18nProvider } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createAppQueryClient } from "#renderer/lib/query/client.ts";
import type { StorageStatus } from "#shared/storage-calls.ts";
import { BlockedStep } from "./blocked-step.tsx";

afterEach(cleanup);

const show = (status: StorageStatus | Error) => {
  const storage = {
    status: vi.fn(async () => {
      if (status instanceof Error) throw status;
      return status;
    }),
    restart: vi.fn(async () => {}),
  };
  render(
    <QueryClientProvider client={createAppQueryClient()}>
      <I18nProvider locale="en">
        <BlockedStep storage={storage} />
      </I18nProvider>
    </QueryClientProvider>,
  );
  return storage;
};

describe("blocked storage screen", () => {
  it("renders nothing when the data opens", async () => {
    const storage = show("ready");
    await waitFor(() => expect(storage.status).toHaveBeenCalled());
    expect(document.body.textContent).toBe("");
  });

  it.each([
    ["main reports the key cannot be produced", "blocked" as const],
    ["main cannot be asked at all", new Error("ipc failed")],
  ])("explains what to do when %s", async (_, status) => {
    show(status);
    expect(await screen.findByText("Pochimail can’t open its data right now")).toBeTruthy();
    expect(screen.queryByText(/delete/i)).toBeNull();
  });

  // Guards: a "Try again" that only re-reads the same cached answer, since the key is read once per process.
  it("restarts the app on Try again", async () => {
    const storage = show("blocked");
    await userEvent.click(await screen.findByRole("button", { name: "Try again" }));
    expect(storage.restart).toHaveBeenCalledTimes(1);
  });
});
