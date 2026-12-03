// Guards: an indexing failure reported as "nothing to do", or a Tidy whose lost log entry looks fully done.
import { StorageError } from "@pochimail/kernel/errors";
import type { WorkspaceId } from "@pochimail/kernel/ids";
import { err, ok } from "@pochimail/kernel/result";
import { expect, it } from "vitest";
import { createDocumentLibraryProcedures } from "./document-library-procedures.ts";

const workspaceId = "wsp_00000000-0000-4000-8000-0000000000a1" as WorkspaceId;
const accountId = "acc_00000000-0000-4000-8000-0000000000b1";
const never = async () => {
  throw new Error("not used");
};

const procedures = (over: Record<string, unknown>) =>
  createDocumentLibraryProcedures({
    workspaceId,
    files: { execute: never },
    groups: { execute: never },
    duplicates: { execute: never },
    index: { execute: never },
    tidy: { execute: never },
    recordTidy: async () => true,
    newRun: () => "run-1",
    ...over,
  } as never);

it("throws a storage failure of the backfill instead of answering that nothing was indexed", async () => {
  const p = procedures({ index: { execute: async () => err(new StorageError()) } });
  await expect(p["documents.index"]?.({ accountId })).rejects.toBeInstanceOf(StorageError);
});

it("says so when the files moved but the Activity entry was not written", async () => {
  const tidy = { execute: async () => ok({ moved: 2, messageIds: ["m1"] }) };
  const p = procedures({ tidy, recordTidy: async () => false });
  expect(await p["documents.tidy"]?.(undefined)).toEqual({
    status: "done",
    moved: 2,
    logged: false,
  });
});
