// Guards: a second save, or a save that storage failed, answered as something else.

import { StorageError } from "@pochimail/kernel/errors";
import { WorkspaceId } from "@pochimail/kernel/ids";
import { err, unwrap } from "@pochimail/kernel/result";
import { expect, it } from "vitest";
import { composeDocumentProcedures } from "./document-procedures.ts";

type Deps = Parameters<typeof composeDocumentProcedures>[0];

it("answers busy while a save runs, and failed when storage fails", async () => {
  let fail = () => {};
  const files = new Promise((resolve) => {
    fail = () => resolve(err(new StorageError()));
  });
  const procedures = composeDocumentProcedures({
    workspaceId: unwrap(WorkspaceId("wsp_00000000-0000-4000-8000-000000000001")),
    adapters: { documents: { catalog: { files: () => files } } },
    bus: { subscribe: () => () => {} },
  } as unknown as Deps);
  const first = procedures?.["documents.save"]?.({ accountIds: [] });
  expect(await procedures?.["documents.save"]?.({ accountIds: [] })).toEqual({ status: "busy" });
  fail();
  expect(await first).toEqual({ status: "failed" });
});
