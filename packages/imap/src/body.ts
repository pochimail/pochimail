import type { MailProviderError } from "@pochimail/actions/ports/mail-commands";
import { ProviderFailed } from "@pochimail/kernel/errors";
import type { MessageId } from "@pochimail/kernel/ids";
import { err, ok, type Result } from "@pochimail/kernel/result";
import type { ImapConnection, MessageStructureObject } from "@pochimail/net/egress/imap-connection";
import { findUids } from "./folders.ts";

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

export async function readBody(
  connection: ImapConnection,
  id: MessageId,
): Promise<Result<string, MailProviderError>> {
  const uid = (await findUids(connection, "INBOX", new Set([id]), true)).get(id)?.[0];
  if (uid === undefined) return err(new ProviderFailed("Message no longer exists"));
  const found = await connection.fetchOne(String(uid), { bodyStructure: true }, { uid: true });
  const structure = found === false ? undefined : found.bodyStructure;
  const part = structure && textPart(structure);
  if (!part) return err(new ProviderFailed("Message has no text"));
  const { content } = await connection.download(String(uid), part.part ?? "1", {
    uid: true,
    maxBytes: MAX_BODY_BYTES,
  });
  if (!content) return err(new ProviderFailed("Message has no text"));
  const chunks: Buffer[] = [];
  for await (const chunk of content) chunks.push(chunk as Buffer);
  const text = Buffer.concat(chunks).toString("utf8");
  return ok(part.type === "text/html" ? text.replace(/<[^>]*>/g, "") : text);
}
