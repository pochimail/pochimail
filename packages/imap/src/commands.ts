import { type Command, inverseOf } from "@pochimail/actions/model/action";
import type { AppliedCommand } from "@pochimail/actions/ports/mail-commands";
import { Cancelled, ProviderFailed } from "@pochimail/kernel/errors";
import type { MessageId } from "@pochimail/kernel/ids";
import { err, ok } from "@pochimail/kernel/result";
import type { ImapConnection } from "@pochimail/net/egress/imap-connection";
import type { OneClickSender } from "@pochimail/net/egress/one-click-unsubscribe";
import { FolderOptInRequired } from "./errors.ts";
import { changeInBatches, locate, readFolders, refused } from "./folders.ts";
import type { UidHints } from "./hints.ts";
import { readHeaders, UNSUBSCRIBE_HEADERS } from "./mapping.ts";
import { type Done, gone, move, type Progress, trash, untrash } from "./moves.ts";

export interface CommandSettings {
  /** The server takes `\*` keywords; without them a label is a folder. */
  readonly keywords: boolean;
  readonly allowFolders: boolean;
  readonly unsubscribe: OneClickSender | undefined;
  /** Where mail sent to Trash came from, kept in memory for a replay whose reply was lost. */
  readonly trashed: Map<MessageId, string>;
  readonly hints: UidHints;
}

function appliedOf(command: Command, progress: Progress): AppliedCommand {
  const messageIds = command.messageIds.filter((id) => progress.has(id));
  const done =
    messageIds.length === command.messageIds.length ? command : { ...command, messageIds };
  const inverse = inverseOf(done);
  const origins: Record<string, MessageId[]> = {};
  for (const id of messageIds) {
    const from = progress.get(id);
    if (command.kind === "trash" && from !== undefined && from !== "INBOX")
      origins[from] = [...(origins[from] ?? []), id];
  }
  if (inverse === null || Object.keys(origins).length === 0) return { command: done, inverse };
  return { command: done, inverse: { ...inverse, label: JSON.stringify(origins) } };
}

/** A keyword is an IMAP atom; anything else in a label is written as `=` and its bytes. */
const keywordOf = (label: string) =>
  label.replace(/[^A-Za-z0-9._/-]/gu, (char) =>
    [...Buffer.from(char)].map((byte) => `=${byte.toString(16).padStart(2, "0")}`).join(""),
  );

async function setKeyword(
  connection: ImapConnection,
  command: Command,
  label: string,
  progress: Progress,
  hints: UidHints,
): Done {
  const { kept } = await readFolders(connection);
  const left = new Set(command.messageIds);
  for await (const { path, messages } of locate(connection, kept, command.messageIds, hints)) {
    const flags = [keywordOf(label)];
    const stored = await changeInBatches(
      messages,
      async (uids) => {
        const done =
          command.kind === "apply-label"
            ? await connection.messageFlagsAdd(uids, flags, { uid: true })
            : await connection.messageFlagsRemove(uids, flags, { uid: true });
        return done ? ok(undefined) : refused(connection);
      },
      (id) => {
        progress.set(id, path);
        left.delete(id);
      },
    );
    if (!stored.ok) return stored;
  }
  return left.size === 0 ? ok(undefined) : gone();
}

async function organize(
  connection: ImapConnection,
  command: Command,
  settings: CommandSettings,
  progress: Progress,
): Done {
  const { label, messageIds, kind } = command;
  if (label === undefined) return err(new ProviderFailed("A label command needs a label"));
  const { hints } = settings;
  if (settings.keywords) return setKeyword(connection, command, label, progress, hints);
  if (!settings.allowFolders) return err(new FolderOptInRequired());
  const folders = await readFolders(connection);
  const existing = folders.labelled(label);
  if (kind === "apply-label") {
    const destination = existing ?? (await folders.createLabelled(label));
    const options = { hints, stays: [folders.sent] };
    return move(connection, messageIds, ["INBOX"], destination, progress, options);
  }
  const options = { hints, stays: [folders.sent] };
  return move(connection, messageIds, [existing], "INBOX", progress, options);
}

/** One request per sender: `sent` remembers what each unsubscribe target answered. */
async function sendOnce(
  connection: ImapConnection,
  uid: number,
  send: OneClickSender,
  sent: Map<string, boolean>,
): Promise<boolean> {
  const message = await connection.fetchOne(
    String(uid),
    { headers: UNSUBSCRIBE_HEADERS },
    { uid: true },
  );
  const found = readHeaders(message ? message.headers : undefined);
  const target = found.get("list-unsubscribe");
  if (target === undefined) return false;
  const known = sent.get(target);
  if (known !== undefined) return known;
  const outcome = await send({
    listUnsubscribe: target,
    listUnsubscribePost: found.get("list-unsubscribe-post"),
  });
  sent.set(target, outcome.ok);
  return outcome.ok;
}

async function unsubscribe(
  connection: ImapConnection,
  ids: readonly MessageId[],
  send: OneClickSender | undefined,
  progress: Progress,
  hints: UidHints,
): Done {
  if (send === undefined) return err(new ProviderFailed("Unsubscribe is not available"));
  const { kept } = await readFolders(connection);
  const left = new Set(ids);
  const sent = new Map<string, boolean>();
  for await (const { path, messages } of locate(connection, kept, ids, hints)) {
    for (const [id, [uid]] of messages) {
      if (uid === undefined || !(await sendOnce(connection, uid, send, sent))) continue;
      progress.set(id, path);
      left.delete(id);
    }
  }
  return left.size === 0
    ? ok(undefined)
    : err(new ProviderFailed("Some senders could not be unsubscribed"));
}

async function run(
  connection: ImapConnection,
  command: Command,
  settings: CommandSettings,
  progress: Progress,
): Done {
  const ids = command.messageIds;
  switch (command.kind) {
    case "archive": {
      const folders = await readFolders(connection);
      const archive = folders.archive ?? (await folders.createArchive());
      const stays = folders.kept.filter((path) => path !== "INBOX" && path !== archive);
      const options = { hints: settings.hints, stays };
      return move(connection, ids, ["INBOX"], archive, progress, options);
    }
    case "unarchive": {
      const { archive, kept } = await readFolders(connection);
      const stays = kept.filter((path) => path !== "INBOX" && path !== archive);
      const options = { hints: settings.hints, stays };
      return move(connection, ids, [archive], "INBOX", progress, options);
    }
    case "trash":
      return trash(connection, ids, settings.trashed, progress, settings.hints);
    case "untrash":
      return untrash(connection, command, progress, settings.hints);
    case "apply-label":
    case "remove-label":
      return organize(connection, command, settings, progress);
    case "unsubscribe":
      return unsubscribe(connection, ids, settings.unsubscribe, progress, settings.hints);
    default:
      for (const id of ids) progress.set(id, undefined);
      return ok(undefined);
  }
}

/** Appends to `applied` as it goes, so a failure or a dropped connection keeps what was done. */
export async function applyCommands(
  connection: ImapConnection,
  commands: readonly Command[],
  settings: CommandSettings,
  signal: { readonly aborted: boolean },
  applied: AppliedCommand[],
): Done {
  for (const command of commands) {
    if (signal.aborted) return err(new Cancelled());
    const progress: Progress = new Map();
    try {
      const result = await run(connection, command, settings, progress);
      if (!result.ok) return result;
    } finally {
      if (progress.size > 0) applied.push(appliedOf(command, progress));
    }
  }
  return ok(undefined);
}
