// Guards: a sync step that crashes leaving no trace of why.

import { createCancelSource } from "@pochimail/kernel/common";
import type { AccountId, WorkspaceId } from "@pochimail/kernel/ids";
import { ok } from "@pochimail/kernel/result";
import { SyncRunner } from "@pochimail/workflows/use-cases/sync-runner";
import { expect, it, vi } from "vitest";

type Deps = ConstructorParameters<typeof SyncRunner>[0];
type Step = "account" | "sync" | "classify" | "pastMail";

it.each<Step>(["account", "sync", "classify", "pastMail"])(
  "reports a crash of %s",
  async (step) => {
    const crash = new TypeError("broken");
    const at = (name: Step) => async () => {
      if (name === step) throw crash;
      return ok({ status: "completed", stored: 0, classified: 0, restarted: false });
    };
    const onCrash = vi.fn();
    const runner = new SyncRunner({
      workspaceId: "ws-a" as WorkspaceId,
      clock: { now: () => new Date(0) },
      uow: {
        reads: {
          accounts: {
            get: async () => {
              await at("account")();
              return ok({ id: "acc-1" });
            },
          },
          cursors: { get: async () => ok("done") },
        },
      },
      scans: { busy: () => false },
      syncFor: () => ({ execute: at("sync") }),
      classifyFor: () => ({ execute: at("classify") }),
      flaggedFor: () => ({ execute: async () => ok(undefined) }),
      stateFor: () => ({ execute: async () => ok(undefined) }),
      pastFor: () => ({ execute: at("pastMail") }),
      resortFor: () => ({ execute: async () => ok(undefined) }),
      flush: async () => {},
      onPastError: () => {},
      onCrash,
    } as unknown as Deps);
    await runner.run("acc-1" as AccountId, createCancelSource().signal);
    await runner.idle();
    expect(onCrash.mock.calls).toEqual([[crash]]);
  },
);
