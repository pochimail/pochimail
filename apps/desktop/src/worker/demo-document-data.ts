import type { MessageId } from "@pochimail/kernel/ids";

export const FILES = [
  { name: "Invoice-2026-01.pdf", mimeType: "application/pdf", sizeBytes: 182_000 },
  { name: "Lease-agreement.pdf", mimeType: "application/pdf", sizeBytes: 640_000 },
  { name: "Boarding-pass.pdf", mimeType: "application/pdf", sizeBytes: 48_000 },
  { name: "Receipt-scan.jpg", mimeType: "image/jpeg", sizeBytes: 920_000 },
] as const;

/** The demo's invented document senders, each with its documents' emails and the name a screen shows. */
export const DEMO_DOCUMENT_SENDERS = [
  { key: "demo-sender-1", name: "northwind.example", files: [0, 1] },
  { key: "demo-sender-2", name: "harbour-air.example", files: [2, 3] },
] as const;
export const demoMessageId = (file: number) => `demo-doc-${file + 1}` as MessageId;
