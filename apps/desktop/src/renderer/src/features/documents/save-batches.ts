import type { RpcClient } from "#shared/ipc/client.ts";
import type { InputOf } from "#shared/ipc/contract.ts";
import type { SaveAnswer } from "./documents-view.ts";

export type Selection = InputOf<"documents.save">;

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
