export const BASE_KINDS = ["pdf", "image", "spreadsheet", "archive", "other"] as const;
export type BaseKind = (typeof BASE_KINDS)[number];

export const DOCUMENT_KINDS = ["invoice", "payslip", "id", "contract", "ticket", "other"] as const;
export type DocumentKind = (typeof DOCUMENT_KINDS)[number];
