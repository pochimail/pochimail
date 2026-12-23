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
  readonly domain: string | null;
  readonly receivedAt: string;
  readonly extension: string;
  readonly accountFolder: string;
}

const WINDOWS_DEVICE = /^(con|prn|aux|nul|com[0-9¹²³]|lpt[0-9¹²³])(\.|$)/i;

const clean = (text: string): string =>
  // biome-ignore lint/suspicious/noControlCharactersInRegex: control characters are what this removes.
  text.replace(/[\\/:*?"<>|\u0000-\u001f]/g, "_").replace(/^\s+|[\s.]+$/g, "");

const folderName = (text: string): string => {
  const name = clean(text);
  return WINDOWS_DEVICE.test(name) ? `_${name}` : name;
};

export function companyOf(domain: string | null): string {
  const label = domain?.split(".")[0] ?? "";
  return label === "" ? UNKNOWN_SENDER : label.charAt(0).toUpperCase() + label.slice(1);
}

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
