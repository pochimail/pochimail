// Guards: sender names that could not be read said as offline when online, or the reverse.

import { type DomainError, Offline, ProviderFailed } from "@pochimail/kernel/errors";
import { WorkspaceId } from "@pochimail/kernel/ids";
import { err, ok, unwrap } from "@pochimail/kernel/result";
import { expect, it } from "vitest";
import { createReviewProcedures } from "./review-procedures.ts";

type Deps = Parameters<typeof createReviewProcedures>[0];
const accountId = "acc_00000000-0000-4000-8000-000000000001";

it.each<[DomainError, string]>([
  [new Offline(), "offline"],
  [new ProviderFailed(), "failed"],
])("answers %s as %s", async (error, status) => {
  const procedures = createReviewProcedures({
    workspaceId: unwrap(WorkspaceId("wsp_00000000-0000-4000-8000-000000000001")),
    uow: { reads: { accounts: { get: async () => ok({}) } } },
    displayFor: () => ({ fetchDisplayFields: async () => err(error) }),
  } as unknown as Deps);
  expect(await procedures["review.senderNames"]?.({ accountId, messageIds: [] })).toEqual({
    status,
  });
});
