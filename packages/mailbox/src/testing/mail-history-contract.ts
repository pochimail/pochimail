import { createCancelSource } from "@pochimail/kernel/common";
import { unwrap } from "@pochimail/kernel/result";
import { type Check, check, registerContract } from "@pochimail/kernel/testing/contract";
import { expect } from "vitest";
import type { IncomingMessage } from "../model/message.ts";
import type { MailCountPage, MailHistory, ReadSince } from "../ports/mail-history.ts";
import type { MailReader, SyncCursor } from "../ports/mail-reader.ts";
import { makeIncoming } from "./mailbox-repository-contract.ts";

export interface MailHistoryHarness {
  readonly provider: MailHistory & Pick<MailReader, "sync">;
  deliver(...messages: IncomingMessage[]): void | Promise<void>;
  /** A position in the shape saved before a date could be chosen, with nothing read yet. */
  readonly legacyCursor: SyncCursor;
}

const live = () => createCancelSource().signal;

const day = (n: number) => new Date(Date.UTC(2026, 0, n)).toISOString();
const mail = (n: number) => makeIncoming(n, { receivedAt: day(n) });
const ids = (...n: number[]) => n.map((each) => mail(each).id).sort();

async function read(provider: MailHistoryHarness["provider"], from: SyncCursor | null) {
  const found: string[] = [];
  let cursor = from;
  for (let guard = 0; guard < 100; guard++) {
    const batch = unwrap(await provider.sync(cursor, live()));
    found.push(...batch.messages.map((m) => m.id));
    cursor = batch.nextCursor;
    if (!batch.hasMore) return { ids: found.sort(), cursor };
  }
  throw new Error("sync never finished");
}

async function count(provider: MailHistory, since: readonly ReadSince[]) {
  let page: MailCountPage = unwrap(await provider.countSince(since, null, live()));
  for (let guard = 0; page.next !== null && guard < 100; guard++)
    page = unwrap(await provider.countSince(since, page.next, live()));
  return page.depths;
}

const historyChecks: readonly Check<MailHistoryHarness>[] = [
  check(
    "counts the mail on or after each date, and all of it for no date (guards a wrong number at the choice)",
    async ({ provider, deliver }) => {
      await deliver(...[1, 2, 3, 4, 5].map(mail));
      expect(await count(provider, [day(4), day(2), null])).toEqual(
        [2, 4, 5].map((found) => ({ found, final: true })),
      );
    },
  ),
  check(
    "reads from the chosen date, that day included, and no older (guards reading what was not asked)",
    async ({ provider, deliver }) => {
      await deliver(...[2, 3, 4, 5].map(mail));
      const first = await read(provider, provider.readingFrom(null, day(3)));
      expect(first.ids).toEqual(ids(3, 4, 5));
      expect(provider.sinceOf(first.cursor)).toBe(day(3));
      // Old mail that shows up later, as an import does, is as old as it says.
      await deliver(mail(1), mail(6));
      expect((await read(provider, first.cursor)).ids).toEqual(ids(6));
    },
  ),
  check(
    "reading further back reads the older mail and what arrived, each once (guards a second full read, or lost new mail)",
    async ({ provider, deliver }) => {
      await deliver(...[1, 2, 3, 4, 5].map(mail));
      const first = await read(provider, provider.readingFrom(null, day(4)));
      await deliver(mail(6));
      const further = await read(provider, provider.readingFrom(first.cursor, day(2)));
      expect(further.ids).toEqual(ids(2, 3, 6));
      expect(provider.sinceOf(further.cursor)).toBe(day(2));
      const rest = await read(provider, provider.readingFrom(further.cursor, null));
      expect(rest.ids).toEqual(ids(1));
      expect(provider.sinceOf(rest.cursor)).toBeNull();
    },
  ),
  check(
    "reading further back during the first read leaves nothing out (guards a gap where the walk was)",
    async ({ provider, deliver }) => {
      await deliver(...[1, 2, 3, 4, 5, 6, 7].map(mail));
      const started = unwrap(await provider.sync(provider.readingFrom(null, day(4)), live()));
      const rest = await read(provider, provider.readingFrom(started.nextCursor, day(2)));
      const seen = new Set([...started.messages.map((m) => m.id), ...rest.ids]);
      expect([...seen].sort()).toEqual(ids(2, 3, 4, 5, 6, 7));
    },
  ),
  check(
    "a position never reads less far than it did (guards newer mail dropped from later changes)",
    async ({ provider }) => {
      const further = provider.readingFrom(null, day(2));
      expect(provider.sinceOf(provider.readingFrom(further, day(4)))).toBe(day(2));
      const everything = provider.readingFrom(null, null);
      expect(provider.sinceOf(provider.readingFrom(everything, day(4)))).toBeNull();
    },
  ),
  check(
    "a position saved before dates could be chosen reads everything (guards an update that forgets old mail)",
    async ({ provider, deliver, legacyCursor }) => {
      expect(provider.sinceOf(null)).toBeNull();
      expect(provider.sinceOf(legacyCursor)).toBeNull();
      await deliver(mail(1), mail(2), mail(3));
      expect((await read(provider, legacyCursor)).ids).toEqual(ids(1, 2, 3));
      const asked = provider.readingFrom(legacyCursor, day(2));
      expect(provider.sinceOf(asked)).toBeNull();
      expect((await read(provider, asked)).ids).toEqual(ids(1, 2, 3));
    },
  ),
];

export function mailHistoryContract(
  make: () => MailHistoryHarness | Promise<MailHistoryHarness>,
): void {
  registerContract("MailHistory contract", historyChecks, make);
}
