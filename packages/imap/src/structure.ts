import type { AttachmentInfo } from "@pochimail/documents/model/attachment-info";
import type { MessageStructureObject } from "@pochimail/net/egress/imap-connection";

type ImapFile = Omit<AttachmentInfo, "messageId">;

// An attached email is one thing: its parts are not read as this message's own.
const ATTACHED_EMAIL = "message/rfc822";

const leavesOf = (part: MessageStructureObject): MessageStructureObject[] =>
  part.childNodes && part.type !== ATTACHED_EMAIL ? part.childNodes.flatMap(leavesOf) : [part];

const nameOf = (part: MessageStructureObject): string =>
  part.dispositionParameters?.filename || part.parameters?.name || "";

const isInlinePicture = (part: MessageStructureObject): boolean =>
  part.type.startsWith("image/") &&
  part.disposition !== "attachment" &&
  (part.id !== undefined || part.disposition === "inline");

const isText = (part: MessageStructureObject): boolean =>
  (part.type === "text/plain" || part.type === "text/html") &&
  part.disposition !== "attachment" &&
  nameOf(part) === "";

const isFile = (part: MessageStructureObject): boolean =>
  part.type !== ATTACHED_EMAIL && nameOf(part) !== "";

/** The server gives the size as sent: base64 is a third longer than the file. */
const sizeOf = ({ size = 0, encoding }: MessageStructureObject): number =>
  encoding === "base64" ? Math.floor((size * 3) / 4) : size;

export const filesOf = (root: MessageStructureObject): ImapFile[] =>
  leavesOf(root)
    .filter(isFile)
    .map((part) => ({
      // A message that is one part has no number; IMAP calls its body 1.
      partId: part.part ?? "1",
      name: nameOf(part),
      mimeType: part.type,
      sizeBytes: sizeOf(part),
      inline: isInlinePicture(part),
    }));

/** How many files the mail has; `undefined` when unsure, and the mail then stays Protected. */
export function savedCountOf(root: MessageStructureObject | undefined): number | undefined {
  if (root === undefined) return undefined;
  const attached = leavesOf(root).filter((part) => !isInlinePicture(part) && !isText(part));
  return attached.every(isFile) ? attached.length : undefined;
}
