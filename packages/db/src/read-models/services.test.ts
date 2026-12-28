// Guards: the SQLite services read drifting from the port: split or merged services, hidden documents or another account counted.
import { makeDerived } from "@pochimail/classification/testing/samples";
import { serviceReadsContract } from "@pochimail/cleanup/testing/service-reads-contract";
import { ok, unwrap } from "@pochimail/kernel/result";
import { createSqliteAttachmentCatalog } from "../documents/sqlite-attachment-catalog.ts";
import { harness, mail, put } from "../test-support/harness.ts";
import { servicesOver } from "./services.ts";

serviceReadsContract(async (seed) => {
  const h = harness();
  const catalog = createSqliteAttachmentCatalog(h.storage);
  for (const each of seed) {
    const n = Number(each.id.slice("msg-".length));
    const message = mail(n, {
      workspaceId: each.workspaceId,
      accountId: each.accountId,
      from: each.from,
      receivedAt: each.receivedAt,
      opened: each.opened ?? false,
    });
    await put(h, [message]);
    unwrap(
      await h.uow.run(async (tx) => {
        unwrap(
          await tx.repositories.messages.setCategory(each.workspaceId, each.id, each.category),
        );
        if (each.confidence !== undefined)
          unwrap(
            await tx.repositories.derived.save(
              makeDerived(n, {
                workspaceId: each.workspaceId,
                accountId: each.accountId,
                confidence: each.confidence,
              }),
            ),
          );
        return ok(undefined);
      }),
    );
    const documents = each.documents ?? [];
    unwrap(
      await catalog.record(
        each.workspaceId,
        each.accountId,
        [each.id],
        documents.map((document, part) => ({
          accountId: each.accountId,
          messageId: each.id,
          partId: String(part),
          kind: "pdf",
          documentKind: document.kind,
          mimeType: "application/pdf",
          sizeBytes: 1,
          extension: "pdf",
        })),
      ),
    );
    for (const [part, document] of documents.entries())
      if (document.hidden)
        h.storage.writer
          .prepare(
            "UPDATE attachment SET hidden_at = ? WHERE workspace_id = ? AND message_id = ? AND part_id = ?",
          )
          .run(each.receivedAt, each.workspaceId, each.id, String(part));
  }
  return servicesOver(h.storage.reader);
});
