import type { Command } from "@pochimail/actions/model/action";
import type { MailProviderError } from "@pochimail/actions/ports/mail-commands";
import { ProviderFailed } from "@pochimail/kernel/errors";
import type { MessageId } from "@pochimail/kernel/ids";
import { err, ok, type Result } from "@pochimail/kernel/result";
import type { ImapConnection } from "@pochimail/net/egress/imap-connection";
import { z } from "zod";
import { changeInBatches, type Found, locate, moveUids, readFolders } from "./folders.ts";
import type { UidHints } from "./hints.ts";
import { imapId } from "./mapping.ts";

export type Done = Promise<Result<void, MailProviderError>>;

/** The messages a command has dealt with and, for `trash`, the origin of each. */
export type Progress = Map<MessageId, string | undefined>;

export const gone = () => err(new ProviderFailed("A message is no longer where it was"));

/**
 * Kept in the label of `untrash`, the only place the inverse can say where mail came from.
 * A folder name is the user's own text, so an origin is `archive` or a folder's hash (ADR 0014).
 */
const originsSchema = z.record(z.string(), z.array(z.string()));

function parseOrigins(label: string | undefined): Map<string, string> {
  let value: unknown;
  try {
    value = JSON.parse(label ?? "{}");
  } catch {
    value = {};
  }
  const origins = originsSchema.safeParse(value).data ?? {};
  return new Map(Object.entries(origins).flatMap(([origin, ids]) => ids.map((id) => [id, origin])));
}

/** How a move names and remembers where each message came from. */
export interface Trail {
  readonly originOf: (path: string) => string;
  readonly memory: Map<MessageId, string>;
  /** Fails on mail found at the destination that it does not remember, instead of leaving it. */
  readonly strict: boolean;
}

async function moveFrom(
  connection: ImapConnection,
  { path: source, messages }: Found,
  destination: string,
  left: Set<MessageId>,
  progress: Progress,
  { trail, hints }: MoveOptions,
): Done {
  const origin = trail?.originOf(source);
  for (const id of messages.keys()) if (origin !== undefined) trail?.memory.set(id, origin);
  const idAt = new Map(
    [...messages].flatMap(([id, uids]) => uids.map((uid) => [uid, id] as const)),
  );
  return changeInBatches(
    messages,
    async (uids) => {
      const moved = await moveUids(connection, uids, destination);
      if (!moved.ok) return moved;
      for (const uid of uids) {
        const id = idAt.get(uid) as MessageId;
        const now = moved.value.get(uid);
        hints.forget(source, id);
        if (now !== undefined) hints.remember(destination, id, now);
      }
      return ok(undefined);
    },
    (id) => {
      progress.set(id, origin);
      left.delete(id);
    },
  );
}

/** Mail that needs no move; a trail is given for mail already at the destination. */
function countThere(
  { messages }: Found,
  trail: Trail | undefined,
  left: Set<MessageId>,
  progress: Progress,
): Result<void, MailProviderError> {
  for (const id of messages.keys()) {
    const origin = trail?.memory.get(id);
    if (trail?.strict && origin === undefined)
      return err(new ProviderFailed("A message is already in Trash, from an unknown folder"));
    if (!trail || origin !== undefined) progress.set(id, origin);
    left.delete(id);
  }
  return ok(undefined);
}

interface MoveOptions {
  readonly hints: UidHints;
  readonly trail?: Trail;
  /** Folders whose mail stays put and counts as done: Sent is neither filed nor archived. */
  readonly stays?: readonly (string | undefined)[];
  /** Folders whose mail stays put, unchanged: nothing is logged for it, so no undo moves it. */
  readonly leaves?: readonly (string | undefined)[];
}

/**
 * Moving a message that is already at the destination counts, so a replayed command succeeds.
 * With a trail it only counts when its origin is remembered: undo must never guess one.
 */
export async function move(
  connection: ImapConnection,
  ids: readonly MessageId[],
  sources: readonly (string | undefined)[],
  destination: string,
  progress: Progress,
  options: MoveOptions,
): Done {
  const { hints, trail, stays = [], leaves = [] } = options;
  const left = new Set(ids);
  for await (const found of locate(connection, sources, ids, hints)) {
    const done = await moveFrom(connection, found, destination, left, progress, options);
    if (!done.ok) return done;
  }
  // Only mail that no source holds can count as done.
  for await (const found of locate(connection, [...stays, destination], [...left], hints)) {
    const there = found.path === destination ? trail : undefined;
    const done = countThere(found, there, left, progress);
    if (!done.ok) return done;
  }
  for await (const { messages } of locate(connection, leaves, [...left], hints))
    for (const id of messages.keys()) left.delete(id);
  return left.size === 0 ? ok(undefined) : gone();
}

export async function trash(
  connection: ImapConnection,
  ids: readonly MessageId[],
  memory: Map<MessageId, string>,
  progress: Progress,
  hints: UidHints,
): Done {
  const folders = await readFolders(connection);
  const destination = folders.trash ?? (await folders.createTrash());
  const originOf = (path: string) => {
    if (path === "INBOX") return path;
    return path === folders.archive ? "archive" : imapId(path);
  };
  const trail = { originOf, memory, strict: true };
  return move(connection, ids, folders.kept, destination, progress, { hints, trail });
}

export async function untrash(
  connection: ImapConnection,
  command: Command,
  progress: Progress,
  hints: UidHints,
): Done {
  const folders = await readFolders(connection);
  const origins = parseOrigins(command.label);
  const groups = new Map<string, MessageId[]>();
  for (const id of command.messageIds) {
    const origin = origins.get(id) ?? "INBOX";
    groups.set(origin, [...(groups.get(origin) ?? []), id]);
  }
  for (const [origin, ids] of groups) {
    let destination: string | undefined = "INBOX";
    if (origin === "archive") destination = folders.archive ?? (await folders.createArchive());
    else if (origin !== "INBOX") destination = folders.kept.find((path) => imapId(path) === origin);
    if (destination === undefined)
      return err(new ProviderFailed("The folder a message came from no longer exists"));
    const moved = await move(connection, ids, [folders.trash], destination, progress, { hints });
    if (!moved.ok) return moved;
  }
  return ok(undefined);
}
