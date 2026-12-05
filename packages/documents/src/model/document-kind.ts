/** What a stored attachment is as a file, from its MIME type and extension alone (ADR 0014 addendum). */
export const BASE_KINDS = ["pdf", "image", "spreadsheet", "archive", "other"] as const;
export type BaseKind = (typeof BASE_KINDS)[number];

/** What a person sees: told once from the attachment's name when it is indexed, stored as this one value, never the name (ADR 0014 addendum). */
export const DOCUMENT_KINDS = ["invoice", "payslip", "id", "contract", "ticket", "other"] as const;
export type DocumentKind = (typeof DOCUMENT_KINDS)[number];
