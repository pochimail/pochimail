-- Pending actions whose every attempt failed before connecting: the only ones safe to cancel. Ids only (ADR 0014).
CREATE TABLE unsent_action (
  workspace_id TEXT NOT NULL,
  idempotency_key TEXT NOT NULL,
  PRIMARY KEY (workspace_id, idempotency_key)
) STRICT, WITHOUT ROWID;
