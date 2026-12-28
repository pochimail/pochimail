-- The person's own choices on a service (ADR 0014 addendum): its registrable domain, the group they moved it to
-- and whether they pinned it.
CREATE TABLE service_choice (
  workspace_id TEXT NOT NULL,
  account_id TEXT NOT NULL,
  domain TEXT NOT NULL,
  level TEXT,
  pinned INTEGER NOT NULL CHECK (pinned IN (0, 1)),
  PRIMARY KEY (workspace_id, account_id, domain)
) STRICT;
