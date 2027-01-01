import type { MailProviderError } from "@pochimail/actions/ports/mail-commands";
import { Offline, ProviderFailed } from "@pochimail/kernel/errors";
import type { MessageId } from "@pochimail/kernel/ids";
import { err, ok, type Result } from "@pochimail/kernel/result";
import type { ImapConnection } from "@pochimail/net/egress/imap-connection";
import type { UidHints } from "./hints.ts";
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

const UNREADABLE = ["\\Noselect", "\\NonExistent"];
/** Views a server makes of mail held elsewhere. */
const VIEWS = ["\\All", "\\Flagged"];

export type Folders = Awaited<ReturnType<typeof readFolders>>;

export async function readFolders(connection: ImapConnection) {
  const all = await connection.list();
  const delimiter = all.find((folder) => folder.delimiter)?.delimiter ?? "/";
  const organized = all.filter((folder) => folder.parent.at(-1) === ORGANIZED);
  /** A label is one folder, so the server's separator cannot be part of its name. */
  const folderName = (label: string) => label.replaceAll(delimiter, "-");
  const under = (use: string) => {
    const root = all.find((folder) => folder.specialUse === use)?.path;
    return (path: string) =>
      root !== undefined && (path === root || path.startsWith(`${root}${delimiter}`));
  };
  const [inTrash, inJunk, inDrafts] = [under("\\Trash"), under("\\Junk"), under("\\Drafts")];
  const readable = all.filter(
    (folder) =>
      !UNREADABLE.some((flag) => folder.flags.has(flag)) &&
      !VIEWS.includes(folder.specialUse ?? ""),
  );
  /** Every folder that holds messages, and whether what it holds counts as binned or unsent. */
  const every = readable.map(({ path }) => ({
    path,
    binned: inTrash(path) || inJunk(path),
    draft: inDrafts(path),
  }));
  const sent = all.find((folder) => folder.specialUse === "\\Sent")?.path;
  const archive = all.find((folder) => folder.specialUse === "\\Archive")?.path;
  const first = ["INBOX", sent, archive];
  const rank = (path: string) => (first.indexOf(path) + 1 || first.length + 1) - 1;
  return {
    every,
    /** The folders whose mail is read: all but Trash, Junk and Drafts, INBOX and Sent first. */
    kept: every
      .filter((folder) => !folder.binned && !folder.draft)
      .map((folder) => folder.path)
      .sort((a, b) => rank(a) - rank(b)),
    archive,
    sent,
    trash: all.find((folder) => folder.specialUse === "\\Trash")?.path,
    organized: organized.map((folder) => folder.path),
    labelled: (label: string) =>
      organized.find((folder) => folder.name === folderName(label))?.path,
    createArchive: async () => (await connection.mailboxCreate("Archive")).path,
    createTrash: async () => (await connection.mailboxCreate("Trash")).path,
    createLabelled: async (label: string) =>
      (await connection.mailboxCreate([ORGANIZED, folderName(label)])).path,
  };
}

export const ENVELOPE = { uid: true, internalDate: true, size: true, envelope: true };

export interface Found {
  readonly path: string;
  readonly messages: Map<MessageId, number[]>;
}

/** The hinted UIDs of the open folder that still hold their message. */
async function confirm(
  connection: ImapConnection,
  path: string,
  expected: ReadonlyMap<number, MessageId>,
  hints: UidHints,
): Promise<Map<MessageId, number[]>> {
  const uids = [...expected.keys()];
  const messages = new Map<MessageId, number[]>();
  for (let start = 0; start < uids.length; start += CHANGE_SIZE) {
    const batch = uids.slice(start, start + CHANGE_SIZE);
    for (const message of await connection.fetchAll(batch, ENVELOPE, { uid: true })) {
      const id = messageIdOf(message, hints.accountId) as MessageId;
      if (expected.get(message.uid) === id) messages.set(id, [message.uid]);
    }
  }
  for (const id of expected.values()) if (!messages.has(id)) hints.forget(path, id);
  return messages;
}

/**
 * Finds messages in the open folder, newest first. Ids are hashes, so the server cannot search
 * for them: envelopes are read until every id is found. Older copies of one found are left.
 */
async function scan(
  connection: ImapConnection,
  path: string,
  exists: number,
  ids: ReadonlySet<MessageId>,
  hints: UidHints,
): Promise<Map<MessageId, number[]>> {
  const messages = new Map<MessageId, number[]>();
  for (let last = exists; last > 0 && messages.size < ids.size; last -= SCAN_SIZE) {
    const range = `${Math.max(1, last - SCAN_SIZE + 1)}:${last}`;
    for (const message of await connection.fetchAll(range, ENVELOPE)) {
      const id = messageIdOf(message, hints.accountId) as MessageId;
      if (!ids.has(id)) continue;
      hints.remember(path, id, message.uid);
      messages.set(id, [...(messages.get(id) ?? []), message.uid]);
    }
  }
  return messages;
}

/** One folder, looked at where the hints say or read through. */
async function search(
  connection: ImapConnection,
  path: string,
  ids: ReadonlySet<MessageId>,
  hints: UidHints,
  { hinted, readOnly }: { readonly hinted: boolean; readonly readOnly: boolean },
): Promise<Map<MessageId, number[]>> {
  const expected = hinted ? hints.at(path, ids) : undefined;
  if (ids.size === 0 || expected?.size === 0) return new Map();
  const mailbox = await connection.mailboxOpen(path, { readOnly });
  return expected
    ? confirm(connection, path, expected, hints)
    : scan(connection, path, mailbox.exists, ids, hints);
}

/**
 * Gives where the messages are, a folder at a time and each once: first where they were last
 * seen, then by reading through the folders. The folder stays open while the caller reads.
 */
export async function* locate(
  connection: ImapConnection,
  paths: readonly (string | undefined)[],
  ids: readonly MessageId[],
  hints: UidHints,
  readOnly = false,
): AsyncGenerator<Found> {
  const folders = paths.filter((path) => path !== undefined);
  const left = new Set(ids);
  for (const hinted of [true, false]) {
    for (const path of folders) {
      const messages = await search(connection, path, left, hints, { hinted, readOnly });
      for (const id of messages.keys()) left.delete(id);
      if (messages.size > 0) yield { path, messages };
    }
  }
}

/** Every folder stored mail can be read from, Trash last. */
export async function storedFolders(connection: ImapConnection) {
  const { kept, trash } = await readFolders(connection);
  return [...kept, trash];
}

export const byUid = ({ messages }: Found): Map<number, MessageId> =>
  new Map([...messages].map(([id, uids]) => [uids[0] as number, id]));

/**
 * Moves out of the open folder. Without MOVE, `imapflow` copies, flags and expunges, and only
 * UIDPLUS limits that expunge to these messages: a plain EXPUNGE would destroy other mail.
 */
export async function moveUids(
  connection: ImapConnection,
  uids: number[],
  destination: string,
): Promise<Result<ReadonlyMap<number, number>, MailProviderError>> {
  if (!connection.capabilities.has("MOVE") && !connection.capabilities.has("UIDPLUS"))
    return err(new ProviderFailed("The mail server cannot move mail safely"));
  const moved = await connection.messageMove(uids, destination, { uid: true });
  return moved ? ok(moved.uidMap ?? new Map()) : refused(connection);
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
