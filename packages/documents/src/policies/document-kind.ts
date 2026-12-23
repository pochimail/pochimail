import type { BaseKind, DocumentKind } from "../model/document-kind.ts";

const SPREADSHEET = new Set(["xls", "xlsx", "xlsm", "csv", "ods", "tsv"]);
const ARCHIVE = new Set(["zip", "rar", "7z", "tar", "gz", "tgz"]);
const IMAGE = new Set(["jpg", "jpeg", "png", "gif", "heic", "webp", "tif", "tiff", "bmp"]);
export function extensionOf(name: string): string {
  const dot = name.lastIndexOf(".");
  if (dot <= 0 || dot === name.length - 1) return "";
  return name
    .slice(dot + 1)
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "")
    .slice(0, 16);
}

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

const phrase = (text: string): string => text.replace(/ /g, "[\\s_-]*");

const wordsOf = (latin: readonly string[], cjk: readonly string[]): RegExp =>
  new RegExp(`(?<!\\p{L})(?:${latin.map(phrase).join("|")})(?!\\p{L})|${cjk.join("|")}`, "iu");

const RULES: readonly (readonly [Exclude<DocumentKind, "other">, RegExp])[] = [
  [
    "invoice",
    wordsOf(
      [
        "invoices?",
        "receipts?",
        "factures?",
        "rechnung(?:en)?",
        "bills?",
        "billing",
        "quittung",
        "recibo",
        "fattura",
        "reçus?",
      ],
      ["請求書", "領収書", "レシート"],
    ),
  ],
  [
    "payslip",
    wordsOf(
      [
        "pay slips?",
        "pay stubs?",
        "salary (?:statement|slip)s?",
        "fiches? de paie",
        "bulletins? de (?:paie|salaire)",
        "lohnabrechnung",
        "gehaltsabrechnung",
        "entgeltabrechnung",
        "cedolino",
        "busta paga",
      ],
      ["給与明細", "給料明細", "賃金明細"],
    ),
  ],
  [
    "id",
    wordsOf(
      [
        "passports?",
        "passeports?",
        "reisepass",
        "id cards?",
        "identity",
        "identité",
        "carte d.identité",
        "personalausweis",
        "ausweis",
        "driver.?s? licen[cs]e",
        "permis de conduire",
        "residence permit",
        "titre de séjour",
      ],
      ["パスポート", "旅券", "運転免許", "免許証", "マイナンバー", "在留カード", "身分証"],
    ),
  ],
  [
    "contract",
    wordsOf(
      [
        "contracts?",
        "contrats?",
        "contratto",
        "vertrag",
        "verträge",
        "arbeitsvertrag",
        "agreements?",
        "leases?",
        "tenancy",
        "bail",
      ],
      ["契約書", "契約", "賃貸借"],
    ),
  ],
  [
    "ticket",
    wordsOf(
      [
        "tickets?",
        "e-?tickets?",
        "billets?",
        "biglietto",
        "boarding pass(?:es)?",
        "carte d.embarquement",
        "bordkarte",
        "fahrkarte",
      ],
      ["チケット", "搭乗券", "乗車券", "航空券"],
    ),
  ],
];

const isPaper = (kind: BaseKind): boolean => kind === "pdf" || kind === "image";

export function kindOf(base: BaseKind, name: string | null): DocumentKind {
  if (name === null || !isPaper(base)) return "other";
  return RULES.find(([, words]) => words.test(name))?.[0] ?? "other";
}
