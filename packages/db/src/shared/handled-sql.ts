/** Mail left out of the review lists and counts: archived, or in the Trash. Alias `m` is the message. */
export const HANDLED = "(m.archived IS 1 OR m.trashed IS 1)";
export const NOT_HANDLED = "(m.archived IS NOT 1 AND m.trashed IS NOT 1)";
