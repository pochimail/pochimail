-- What a person sees an attachment as (invoice, payslip, ID, contract, ticket or other), told from its name when it was
-- indexed and stored as this one value (ADR 0014 addendum). Never the name. NULL: not told yet, so it is not counted.
ALTER TABLE attachment ADD COLUMN document_kind TEXT;
CREATE INDEX attachment_by_document_kind ON attachment (workspace_id, document_kind);
-- Messages read before kinds existed are read again, a batch at a time, to tell their kinds. Messages with no stored
-- attachment stay marked: there is nothing to tell.
DELETE FROM attachment_scan WHERE EXISTS (
  SELECT 1 FROM attachment a
  WHERE a.workspace_id = attachment_scan.workspace_id AND a.account_id = attachment_scan.account_id
    AND a.message_id = attachment_scan.message_id
);
