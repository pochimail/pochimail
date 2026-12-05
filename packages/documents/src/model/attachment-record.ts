import type { AccountId, MessageId } from "@pochimail/kernel/ids";
import type { BaseKind, DocumentKind } from "./document-kind.ts";

/** What is stored about one attachment (ADR 0014 addendum): never its name. */
export interface AttachmentRecord {
  readonly accountId: AccountId;
  readonly messageId: MessageId;
  readonly partId: string;
  readonly kind: BaseKind;
  /** What a person sees it as, told from the name when it was indexed. */
  readonly documentKind: DocumentKind;
  readonly mimeType: string;
  readonly sizeBytes: number;
  readonly extension: string;
}

/** A stored attachment with what the store knows around it. */
export interface CatalogFile extends AttachmentRecord {
  readonly sha256: string | null;
  /** The message's date. */
  readonly receivedAt: string;
  /** The sender's registrable domain, when known. */
  readonly domain: string | null;
  /** How many stored attachments share this content, this one included; 1 until it is downloaded. */
  readonly copies: number;
}
