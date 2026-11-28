import { ok } from "@pochimail/kernel/result";
import type { DocumentCandidate, DocumentIndex } from "../ports/document-index.ts";

/** An index over a fixed list of candidates, in the order given. */
export const createFakeDocumentIndex = (list: readonly DocumentCandidate[]): DocumentIndex => ({
  async candidates(_ws, accountIds, { offset, limit }) {
    return ok(list.filter((c) => accountIds.includes(c.accountId)).slice(offset, offset + limit));
  },
});
