-- Whether a message sits in the provider's Trash (ADR 0012): the latest executed trash or untrash effect, stored at append
-- time like `archived`. Lists, counts and figures read this column instead of scanning the action log. Backfilled from the
-- log (an undone entry's command is the inverse that ran); a message the log never trashed stays NULL (unknown).
ALTER TABLE message ADD COLUMN trashed INTEGER;
UPDATE message SET trashed = latest.is_trashed
FROM (
  SELECT workspace_id, message_id, kind = 'trash' AS is_trashed FROM (
    SELECT l.workspace_id AS workspace_id, je.value AS message_id, l.command_kind AS kind,
      row_number() OVER (PARTITION BY l.workspace_id, je.value ORDER BY l.seq DESC) AS rn
    FROM action_log l, json_each(l.command, '$.messageIds') je
    WHERE l.command IS NOT NULL AND l.outcome IN ('applied', 'undone') AND l.command_kind IN ('trash', 'untrash')
  ) WHERE rn = 1
) AS latest
WHERE message.workspace_id = latest.workspace_id AND message.id = latest.message_id;
CREATE INDEX message_by_trashed ON message (workspace_id, account_id, trashed);
