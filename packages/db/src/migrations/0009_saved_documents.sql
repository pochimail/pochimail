-- Where each saved attachment went (ADR 0010, 0014): ids, the folder the person chose, and the content hash
-- that spots the same file again. No attachment name and no bytes.
CREATE TABLE saved_document (
  workspace_id TEXT NOT NULL,
  account_id   TEXT NOT NULL,
  message_id   TEXT NOT NULL,
  part_id      TEXT NOT NULL,
  sha256       TEXT NOT NULL,
  destination  TEXT NOT NULL,
  saved_at     TEXT NOT NULL,
  PRIMARY KEY (workspace_id, account_id, message_id, part_id)
) STRICT;
CREATE INDEX saved_document_by_hash ON saved_document (workspace_id, sha256);
