// Guards: a failed connect, reconnect or removal told to the user for the wrong reason.

import { Cancelled, InvalidStateError, NotFound, StorageError } from "@pochimail/kernel/errors";
import { WorkspaceId } from "@pochimail/kernel/ids";
import { err, ok, unwrap } from "@pochimail/kernel/result";
import { expect, it } from "vitest";
import { createAccountProcedures } from "./account-procedures.ts";

type Deps = Parameters<typeof createAccountProcedures>[0];
const workspaceId = unwrap(WorkspaceId("wsp_00000000-0000-4000-8000-000000000001"));
const accountId = "acc_00000000-0000-4000-8000-000000000001";

const proceduresWith = (error: unknown) =>
  createAccountProcedures({
    workspaceId,
    uow: { reads: { accounts: { get: async () => err(error) } } },
    removeAccount: { execute: async () => err(error) },
    connectAccount: { execute: async () => err(error) },
    signInOf: () => ({ signIn: async () => ok({ address: "owner@example.com" }) }),
    stopScans: async () => {},
    forgetTokens: () => {},
  } as unknown as Deps);

it.each([
  [new NotFound("Account"), "not-found"],
  [new StorageError(), "storage-unavailable"],
  [new Cancelled(), "unknown"],
])("says why an account was not removed (%s)", async (error, reason) => {
  const procedures = proceduresWith(error);
  expect(await procedures["accounts.remove"]?.({ accountId })).toEqual({
    status: "failed",
    reason,
  });
});

it.each([
  [new Cancelled(), { status: "cancelled" }],
  [new StorageError(), { status: "failed", reason: "storage-unavailable" }],
  [new InvalidStateError("test"), { status: "failed", reason: "unknown" }],
])("says why an account was not connected (%s)", async (error, outcome) => {
  const procedures = proceduresWith(error);
  expect(await procedures["accounts.connect"]?.({ provider: "gmail" })).toEqual(outcome);
});

it.each([
  [new NotFound("Account"), "not-found"],
  [new StorageError(), "storage-unavailable"],
])("says why an account could not be reconnected (%s)", async (error, reason) => {
  const procedures = proceduresWith(error);
  expect(await procedures["accounts.reconnect"]?.({ accountId })).toEqual({
    status: "failed",
    reason,
  });
});
