/** What a stored attachment is, from its MIME type and extension alone (ADR 0014 addendum). */
export const BASE_KINDS = ["pdf", "image", "spreadsheet", "archive", "other"] as const;
export type BaseKind = (typeof BASE_KINDS)[number];

/** What a person sees: `invoice` is a PDF or image whose live name looks like an invoice or receipt. */
export const DOCUMENT_KINDS = ["invoice", ...BASE_KINDS] as const;
export type DocumentKind = (typeof DOCUMENT_KINDS)[number];
