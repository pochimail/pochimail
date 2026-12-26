-- Whether the message can be unsubscribed with one click (ADR 0013): a flag only, never the header or its URL.
ALTER TABLE message ADD COLUMN has_one_click_unsubscribe INTEGER NOT NULL DEFAULT 0;
