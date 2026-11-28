/** An attachment as the provider describes it. Held in memory only: the name never reaches storage (ADR 0014). */
export interface AttachmentInfo {
  readonly messageId: string;
  readonly partId: string;
  readonly name: string;
  readonly mimeType: string;
  readonly sizeBytes: number;
  /** An image shown inside the message body (a logo, a signature), not a file the sender attached. */
  readonly inline: boolean;
}
