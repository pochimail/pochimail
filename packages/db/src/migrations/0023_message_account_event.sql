-- What an email proved about an account with its sender (ADR 0014 addendum): one of a fixed list of
-- words, never the subject it was read from.
ALTER TABLE message ADD COLUMN account_event TEXT CHECK (account_event IN
  ('account-created', 'verify-address', 'password-reset', 'new-sign-in', 'order', 'plan-started',
   'account-closed'));
