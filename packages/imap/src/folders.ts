import type { MailProviderError } from "@pochimail/actions/ports/mail-commands";
import { Offline, ProviderFailed } from "@pochimail/kernel/errors";
import type { MessageId } from "@pochimail/kernel/ids";
import { err, ok, type Result } from "@pochimail/kernel/result";
import type { ImapConnection } from "@pochimail/net/egress/imap-connection";
import { messageIdOf } from "./mapping.ts";

/** The parent of the folders that stand in for labels. */
const ORGANIZED = "Pochimail";

export const refused = (connection: ImapConnection): Result<never, MailProviderError> =>
  err(connection.usable ? new ProviderFailed("The mail server refused the change") : new Offline());

export async function readFolders(connection: ImapConnection) {
  const all = await connection.list();
  const delimiter = all.find((folder) => folder.delimiter)?.delimiter ?? "/";
  const organized = all.filter((folder) => folder.parent.at(-1) === ORGANIZED);
  /** A label is one folder, so the server's separator cannot be part of its name. */
  const folderName = (label: string) => label.replaceAll(delimiter, "-");
  return {
    archive: all.find((folder) => folder.specialUse === "\\Archive")?.path,
    trash: all.find((folder) => folder.specialUse === "\\Trash")?.path,
    organized: organized.map((folder) => folder.path),
    labelled: (label: string) =>
      organized.find((folder) => folder.name === folderName(label))?.path,
    createArchive: async () => (await connection.mailboxCreate("Archive")).path,
    createLabelled: async (label: string) =>
      (await connection.mailboxCreate([ORGANIZED, folderName(label)])).path,
  };
}

/** Opens a folder and finds messages in it. Ids are hashes, so every envelope is read. */
export async function findUids(
  connection: ImapConnection,
  path: string,
  ids: ReadonlySet<MessageId>,
  readOnly = false,
): Promise<Map<MessageId, number[]>> {
  const mailbox = await connection.mailboxOpen(path, { readOnly });
  const found = new Map<MessageId, number[]>();
  if (mailbox.exists === 0) return found;
  const listed = await connection.fetchAll(
    "1:*",
    { uid: true, internalDate: true, size: true, envelope: true },
    { uid: true },
  );
  for (const message of listed) {
    const id = messageIdOf(message) as MessageId;
    if (ids.has(id)) found.set(id, [...(found.get(id) ?? []), message.uid]);
  }
  return found;
}

/**
 * Moves out of the open folder. Without MOVE, `imapflow` copies, flags and expunges, and only
 * UIDPLUS limits that expunge to these messages: a plain EXPUNGE would destroy other mail.
 */
export async function moveUids(
  connection: ImapConnection,
  uids: number[],
  destination: string,
): Promise<Result<void, MailProviderError>> {
  if (!connection.capabilities.has("MOVE") && !connection.capabilities.has("UIDPLUS"))
    return err(new ProviderFailed("The mail server cannot move mail safely"));
  const moved = await connection.messageMove(uids, destination, { uid: true });
  return moved ? ok(undefined) : refused(connection);
}
