import type { DocumentKind } from "../model/document-kind.ts";
import type { DocumentLayout } from "../model/layout.ts";

export const KIND_FOLDER: Record<DocumentKind, string> = {
  invoice: "Invoices",
  payslip: "Payslips",
  id: "IDs",
  contract: "Contracts",
  ticket: "Tickets",
  other: "Other",
};
const KIND_WORD: Record<DocumentKind, string> = {
  invoice: "invoice",
  payslip: "payslip",
  id: "ID",
  contract: "contract",
  ticket: "ticket",
  other: "document",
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

/** Names Windows keeps for devices, alone or before an extension. */
const WINDOWS_DEVICE = /^(con|prn|aux|nul|com[0-9¹²³]|lpt[0-9¹²³])(\.|$)/i;

/** Characters no file system takes become `_`; a trailing dot or space, which Windows drops, goes. */
const clean = (text: string): string =>
  // biome-ignore lint/suspicious/noControlCharactersInRegex: control characters are what this removes.
  text.replace(/[\\/:*?"<>|\u0000-\u001f]/g, "_").replace(/^\s+|[\s.]+$/g, "");

/** A whole folder name: `clean`, and never a Windows device name. */
const folderName = (text: string): string => {
  const name = clean(text);
  return WINDOWS_DEVICE.test(name) ? `_${name}` : name;
};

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
    layout.perAccount ? folderName(accountFolder) : "",
    layout.byKind ? KIND_FOLDER[kind] : "",
    layout.bySender ? folderName(domain ?? UNKNOWN_SENDER) : "",
    layout.byYear ? year : "",
  ].filter((segment) => segment !== "");
  const suffix = extension === "" ? "" : `.${extension}`;
  return {
    segments,
    fileName: `${receivedAt.slice(0, 10)} ${clean(companyOf(domain))} ${KIND_WORD[kind]}${suffix}`,
  };
}
