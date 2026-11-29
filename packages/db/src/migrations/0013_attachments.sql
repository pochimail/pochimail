-- Per attachment: MIME type, size, extension, the kind derived from them, and the SHA-256 once downloaded (ADR 0014 addendum).
-- Never the file name. `attachment_scan` marks the messages whose attachments were read, so a backfill resumes where it stopped.
CREATE TABLE attachment (
  workspace_id TEXT NOT NULL,
  account_id   TEXT NOT NULL,
  message_id   TEXT NOT NULL,
  part_id      TEXT NOT NULL,
  kind         TEXT NOT NULL,
  mime_type    TEXT NOT NULL CHECK (length(mime_type) <= 255),
  size         INTEGER NOT NULL,
  extension    TEXT NOT NULL CHECK (length(extension) <= 16),
  sha256       TEXT,
  PRIMARY KEY (workspace_id, account_id, message_id, part_id)
) STRICT;
CREATE INDEX attachment_by_kind ON attachment (workspace_id, kind);
CREATE INDEX attachment_by_hash ON attachment (workspace_id, sha256) WHERE sha256 IS NOT NULL;
CREATE TABLE attachment_scan (
  workspace_id TEXT NOT NULL,
  account_id   TEXT NOT NULL,
  message_id   TEXT NOT NULL,
  PRIMARY KEY (workspace_id, account_id, message_id)
) STRICT;
-- Where a saved file went, relative to its folder (never the attachment name), and the Tidy run that moved it.
ALTER TABLE saved_document ADD COLUMN path TEXT;
ALTER TABLE saved_document ADD COLUMN tidy_run TEXT;
