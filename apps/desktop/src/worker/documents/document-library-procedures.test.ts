// Guards: an indexing failure reported as "nothing to do", or a Tidy whose lost log entry looks fully done.
import { StorageError } from "@pochimail/kernel/errors";
import type { MessageId, WorkspaceId } from "@pochimail/kernel/ids";
import { err, ok } from "@pochimail/kernel/result";
import { expect, it } from "vitest";
import {
  createDocumentLibraryProcedures,
  type LibraryDeps,
} from "./document-library-procedures.ts";

const workspaceId = "wsp_00000000-0000-4000-8000-0000000000a1" as WorkspaceId;
const accountId = "acc_00000000-0000-4000-8000-0000000000b1";

const deps: LibraryDeps = {
  workspaceId,
  files: { execute: async () => ok({ files: [], nextOffset: null }) },
  duplicates: { execute: async () => ok([]) },
  index: { execute: async () => ok({ indexed: 0, more: false }) },
  tidy: { execute: async () => ok({ moved: 0, messageIds: [] }) },
  otherTypes: {
    execute: async () =>
      ok({
        counts: { "small-picture": 0, pdf: 0, image: 0, spreadsheet: 0, archive: 0, other: 0 },
        hidden: 0,
        lastHide: null,
      }),
  },
  hide: { execute: async () => ok({ at: "2026-12-06T10:00:00.000Z", count: 0 }) },
  show: { execute: async () => ok(0) },
  recordTidy: async () => true,
  newRun: () => "run-1",
};

const procedures = (over: Partial<LibraryDeps>) =>
  createDocumentLibraryProcedures({ ...deps, ...over });

it("throws a storage failure of the backfill instead of answering that nothing was indexed", async () => {
  const p = procedures({ index: { execute: async () => err(new StorageError()) } });
  await expect(p["documents.index"]?.({ accountId })).rejects.toBeInstanceOf(StorageError);
});

it("says so when the files moved but the Activity entry was not written", async () => {
  const tidy: LibraryDeps["tidy"] = {
    execute: async () => ok({ moved: 2, messageIds: ["m1" as MessageId] }),
  };
  const p = procedures({ tidy, recordTidy: async () => false });
  expect(await p["documents.tidy"]?.(undefined)).toEqual({
    status: "done",
    moved: 2,
    logged: false,
  });
});
