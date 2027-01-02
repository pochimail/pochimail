// Guards: a signed-out Yahoo Mail or iCloud Mail account asked back as a bare address, or another one renamed.

import { WorkspaceId } from "@pochimail/kernel/ids";
import { ok, unwrap } from "@pochimail/kernel/result";
import { registrationOf } from "@pochimail/providers/registry";
import { expect, it } from "vitest";
import { registrationIdOf } from "#providers/adapters.ts";
import { createHandlers } from "./handlers.ts";

type Deps = Parameters<typeof createHandlers>[0];
const workspaceId = unwrap(WorkspaceId("wsp_00000000-0000-4000-8000-000000000001"));

it.each([
  ["owner@yahoo.com", "Yahoo Mail"],
  ["owner@me.com", "iCloud Mail"],
  ["owner@example.com", "owner@example.com"],
])("asks to reconnect %s as %s", async (address, name) => {
  let signOut: ((event: unknown) => Promise<void>) | undefined;
  const handlers = createHandlers({
    workspaceId,
    listAccounts: { execute: async () => ok([{ id: "a1", provider: "imap", address }]) },
    registrationIdOf,
    accountNameOf: (id: string) => registrationOf(id).accountName,
    lacksMailAccess: () => false,
    events: {
      subscribe: (_type: string, handler: (event: unknown) => Promise<void>) => {
        signOut = handler;
      },
    },
  } as unknown as Deps);
  await signOut?.({ payload: { accountId: "a1", state: "needs_reauth" } });
  expect(await handlers.procedures["app.state"]?.(undefined)).toMatchObject({
    needsReauth: [{ accountId: "a1", provider: name, reason: "auth-expired" }],
  });
});
