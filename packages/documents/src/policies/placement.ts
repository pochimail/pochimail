import type { DocumentKind } from "../model/document-kind.ts";
import type { DocumentLayout } from "../model/layout.ts";

export const KIND_FOLDER: Record<DocumentKind, string> = {
  invoice: "Invoices",
  pdf: "PDFs",
  image: "Images",
  spreadsheet: "Spreadsheets",
  archive: "Archives",
  other: "Other",
};
const KIND_WORD: Record<DocumentKind, string> = {
  invoice: "invoice",
  pdf: "document",
  image: "image",
  spreadsheet: "spreadsheet",
  archive: "archive",
  other: "file",
};
const UNKNOWN_SENDER = "Unknown sender";

export interface PlacementFacts {
  readonly layout: DocumentLayout;
  readonly kind: DocumentKind;
  /** The sender's registrable domain, when known. */
  readonly domain: string | null;
  /** The message's date, ISO. */
  readonly receivedAt: string;
  readonly extension: string;
  /** A folder name for the account, only used by a per-account layout. */
  readonly accountFolder: string;
}

// biome-ignore lint/suspicious/noControlCharactersInRegex: control characters are what this removes.
const clean = (text: string): string => text.replace(/[\\/:*?"<>|\u0000-\u001f]/g, "_").trim();

/** `amazon.co.uk` → `Amazon`: the company part of a domain, as a person would write it. */
export function companyOf(domain: string | null): string {
  const label = domain?.split(".")[0] ?? "";
  return label === "" ? UNKNOWN_SENDER : label.charAt(0).toUpperCase() + label.slice(1);
}

/**
 * Where a file goes and what it is called, from stored facts only (ADR 0014): `<Kind>/<Sender domain>/<Year>/`
 * and `2026-03-12 Amazon invoice.pdf`. The attachment's own name is never part of either.
 */
export function placementOf(facts: PlacementFacts): { segments: string[]; fileName: string } {
  const { layout, kind, domain, receivedAt, extension, accountFolder } = facts;
  const year = receivedAt.slice(0, 4);
  const segments = [
    layout.perAccount ? clean(accountFolder) : "",
    layout.byKind ? KIND_FOLDER[kind] : "",
    layout.bySender ? clean(domain ?? UNKNOWN_SENDER) : "",
    layout.byYear ? year : "",
  ].filter((segment) => segment !== "");
  const suffix = extension === "" ? "" : `.${extension}`;
  return {
    segments,
    fileName: `${receivedAt.slice(0, 10)} ${clean(companyOf(domain))} ${KIND_WORD[kind]}${suffix}`,
  };
}
