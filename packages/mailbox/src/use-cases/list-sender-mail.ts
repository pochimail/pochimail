import type { AsyncResult, CancelSignal } from "@pochimail/kernel/common";
import type { AccountId, MessageId } from "@pochimail/kernel/ids";
import { err, ok } from "@pochimail/kernel/result";
import { z } from "zod";
import { registrableDomain } from "../policies/registrable-domain.ts";
import type { MailReader } from "../ports/mail-reader.ts";

export interface SenderEmail {
  readonly accountId: AccountId;
  readonly messageId: MessageId;
  readonly subject: string;
  readonly receivedAt: string;
}

export interface SenderMailPage {
  readonly emails: readonly SenderEmail[];
  readonly nextCursor: string | null;
}

// Some pages are one small folder, or hold little of the domain: read on, within reason.
const ENOUGH = 20;
const PAGES_PER_CALL = 5;

const positionSchema = z.object({ account: z.int().min(0), page: z.string().nullable() });
type Position = z.infer<typeof positionSchema>;

function positionOf(cursor: string | undefined): Position {
  try {
    return positionSchema.parse(JSON.parse(cursor ?? ""));
  } catch {
    return { account: 0, page: null };
  }
}

/** One page of a domain's mail, newest first: read from each account in turn, nothing stored. */
export class ListSenderMail<E extends Error> {
  constructor(
    private readonly deps: {
      readonly readerOf: (accountId: AccountId) => Pick<MailReader<E>, "searchSender">;
    },
  ) {}

  async execute(
    {
      accountIds,
      domain,
      cursor,
    }: {
      readonly accountIds: readonly AccountId[];
      readonly domain: string;
      readonly cursor?: string | undefined;
    },
    signal: CancelSignal,
  ): AsyncResult<SenderMailPage, E> {
    let at = positionOf(cursor);
    const emails: SenderEmail[] = [];
    for (let read = 0; read < PAGES_PER_CALL && emails.length < ENOUGH; read++) {
      const accountId = accountIds[at.account];
      if (accountId === undefined) break;
      const found = await this.deps.readerOf(accountId).searchSender(domain, at.page, signal);
      if (!found.ok) return err(found.error);
      for (const message of found.value.messages) {
        if (message.trashed || registrableDomain(message.from) !== domain) continue;
        const { id: messageId, subject, receivedAt } = message;
        emails.push({ accountId, messageId, subject, receivedAt });
      }
      const { next } = found.value;
      at = next === null ? { account: at.account + 1, page: null } : { ...at, page: next };
    }
    const more = accountIds[at.account] !== undefined;
    emails.sort((a, b) => b.receivedAt.localeCompare(a.receivedAt));
    return ok({ emails, nextCursor: more ? JSON.stringify(at) : null });
  }
}
