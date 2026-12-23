import type { AccountId, MessageId } from "@pochimail/kernel/ids";
import type { BaseKind, DocumentKind } from "./document-kind.ts";

export interface AttachmentRecord {
  readonly accountId: AccountId;
  readonly messageId: MessageId;
  readonly partId: string;
  readonly kind: BaseKind;
  readonly documentKind: DocumentKind;
  readonly mimeType: string;
  readonly sizeBytes: number;
  readonly extension: string;
}

export interface CatalogFile extends AttachmentRecord {
  readonly sha256: string | null;
  readonly receivedAt: string;
  readonly domain: string | null;
  readonly copies: number;
  readonly saved: boolean;
}
