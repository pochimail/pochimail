import { CLEANABLE_LABELS } from "@pochimail/kernel/cleanable";

const CLEANABLE = CLEANABLE_LABELS.map((label) => `'${label}'`).join(", ");

/** Mail the account's owner did not write. Uncorrelated, so the owners are read once a query. */
export const NOT_OWN = `(m.workspace_id, m.account_id, m.sender_hash) NOT IN (
  SELECT o.workspace_id, o.id, sender_hash(o.id, o.address) FROM account o)`;

/** Clean-up never offers your own mail; its other types stay listed. */
export const NOT_OWN_CLEANABLE = `(m.category NOT IN (${CLEANABLE}) OR ${NOT_OWN})`;
