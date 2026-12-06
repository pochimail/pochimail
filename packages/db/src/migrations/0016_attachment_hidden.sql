-- When the person hid an attachment from Documents (small pictures of kind Other, after they confirmed); NULL: shown.
-- A date only (ADR 0014 addendum). Show them again clears exactly one hide's date. Adding a NULL column rewrites no row.
ALTER TABLE attachment ADD COLUMN hidden_at TEXT;
