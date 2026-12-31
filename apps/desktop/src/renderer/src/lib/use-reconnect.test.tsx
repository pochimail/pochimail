// @vitest-environment jsdom

import { Toaster, toast } from "@pochimail/ui/components/sonner";
import { I18nProvider } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { createRpcClient } from "#shared/ipc/client.ts";
import type { OutputOf } from "#shared/ipc/contract.ts";
import { serveRpc } from "#shared/ipc/server.ts";
import { fromDomPort } from "#shared/ipc/transport.ts";
import { silentLogger } from "#test-support/silent-logger.ts";
import { useReconnect } from "./needs-reauth.tsx";
import { WorkerClientProvider } from "./worker-context.tsx";

afterEach(() => {
  toast.dismiss();
  cleanup();
});

type Outcome = OutputOf<"accounts.reconnect">;

function Reconnect() {
  const reconnect = useReconnect();
  return (
    <button type="button" onClick={() => void reconnect("a1")}>
      go
    </button>
  );
}

const setup = (answer: () => Promise<Outcome> | Outcome) => {
  const { port1, port2 } = new MessageChannel();
  port1.start();
  port2.start();
  serveRpc(fromDomPort(port2), silentLogger, {
    procedures: { "accounts.reconnect": answer },
    subscriptions: {},
  });
  render(
    <I18nProvider locale="en">
      <WorkerClientProvider client={createRpcClient(fromDomPort(port1))}>
        <Reconnect />
      </WorkerClientProvider>
      <Toaster />
    </I18nProvider>,
  );
  return async () => userEvent.click(await screen.findByRole("button", { name: "go" }));
};

const CANCELLED = "Sign-in was cancelled. Nothing was connected.";

describe("a reconnect that did not happen", () => {
  // Guards: an administrator's refusal reading as a passing failure, so that people only retry.
  it("says an administrator must approve", async () => {
    const go = setup(() => ({ status: "failed", reason: "admin-approval" }));
    await go();
    expect(await screen.findByText(/admin must approve Pochimail/)).toBeDefined();
  });

  // Guards: a cancelled sign-in that says nothing, or offers no way back.
  it("says it was cancelled and tries again", async () => {
    let calls = 0;
    const go = setup(() => {
      calls += 1;
      return { status: "cancelled" };
    });
    await go();
    expect(await screen.findByText(CANCELLED)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await waitFor(() => expect(calls).toBe(2));
  });

  // Guards: "cancelled" shown for a sign-in that a newer attempt replaced.
  it("stays quiet about an attempt that a newer one replaced", async () => {
    const answers: ((outcome: Outcome) => void)[] = [];
    const go = setup(() => new Promise<Outcome>((resolve) => answers.push(resolve)));
    await go();
    await go();
    await waitFor(() => expect(answers).toHaveLength(2));
    answers[0]?.({ status: "cancelled" });
    answers[1]?.({ status: "failed", reason: "unknown" });
    expect(await screen.findByText(/I couldn’t reconnect/)).toBeTruthy();
    expect(screen.queryByText(CANCELLED)).toBeNull();
  });
});
