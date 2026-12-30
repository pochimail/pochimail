// Guards: the SQLite connection read drifting from the port: another account's or workspace's proofs, or a wrong order.
import { connectionReadsContract } from "@pochimail/mailbox/testing/connection-contracts";
import { harness, mail, put } from "../test-support/harness.ts";
import { connectionsOver } from "./connections.ts";

connectionReadsContract(async (seed) => {
  const h = harness();
  for (const each of seed) {
    const n = Number(each.messageId.slice("msg-".length));
    await put(h, [
      {
        ...mail(n, {
          workspaceId: each.workspaceId,
          accountId: each.accountId,
          from: `security@${each.domain}`,
          receivedAt: each.receivedAt,
          opened: each.opened ?? false,
        }),
        ...(each.kind === undefined ? {} : { accountEvent: each.kind }),
      },
    ]);
    if (each.trashed)
      h.storage.writer.prepare("UPDATE message SET trashed = 1 WHERE id = ?").run(each.messageId);
  }
  return connectionsOver(h.storage.reader);
});
