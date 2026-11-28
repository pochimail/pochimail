/** A file attached to an invented message; `bytes` is what the attachment endpoint returns. */
export interface FakeGmailFile {
  readonly name: string;
  readonly mimeType: string;
  readonly bytes: Uint8Array;
  /** An image the body shows in place: it carries a Content-ID, like a logo or a signature. */
  readonly inline?: boolean;
}

/**
 * The parts `format=full` lists for a message's files. Gmail changes attachment ids between reads; the read counter does
 * the same here, and the index in the id says which file it is.
 */
export const fileParts = (messageId: string, files: readonly FakeGmailFile[], read: number) =>
  files.map((file, index) => ({
    partId: String(index + 1),
    mimeType: file.mimeType,
    filename: file.name,
    headers: file.inline === true ? [{ name: "Content-ID", value: `<cid-${index}>` }] : [],
    body: { attachmentId: `${messageId}:${index}:${read}`, size: file.bytes.length },
    parts: [],
  }));

/** What the metadata format shows of a message with files: a mixed body and the file names. */
export const metadataParts = (files: readonly FakeGmailFile[]) =>
  files.length === 0
    ? {}
    : { mimeType: "multipart/mixed", parts: files.map((file) => ({ filename: file.name })) };

/** The attachment endpoint's answer for an id from `fileParts`, or undefined when the file is gone. */
export const attachmentData = (
  files: readonly FakeGmailFile[] | undefined,
  attachmentId: string,
) => {
  const bytes = files?.[Number(attachmentId.split(":")[1])]?.bytes;
  return bytes === undefined
    ? undefined
    : { size: bytes.length, data: Buffer.from(bytes).toString("base64url") };
};
