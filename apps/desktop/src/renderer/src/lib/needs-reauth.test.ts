import { QueryClient } from "@tanstack/react-query";
import { describe, expect, it } from "vitest";
import { recordAccountEvent } from "./needs-reauth.tsx";
import { queryKeys } from "./query/keys.ts";
import type { AccountEvent } from "./query/worker-events.ts";

const after = (...events: AccountEvent[]) => {
  const queryClient = new QueryClient();
  for (const event of events) recordAccountEvent(queryClient, event);
  return queryClient.getQueryData(queryKeys.needsReauth());
};

describe("accounts that need a reconnect", () => {
  // Guards: reconnecting one account clearing every account.
  it("keeps the other account flagged", () => {
    expect(
      after(
        { type: "NeedsReauth", accountId: "a", provider: "Gmail", reason: "auth-expired" },
        { type: "NeedsReauth", accountId: "b", provider: "Outlook", reason: "auth-expired" },
        { type: "Reconnected", accountId: "a" },
      ),
    ).toEqual([{ accountId: "b", provider: "Outlook", reason: "auth-expired" }]);
  });

  // Guards: a Reconnect for an account that no longer exists.
  it("drops a removed account", () => {
    expect(
      after(
        { type: "NeedsReauth", accountId: "a", provider: "Gmail", reason: "auth-expired" },
        { type: "AccountRemoved", accountId: "a" },
      ),
    ).toEqual([]);
  });
});
