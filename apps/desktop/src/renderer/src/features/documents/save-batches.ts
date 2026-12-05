import type { RpcClient } from "#shared/ipc/client.ts";
import type { InputOf } from "#shared/ipc/contract.ts";
import type { SaveAnswer } from "./documents-view.ts";

export type Selection = InputOf<"documents.save">;

/**
 * Saves a selection go after go, each starting after the documents the last one tried, so each document is tried
 * once; what was saved before a later go failed is still reported.
 */
export async function saveBatches(client: RpcClient, selection: Selection): Promise<SaveAnswer> {
  const total = { saved: 0, alreadySaved: 0, failed: 0 };
  let after: Selection["after"];
  for (;;) {
    const batch = await client.call("documents.save", { ...selection, after });
    if (batch.status !== "done")
      return total.saved + total.alreadySaved > 0 ? { status: "done", ...total } : batch;
    total.saved += batch.saved;
    total.alreadySaved += batch.alreadySaved;
    total.failed += batch.failed;
    if (batch.next === null) return { status: "done", ...total };
    after = batch.next;
  }
}
