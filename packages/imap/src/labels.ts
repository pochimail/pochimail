import type { Command } from "@pochimail/actions/model/action";
import { ProviderFailed } from "@pochimail/kernel/errors";
import type { MessageId } from "@pochimail/kernel/ids";
import { err, ok } from "@pochimail/kernel/result";
import type { ImapConnection } from "@pochimail/net/egress/imap-connection";
import { z } from "zod";
import { FolderOptInRequired } from "./errors.ts";
import { changeInBatches, type Folders, locate, readFolders, refused } from "./folders.ts";
import type { UidHints } from "./hints.ts";
import { type Done, gone, move, type Progress } from "./moves.ts";

export interface LabelSettings {
  /** The server takes `\*` keywords; without them a label is a folder. */
  readonly keywords: boolean;
  readonly allowFolders: boolean;
  /** Where mail moved to a label folder came from, kept in memory for a replay. */
  readonly labelled: Map<MessageId, string>;
  readonly hints: UidHints;
}

/** What an undo of a folder label must know: which mail goes back to Archive, not the Inbox. */
const filedSchema = z.object({ label: z.string(), archived: z.array(z.string()) });

export const filedLabel = (label: string, archived: readonly MessageId[]): string =>
  archived.length === 0 ? label : JSON.stringify({ label, archived });

function readLabel(text: string) {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    value = undefined;
  }
  return filedSchema.safeParse(value).data ?? { label: text, archived: [] };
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
  for await (const { messages } of locate(connection, kept, command.messageIds, hints)) {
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
        progress.set(id, undefined);
        left.delete(id);
      },
    );
    if (!stored.ok) return stored;
  }
  return left.size === 0 ? ok(undefined) : gone();
}

/** Every kept folder but these. */
const except = ({ kept }: Folders, ...paths: (string | undefined)[]) =>
  kept.filter((path) => !paths.includes(path));

/** Only Inbox and Archive mail moves: what the user filed elsewhere stays where they put it. */
async function fileUnder(
  connection: ImapConnection,
  ids: readonly MessageId[],
  label: string,
  { hints, labelled }: LabelSettings,
  progress: Progress,
): Done {
  const folders = await readFolders(connection);
  const destination = folders.labelled(label) ?? (await folders.createLabelled(label));
  const sources = ["INBOX", folders.archive];
  const originOf = (path: string) => (path === folders.archive ? "archive" : "INBOX");
  return move(connection, ids, sources, destination, progress, {
    hints,
    trail: { originOf, memory: labelled, strict: false },
    leaves: except(folders, ...sources, destination),
  });
}

async function unfile(
  connection: ImapConnection,
  ids: readonly MessageId[],
  { label, archived }: z.infer<typeof filedSchema>,
  { hints }: LabelSettings,
  progress: Progress,
): Done {
  const folders = await readFolders(connection);
  const existing = folders.labelled(label);
  const fromArchive = new Set(archived);
  for (const toArchive of [false, true]) {
    const group = ids.filter((id) => fromArchive.has(id) === toArchive);
    if (group.length === 0) continue;
    const archive = toArchive
      ? (folders.archive ?? (await folders.createArchive()))
      : folders.archive;
    const destination = toArchive ? (archive as string) : "INBOX";
    const leaves = except(folders, existing, destination);
    const moved = await move(connection, group, [existing], destination, progress, {
      hints,
      leaves,
    });
    if (!moved.ok) return moved;
  }
  return ok(undefined);
}

export async function organize(
  connection: ImapConnection,
  command: Command,
  settings: LabelSettings,
  progress: Progress,
): Done {
  if (command.label === undefined) return err(new ProviderFailed("A label command needs a label"));
  const filed = readLabel(command.label);
  if (settings.keywords)
    return setKeyword(connection, command, filed.label, progress, settings.hints);
  if (!settings.allowFolders) return err(new FolderOptInRequired());
  const { messageIds } = command;
  return command.kind === "apply-label"
    ? fileUnder(connection, messageIds, filed.label, settings, progress)
    : unfile(connection, messageIds, filed, settings, progress);
}
