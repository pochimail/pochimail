import type { CatalogFilter } from "@pochimail/documents/ports/attachment-catalog";

export const FROM = `FROM attachment a
  JOIN message m ON m.workspace_id = a.workspace_id AND m.account_id = a.account_id AND m.id = a.message_id
  LEFT JOIN sender_domain sd ON sd.workspace_id = m.workspace_id AND sd.account_id = m.account_id
    AND sd.sender_hash = m.sender_hash`;

export const IS_SAVED = `EXISTS (SELECT 1 FROM saved_document d WHERE d.workspace_id = a.workspace_id
  AND d.account_id = a.account_id AND d.message_id = a.message_id AND d.part_id = a.part_id)`;

export function where(ws: string, filter: CatalogFilter): { sql: string; params: unknown[] } {
  const parts = [
    "a.workspace_id = ?",
    "a.account_id IN (SELECT value FROM json_each(?))",
    "a.document_kind IS NOT NULL",
    "a.hidden_at IS NULL",
  ];
  const params: unknown[] = [ws, JSON.stringify(filter.accountIds)];
  if (filter.documentKinds !== undefined) {
    parts.push("a.document_kind IN (SELECT value FROM json_each(?))");
    params.push(JSON.stringify(filter.documentKinds));
  }
  if (filter.fileId !== undefined) {
    parts.push("a.message_id || '/' || a.part_id = ?");
    params.push(filter.fileId);
  }
  if (filter.domain !== undefined) {
    parts.push("sd.domain = ?");
    params.push(filter.domain);
  }
  if (filter.unsaved === true) parts.push(`NOT ${IS_SAVED}`);
  return { sql: parts.join(" AND "), params };
}
