-- Whether the sender writes from an account address (ADR 0014 addendum): a yes or no, never the address. NULL until
-- the backfill has read a sender stored before this column.
ALTER TABLE sender_domain ADD COLUMN account_mail INTEGER CHECK (account_mail IN (0, 1));
