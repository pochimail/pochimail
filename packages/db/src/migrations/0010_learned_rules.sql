-- What the person taught Pochi (ADR 0006 as amended by ADR 0014): mail from this sender is this type. The sender is
-- the account's keyed hash, never an address; the type and a timestamp are all that is kept. One rule per sender.
CREATE TABLE learned_rule (
  workspace_id TEXT NOT NULL,
  account_id   TEXT NOT NULL,
  sender_hash  TEXT NOT NULL,
  rule_type    TEXT NOT NULL,
  source       TEXT NOT NULL,
  created_at   TEXT NOT NULL,
  PRIMARY KEY (workspace_id, account_id, sender_hash)
) STRICT;
