-- Archived outside Pochimail, or by it: not in the provider's inbox. NULL is unknown and counts as in
-- the inbox. `archived` stays what Pochimail itself archived, which is not offered again.
ALTER TABLE message ADD COLUMN out_of_inbox INTEGER CHECK (out_of_inbox IN (0, 1));
