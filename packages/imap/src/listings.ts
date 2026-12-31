import type { MailProviderError } from "@pochimail/actions/ports/mail-commands";
import { ProviderFailed } from "@pochimail/kernel/errors";
import type { AccountId, MessageId } from "@pochimail/kernel/ids";
import { err, ok, type Result } from "@pochimail/kernel/result";
import type { MailboxPlace, MailboxStatePage } from "@pochimail/mailbox/ports/mail-reader";
import type { ImapConnection } from "@pochimail/net/egress/imap-connection";
import { z } from "zod";
import { ENVELOPE, readFolders } from "./folders.ts";
import { messageIdOf } from "./mapping.ts";

const BATCH_SIZE = 1_000;

const listingsSchema = z
  .array(z.object({ place: z.enum(["inbox", "trash", "kept"]), path: z.string() }))
  .min(1);

interface Known {
  readonly uidValidity: string;
  readonly ids: ReadonlyMap<number, MessageId>;
}

const placeOf = (path: string, binned: boolean): MailboxPlace => {
  if (binned) return "trash";
  return path === "INBOX" ? "inbox" : "kept";
};

function parsedPage(page: string) {
  try {
    return listingsSchema.safeParse(JSON.parse(page)).data;
  } catch {
    return undefined;
  }
}

/**
 * Says which messages each folder holds. Ids are hashes of headers, so each new UID is read
 * once and remembered in memory: a UID names the same message while UIDVALIDITY stands.
 */
export class Listings {
  private readonly known = new Map<string, Known>();

  constructor(private readonly accountId: AccountId) {}

  private async idsIn(connection: ImapConnection, path: string): Promise<MessageId[] | false> {
    const mailbox = await connection.mailboxOpen(path, { readOnly: true });
    const uidValidity = String(mailbox.uidValidity);
    const before = this.known.get(path);
    const cached = before?.uidValidity === uidValidity ? before.ids : undefined;
    const uids = mailbox.exists === 0 ? [] : await connection.search({ all: true }, { uid: true });
    if (!uids) return false;
    const ids = new Map<number, MessageId>();
    const unread: number[] = [];
    for (const uid of uids) {
      const id = cached?.get(uid);
      if (id === undefined) unread.push(uid);
      else ids.set(uid, id);
    }
    for (let start = 0; start < unread.length; start += BATCH_SIZE) {
      const batch = unread.slice(start, start + BATCH_SIZE);
      for (const message of await connection.fetchAll(batch, ENVELOPE, { uid: true }))
        ids.set(message.uid, messageIdOf(message, this.accountId) as MessageId);
      this.known.set(path, { uidValidity, ids });
    }
    this.known.set(path, { uidValidity, ids });
    return [...new Set(ids.values())];
  }

  /** One folder a page; the token holds the folders still to read, the current one first. */
  async page(
    connection: ImapConnection,
    page: string | null,
  ): Promise<Result<MailboxStatePage, MailProviderError>> {
    let listings = page === null ? undefined : parsedPage(page);
    if (page === null) {
      const { every } = await readFolders(connection);
      listings = every
        .filter((folder) => !folder.draft)
        .map(({ path, binned }) => ({ place: placeOf(path, binned), path }));
    }
    const [at, ...rest] = listings ?? [];
    if (at === undefined) return err(new ProviderFailed("Unexpected mail state page"));
    const ids = await this.idsIn(connection, at.path);
    if (!ids) return err(new ProviderFailed("The mail server refused the search"));
    return ok({ place: at.place, ids, next: rest.length === 0 ? null : JSON.stringify(rest) });
  }

  /** Which of these no folder holds. */
  async missing(
    connection: ImapConnection,
    wanted: readonly MessageId[],
  ): Promise<Result<readonly MessageId[], MailProviderError>> {
    const left = new Set(wanted);
    const { every } = await readFolders(connection);
    for (const { path } of every) {
      if (left.size === 0) break;
      const ids = await this.idsIn(connection, path);
      if (!ids) return err(new ProviderFailed("The mail server refused the search"));
      for (const id of ids) left.delete(id);
    }
    return ok([...left]);
  }
}
