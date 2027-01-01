-- When the provider last did not return this mail, so it is not asked for again at once.
ALTER TABLE message ADD COLUMN unreadable_at TEXT;
