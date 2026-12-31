import type { MailProviderError } from "@pochimail/actions/ports/mail-commands";
import { Offline, ProviderFailed } from "@pochimail/kernel/errors";
import type { MessageId } from "@pochimail/kernel/ids";
import { err, ok, type Result } from "@pochimail/kernel/result";
import type { ImapConnection } from "@pochimail/net/egress/imap-connection";
import { messageIdOf } from "./mapping.ts";

/** The parent of the folders that stand in for labels. */
const ORGANIZED = "Pochimail";

/** Envelopes read per request: replies stay small and a recent message ends the search early. */
const SCAN_SIZE = 1_000;

/**
 * Messages one command names. A server refuses a long command line (Dovecot above 64 KB), and
 * RFC 7162 asks clients to stay near 8192 octets.
 */
const CHANGE_SIZE = 500;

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
    sent: all.find((folder) => folder.specialUse === "\\Sent")?.path,
    trash: all.find((folder) => folder.specialUse === "\\Trash")?.path,
    organized: organized.map((folder) => folder.path),
    labelled: (label: string) =>
      organized.find((folder) => folder.name === folderName(label))?.path,
    createArchive: async () => (await connection.mailboxCreate("Archive")).path,
    createLabelled: async (label: string) =>
      (await connection.mailboxCreate([ORGANIZED, folderName(label)])).path,
  };
}

/**
 * Opens a folder and finds messages in it, newest first. Ids are hashes, so the server cannot
 * search for them: envelopes are read until every id is found. Older copies of one found are left.
 */
export async function findUids(
  connection: ImapConnection,
  path: string,
  ids: ReadonlySet<MessageId>,
  readOnly = false,
): Promise<Map<MessageId, number[]>> {
  const mailbox = await connection.mailboxOpen(path, { readOnly });
  const found = new Map<MessageId, number[]>();
  for (let last = mailbox.exists; last > 0 && found.size < ids.size; last -= SCAN_SIZE) {
    const listed = await connection.fetchAll(`${Math.max(1, last - SCAN_SIZE + 1)}:${last}`, {
      uid: true,
      internalDate: true,
      size: true,
      envelope: true,
    });
    for (const message of listed) {
      const id = messageIdOf(message) as MessageId;
      if (ids.has(id)) found.set(id, [...(found.get(id) ?? []), message.uid]);
    }
  }
  return found;
}

/**
 * Opens each folder kept mail can be in and gives the UIDs found there with their ids, until
 * every id is found. The folder stays open while the caller reads.
 */
export async function* locate(connection: ImapConnection, ids: readonly string[]) {
  const { archive, sent, trash, organized } = await readFolders(connection);
  const left = new Set(ids as readonly MessageId[]);
  for (const path of ["INBOX", archive, ...organized, sent, trash]) {
    if (path === undefined || left.size === 0) continue;
    const found = await findUids(connection, path, left, true);
    for (const id of found.keys()) left.delete(id);
    if (found.size > 0) yield new Map([...found].map(([id, uids]) => [uids[0] as number, id]));
  }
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

/** Changes messages a batch at a time; `changed` hears of each one as its batch succeeds. */
export async function changeInBatches(
  found: ReadonlyMap<MessageId, readonly number[]>,
  change: (uids: number[]) => Promise<Result<void, MailProviderError>>,
  changed: (id: MessageId) => void,
): Promise<Result<void, MailProviderError>> {
  const messages = [...found].flatMap(([id, uids]) => uids.map((uid) => ({ id, uid })));
  for (let start = 0; start < messages.length; start += CHANGE_SIZE) {
    const batch = messages.slice(start, start + CHANGE_SIZE);
    const result = await change(batch.map(({ uid }) => uid));
    if (!result.ok) return result;
    for (const { id } of batch) changed(id);
  }
  return ok(undefined);
}
