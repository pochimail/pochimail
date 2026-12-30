CREATE TABLE connection_dismissal (
  workspace_id TEXT NOT NULL,
  account_id TEXT NOT NULL,
  domain TEXT NOT NULL,
  PRIMARY KEY (workspace_id, account_id, domain)
) STRICT;
CREATE INDEX message_account_event ON message (workspace_id, account_id, received_at)
  WHERE account_event IS NOT NULL;
