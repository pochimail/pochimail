import type { AttachmentInfo } from "@pochimail/documents/model/attachment-info";
import type { AttachmentSourceError } from "@pochimail/documents/ports/attachment-source";
import { ProviderFailed } from "@pochimail/kernel/errors";
import type { MessageId } from "@pochimail/kernel/ids";
import { err, ok, type Result } from "@pochimail/kernel/result";
import type { ImapConnection } from "@pochimail/net/egress/imap-connection";
import { byUid, locate, storedFolders } from "./folders.ts";
import type { UidHints } from "./hints.ts";
import { filesOf } from "./structure.ts";

export async function listAttachments(
  connection: ImapConnection,
  ids: readonly string[],
  hints: UidHints,
): Promise<Result<readonly AttachmentInfo[], AttachmentSourceError>> {
  const out: AttachmentInfo[] = [];
  const folders = await storedFolders(connection);
  for await (const found of locate(connection, folders, ids as MessageId[], hints, true)) {
    const idOf = byUid(found);
    const listed = await connection.fetchAll(
      [...idOf.keys()],
      { uid: true, bodyStructure: true },
      { uid: true },
    );
    for (const { uid, bodyStructure } of listed) {
      const messageId = idOf.get(uid);
      if (messageId === undefined || bodyStructure === undefined) continue;
      for (const file of filesOf(bodyStructure)) out.push({ messageId, ...file });
    }
  }
  return ok(out);
}

export async function downloadAttachment(
  connection: ImapConnection,
  messageId: string,
  partId: string,
  hints: UidHints,
): Promise<Result<Uint8Array, AttachmentSourceError>> {
  const folders = await storedFolders(connection);
  for await (const place of locate(connection, folders, [messageId as MessageId], hints, true)) {
    const [uid] = byUid(place).keys();
    if (uid === undefined) break;
    const found = await connection.fetchOne(String(uid), { bodyStructure: true }, { uid: true });
    const structure = found === false ? undefined : found.bodyStructure;
    if (!structure || !filesOf(structure).some((file) => file.partId === partId)) break;
    const bytes = await downloadPart(connection, uid, partId);
    return bytes ? ok(new Uint8Array(bytes)) : err(new ProviderFailed("Attachment has no content"));
  }
  return err(new ProviderFailed("Attachment no longer exists"));
}

/** One part of a message in the open folder, its transfer encoding undone. */
async function downloadPart(
  connection: ImapConnection,
  uid: number,
  part: string,
): Promise<Buffer | undefined> {
  const { content } = await connection.download(String(uid), part, { uid: true });
  if (!content) return undefined;
  const chunks: Buffer[] = [];
  for await (const chunk of content) chunks.push(chunk as Buffer);
  return Buffer.concat(chunks);
}
