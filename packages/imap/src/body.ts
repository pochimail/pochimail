import type { MailProviderError } from "@pochimail/actions/ports/mail-commands";
import { ProviderFailed } from "@pochimail/kernel/errors";
import type { MessageId } from "@pochimail/kernel/ids";
import { err, ok, type Result } from "@pochimail/kernel/result";
import type { ImapConnection, MessageStructureObject } from "@pochimail/net/egress/imap-connection";
import { locate, readFolders } from "./folders.ts";
import type { UidHints } from "./hints.ts";

const MAX_BODY_BYTES = 1_000_000;

function textPart(root: MessageStructureObject): MessageStructureObject | undefined {
  const parts = [root];
  for (let i = 0; i < parts.length; i++) parts.push(...(parts[i]?.childNodes ?? []));
  const inline = parts.filter((part) => part.disposition !== "attachment");
  return (
    inline.find((part) => part.type === "text/plain") ??
    inline.find((part) => part.type === "text/html")
  );
}

/** One part of a message in the open folder, its transfer encoding undone. */
export async function downloadPart(
  connection: ImapConnection,
  uid: number,
  part: string,
  maxBytes?: number,
): Promise<Buffer | undefined> {
  const { content } = await connection.download(String(uid), part, {
    uid: true,
    ...(maxBytes === undefined ? {} : { maxBytes }),
  });
  if (!content) return undefined;
  const chunks: Buffer[] = [];
  for await (const chunk of content) chunks.push(chunk as Buffer);
  return Buffer.concat(chunks);
}

export async function readBody(
  connection: ImapConnection,
  id: MessageId,
  hints: UidHints,
): Promise<Result<string, MailProviderError>> {
  const { sent } = await readFolders(connection);
  let uid: number | undefined;
  for await (const { messages } of locate(connection, ["INBOX", sent], [id], hints, true))
    uid = messages.get(id)?.[0];
  if (uid === undefined) return err(new ProviderFailed("Message no longer exists"));
  const found = await connection.fetchOne(String(uid), { bodyStructure: true }, { uid: true });
  const structure = found === false ? undefined : found.bodyStructure;
  const part = structure && textPart(structure);
  if (!part) return err(new ProviderFailed("Message has no text"));
  const bytes = await downloadPart(connection, uid, part.part ?? "1", MAX_BODY_BYTES);
  if (!bytes) return err(new ProviderFailed("Message has no text"));
  const text = bytes.toString("utf8");
  return ok(part.type === "text/html" ? text.replace(/<[^>]*>/g, "") : text);
}
