-- Starred or flagged in the mail provider. Mail synced before this column is unknown (NULL) and
-- protected until the account's flagged mail has been read once.
ALTER TABLE message ADD COLUMN flagged INTEGER CHECK (flagged IN (0, 1));
INSERT OR IGNORE INTO signal (workspace_id, message_id, kind, confidence, detected_at, reason_code)
SELECT workspace_id, id, 'provider-flagged', 0.5, received_at, ''
FROM message;
