export const HANDLED = "(m.archived IS 1 OR m.trashed IS 1)";
// An approved move still waiting to reach the provider: not handled yet, but not to be offered again.
const WAITING = `(m.workspace_id, m.id) IN (SELECT a.workspace_id, waiting.value
  FROM action_log a, json_each(a.command, '$.messageIds') waiting
  WHERE a.outcome = 'pending' AND a.command_kind IN ('archive', 'trash') AND NOT EXISTS (
    SELECT 1 FROM action_log later WHERE later.workspace_id = a.workspace_id
      AND later.idempotency_key = a.idempotency_key AND later.seq > a.seq))`;

export const NOT_HANDLED = `(m.archived IS NOT 1 AND m.trashed IS NOT 1 AND NOT ${WAITING})`;
