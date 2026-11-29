-- The sender's registrable domain, once per sender hash (ADR 0014 addendum): lists group by company. Never an address or a name.
CREATE TABLE sender_domain (
  workspace_id TEXT NOT NULL,
  account_id   TEXT NOT NULL,
  sender_hash  TEXT NOT NULL,
  domain       TEXT NOT NULL CHECK (length(domain) <= 255),
  PRIMARY KEY (workspace_id, account_id, sender_hash)
) STRICT;
