import type { BaseKind, DocumentKind } from "../model/document-kind.ts";

const SPREADSHEET = new Set(["xls", "xlsx", "xlsm", "csv", "ods", "tsv"]);
const ARCHIVE = new Set(["zip", "rar", "7z", "tar", "gz", "tgz"]);
const IMAGE = new Set(["jpg", "jpeg", "png", "gif", "heic", "webp", "tif", "tiff", "bmp"]);
const INVOICE_WORDS =
  /(?<!\p{L})(invoices?|receipts?|factures?|rechnung(?:en)?|bills?|billing|quittung|recibo|fattura|reçu)(?!\p{L})/iu;

/** The file extension, lower case, letters and digits only, at most 16: never the name (ADR 0014). */
export function extensionOf(name: string): string {
  const dot = name.lastIndexOf(".");
  if (dot <= 0 || dot === name.length - 1) return "";
  return name
    .slice(dot + 1)
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "")
    .slice(0, 16);
}

/** The kind that MIME type and extension tell. */
export function baseKindOf(mimeType: string, extension: string): BaseKind {
  const mime = mimeType.toLowerCase();
  if (mime === "application/pdf" || extension === "pdf") return "pdf";
  if (mime.startsWith("image/") || IMAGE.has(extension)) return "image";
  if (mime.includes("spreadsheet") || mime.includes("ms-excel") || mime === "text/csv")
    return "spreadsheet";
  if (SPREADSHEET.has(extension)) return "spreadsheet";
  if (ARCHIVE.has(extension) || mime === "application/zip" || mime.includes("compressed"))
    return "archive";
  return "other";
}

/** A PDF or an image can be an invoice or a receipt; nothing else is offered as one. */
export const canBeInvoice = (kind: BaseKind): boolean => kind === "pdf" || kind === "image";

/** The kind to show: `invoice` only when the live name carries an invoice word, "likely" and never stored. */
export function kindOf(base: BaseKind, name: string | null): DocumentKind {
  return name !== null && canBeInvoice(base) && INVOICE_WORDS.test(name) ? "invoice" : base;
}
