-- Review and Documents list one row per sender. These indexes let the GROUP BY and the signal lookup walk an index
-- instead of every message (a few thousand rows took seconds). Indexes only: no table or column changes.
CREATE INDEX message_by_category_sender ON message (workspace_id, account_id, category, sender_hash, received_at DESC, id);
CREATE INDEX signal_by_kind ON signal (workspace_id, kind, message_id);
