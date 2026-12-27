import { type Command, inverseOf } from "@pochimail/actions/model/action";
import type { AppliedCommand, MailProviderError } from "@pochimail/actions/ports/mail-commands";
import { Cancelled, ProviderFailed } from "@pochimail/kernel/errors";
import type { MessageId } from "@pochimail/kernel/ids";
import { err, ok, type Result } from "@pochimail/kernel/result";
import type { ImapConnection } from "@pochimail/net/egress/imap-connection";
import type { OneClickError, OneClickHeaders } from "@pochimail/net/egress/one-click-unsubscribe";
import { z } from "zod";
import { FolderOptInRequired } from "./errors.ts";
import { findUids, moveUids, readFolders, refused } from "./folders.ts";
import { readHeaders, UNSUBSCRIBE_HEADERS } from "./mapping.ts";

export type OneClickSender = (headers: OneClickHeaders) => Promise<Result<void, OneClickError>>;

export interface CommandSettings {
  /** The server takes `\*` keywords; without them a label is a folder. */
  readonly keywords: boolean;
  readonly allowFolders: boolean;
  readonly unsubscribe: OneClickSender | undefined;
}

type Done = Promise<Result<void, MailProviderError>>;

/** The messages a command has dealt with, and the folder each was moved out of. */
type Progress = Map<MessageId, string | undefined>;

const gone = () => err(new ProviderFailed("A message is no longer where it was"));

/** Kept in the label of `untrash`, the only place the inverse can say where mail came from. */
const originsSchema = z.record(z.string(), z.array(z.string()));

function parseOrigins(label: string | undefined): Map<string, string> {
  let value: unknown;
  try {
    value = JSON.parse(label ?? "{}");
  } catch {
    value = {};
  }
  const folders = originsSchema.safeParse(value).data ?? {};
  return new Map(Object.entries(folders).flatMap(([path, ids]) => ids.map((id) => [id, path])));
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

/** Moving a message that is already at the destination counts, so a replayed command succeeds. */
async function move(
  connection: ImapConnection,
  ids: readonly MessageId[],
  sources: readonly (string | undefined)[],
  destination: string,
  progress: Progress,
): Done {
  const left = new Set(ids);
  for (const source of sources) {
    if (source === undefined || left.size === 0) continue;
    const found = await findUids(connection, source, left);
    if (found.size === 0) continue;
    const moved = await moveUids(connection, [...found.values()].flat(), destination);
    if (!moved.ok) return moved;
    for (const id of found.keys()) {
      progress.set(id, source);
      left.delete(id);
    }
  }
  if (left.size === 0) return ok(undefined);
  for (const id of (await findUids(connection, destination, left)).keys()) {
    progress.set(id, undefined);
    left.delete(id);
  }
  return left.size === 0 ? ok(undefined) : gone();
}

async function untrash(connection: ImapConnection, command: Command, progress: Progress): Done {
  const folders = await readFolders(connection);
  const origins = parseOrigins(command.label);
  const groups = new Map<string, MessageId[]>();
  for (const id of command.messageIds) {
    const to = origins.get(id) ?? "INBOX";
    groups.set(to, [...(groups.get(to) ?? []), id]);
  }
  for (const [destination, ids] of groups) {
    const moved = await move(connection, ids, [folders.trash], destination, progress);
    if (!moved.ok) return moved;
  }
  return ok(undefined);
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
): Done {
  const { archive } = await readFolders(connection);
  const left = new Set(command.messageIds);
  for (const path of ["INBOX", archive]) {
    if (path === undefined || left.size === 0) continue;
    const found = await findUids(connection, path, left);
    if (found.size === 0) continue;
    const uids = [...found.values()].flat();
    const flags = [keywordOf(label)];
    const stored =
      command.kind === "apply-label"
        ? await connection.messageFlagsAdd(uids, flags, { uid: true })
        : await connection.messageFlagsRemove(uids, flags, { uid: true });
    if (!stored) return refused(connection);
    for (const id of found.keys()) {
      progress.set(id, path);
      left.delete(id);
    }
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
  if (settings.keywords) return setKeyword(connection, command, label, progress);
  if (!settings.allowFolders) return err(new FolderOptInRequired());
  const folders = await readFolders(connection);
  const existing = folders.labelled(label);
  if (kind === "apply-label") {
    const destination = existing ?? (await folders.createLabelled(label));
    return move(connection, messageIds, ["INBOX"], destination, progress);
  }
  return move(connection, messageIds, [existing], "INBOX", progress);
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
): Done {
  if (send === undefined) return err(new ProviderFailed("Unsubscribe is not available"));
  const { archive } = await readFolders(connection);
  const left = new Set(ids);
  const sent = new Map<string, boolean>();
  for (const path of ["INBOX", archive]) {
    if (path === undefined || left.size === 0) continue;
    for (const [id, [uid]] of await findUids(connection, path, left)) {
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
      return move(connection, ids, ["INBOX"], archive, progress);
    }
    case "unarchive": {
      const { archive } = await readFolders(connection);
      return move(connection, ids, [archive], "INBOX", progress);
    }
    case "trash": {
      const { trash, archive, organized } = await readFolders(connection);
      if (trash === undefined) return err(new ProviderFailed("The mail server has no Trash"));
      return move(connection, ids, ["INBOX", archive, ...organized], trash, progress);
    }
    case "untrash":
      return untrash(connection, command, progress);
    case "apply-label":
    case "remove-label":
      return organize(connection, command, settings, progress);
    case "unsubscribe":
      return unsubscribe(connection, ids, settings.unsubscribe, progress);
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
