import type { AttachmentInfo } from "@pochimail/documents/model/attachment-info";
import type { AttachmentSourceError } from "@pochimail/documents/ports/attachment-source";
import { ProviderFailed } from "@pochimail/kernel/errors";
import { err, ok, type Result } from "@pochimail/kernel/result";
import type { ImapConnection } from "@pochimail/net/egress/imap-connection";
import { downloadPart } from "./body.ts";
import { locate } from "./folders.ts";
import { filesOf } from "./structure.ts";

export async function listAttachments(
  connection: ImapConnection,
  ids: readonly string[],
): Promise<Result<readonly AttachmentInfo[], AttachmentSourceError>> {
  const out: AttachmentInfo[] = [];
  for await (const idOf of locate(connection, ids)) {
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
): Promise<Result<Uint8Array, AttachmentSourceError>> {
  for await (const idOf of locate(connection, [messageId])) {
    const [uid] = idOf.keys();
    if (uid === undefined) break;
    const found = await connection.fetchOne(String(uid), { bodyStructure: true }, { uid: true });
    const structure = found === false ? undefined : found.bodyStructure;
    if (!structure || !filesOf(structure).some((file) => file.partId === partId)) break;
    const bytes = await downloadPart(connection, uid, partId);
    return bytes ? ok(new Uint8Array(bytes)) : err(new ProviderFailed("Attachment has no content"));
  }
  return err(new ProviderFailed("Attachment no longer exists"));
}
