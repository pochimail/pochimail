export interface FakeGmailFile {
  readonly name: string;
  readonly mimeType: string;
  readonly bytes: Uint8Array;
  readonly inline?: boolean;
}

export const fileParts = (messageId: string, files: readonly FakeGmailFile[], read: number) =>
  files.map((file, index) => ({
    partId: String(index + 1),
    mimeType: file.mimeType,
    filename: file.name,
    headers: file.inline === true ? [{ name: "Content-ID", value: `<cid-${index}>` }] : [],
    body: { attachmentId: `${messageId}:${index}:${read}`, size: file.bytes.length },
    parts: [],
  }));

export const metadataParts = (files: readonly FakeGmailFile[]) =>
  files.length === 0
    ? { mimeType: "text/plain" }
    : { mimeType: "multipart/mixed", parts: files.map((file) => ({ filename: file.name })) };

export const attachmentData = (
  files: readonly FakeGmailFile[] | undefined,
  attachmentId: string,
) => {
  const bytes = files?.[Number(attachmentId.split(":")[1])]?.bytes;
  return bytes === undefined
    ? undefined
    : { size: bytes.length, data: Buffer.from(bytes).toString("base64url") };
};
