// Guards: a demo library whose file names are told as another kind than the one it means, one that changes between runs, or one that cannot be read like a scan would.
import { kindOf } from "@pochimail/documents/policies/document-kind";
import { AccountId, WorkspaceId } from "@pochimail/kernel/ids";
import { unwrap } from "@pochimail/kernel/result";
import { expect, it } from "vitest";
import { createDemoDocuments, demoDocumentList } from "./demo-documents.ts";

const workspaceId = unwrap(WorkspaceId("wsp_00000000-0000-4000-8000-000000000001"));
const accountId = unwrap(AccountId("acc_00000000-0000-4000-8000-000000000002"));

it("tells every demo file as the kind it was made for, the same way every run", () => {
  const documents = demoDocumentList(600);
  expect(documents).toEqual(demoDocumentList(600));
  for (const each of documents)
    expect(kindOf(each.name.endsWith(".png") ? "image" : "pdf", each.name), each.name).toBe(
      each.kind,
    );
  expect(new Set(documents.map((each) => each.kind)).size).toBe(6);
  expect(new Set(documents.map((each) => each.receivedAt.slice(0, 4))).size).toBe(3);
});

it("holds nothing for none, and reads the rest into the library with a third saved", async () => {
  expect(demoDocumentList(0)).toEqual([]);
  const documents = demoDocumentList(30);
  const { catalog, store } = await createDemoDocuments({ workspaceId, accountId, documents });
  const kinds = unwrap(await catalog.kinds(workspaceId, [accountId]));
  expect(kinds.reduce((total, k) => total + k.count, 0)).toBe(30);
  expect(kinds.reduce((total, k) => total + k.saved, 0)).toBe(10);
  expect(unwrap(await catalog.unreadCount(workspaceId, [accountId]))).toBe(0);
  expect(unwrap(await store.lastDestination(workspaceId))).not.toBeNull();
});
