import type { MessageId } from "@pochimail/kernel/ids";
import { ok } from "@pochimail/kernel/result";
import type { DocumentIndex, DocumentSender } from "../ports/document-index.ts";

/** An index over fixed senders in the order given, each with the messages it was built from. */
export const createFakeDocumentIndex = (
  list: readonly (DocumentSender & { readonly messageIds: readonly MessageId[] })[],
): DocumentIndex => ({
  async senders(_ws, accountIds, { offset, limit }) {
    return ok(
      list
        .filter((s) => accountIds.includes(s.accountId))
        .slice(offset, offset + limit)
        .map(({ messageIds: _ids, ...sender }) => sender),
    );
  },
  async messageIdsOfSender(_ws, accountId, senderKey, limit) {
    const found = list.find((s) => s.accountId === accountId && s.senderKey === senderKey);
    return ok((found?.messageIds ?? []).slice(0, limit));
  },
});
