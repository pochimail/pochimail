import type { RpcClient } from "#shared/ipc/client.ts";
import type { InputOf } from "#shared/ipc/contract.ts";
import type { SaveAnswer } from "./documents-view.ts";

export type Selection = InputOf<"documents.save">;

/**
 * Saves a selection batch after batch while more wait. A batch that saved nothing ends it, so one that only
 * fails never repeats for ever; what was saved before a later batch failed is still reported.
 */
export async function saveBatches(client: RpcClient, selection: Selection): Promise<SaveAnswer> {
  const total = { saved: 0, alreadySaved: 0, failed: 0 };
  for (;;) {
    const batch = await client.call("documents.save", selection);
    if (batch.status !== "done")
      return total.saved + total.alreadySaved > 0 ? { status: "done", ...total } : batch;
    total.saved += batch.saved;
    total.alreadySaved += batch.alreadySaved;
    total.failed += batch.failed;
    if (!batch.more || batch.saved + batch.alreadySaved === 0) return { status: "done", ...total };
  }
}
