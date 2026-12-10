export interface AttachmentInfo {
  readonly messageId: string;
  readonly partId: string;
  readonly name: string;
  readonly mimeType: string;
  readonly sizeBytes: number;
  readonly inline: boolean;
}
