import type { Command } from "@pochimail/actions/model/action";
import type { AccountId, MessageId } from "@pochimail/kernel/ids";
import { unwrap } from "@pochimail/kernel/result";
import { type Check, check, registerContract } from "@pochimail/kernel/testing/contract";
import type { IncomingMessage } from "@pochimail/mailbox/model/message";
import type { SyncCursor } from "@pochimail/mailbox/ports/mail-reader";
import type { MailProvider } from "@pochimail/workflows/ports/mail-provider";
import { expect } from "vitest";
import { ACCOUNT_1, ACCOUNT_2, makeIncomingMessage } from "./fixtures.ts";

export interface MailProviderHarness {
  readonly provider: MailProvider;
  deliver(...messages: IncomingMessage[]): void | Promise<void>;
}

const live = () => new AbortController().signal;
const id = (n: number) => `msg-${n}` as MessageId;

async function syncAll(provider: MailProvider, from: SyncCursor | null) {
  const messages: IncomingMessage[] = [];
  let cursor = from;
  for (let guard = 0; guard < 100; guard++) {
    const batch = unwrap(await provider.sync(cursor, live()));
    messages.push(...batch.messages);
    cursor = batch.nextCursor;
    if (!batch.hasMore) return { messages, cursor };
  }
  throw new Error("sync never finished");
}

const mailProviderChecks: readonly Check<MailProviderHarness>[] = [
  check(
    "a first sync returns every message across pages (guards a backfill that stops early)",
    async ({ provider, deliver }) => {
      await deliver(...[1, 2, 3, 4, 5].map((n) => makeIncomingMessage(n)));
      const { messages } = await syncAll(provider, null);
      expect(messages.map((m) => m.id).sort()).toEqual([1, 2, 3, 4, 5].map(id).sort());
    },
  ),
  check(
    "syncing from the last cursor returns only new mail (guards re-importing the whole mailbox)",
    async ({ provider, deliver }) => {
      await deliver(makeIncomingMessage(1), makeIncomingMessage(2));
      const first = await syncAll(provider, null);
      await deliver(makeIncomingMessage(3));
      const second = await syncAll(provider, first.cursor);
      expect(second.messages.map((m) => m.id)).toEqual([id(3)]);
    },
  ),
  check(
    "applyCommands answers each command in order and records an inverse for the reversible ones (guards undo that has to guess)",
    async ({ provider, deliver }) => {
      await deliver(makeIncomingMessage(1), makeIncomingMessage(2, { hasListUnsubscribe: true }));
      const commands: Command[] = [
        { kind: "archive", messageIds: [id(1)] },
        { kind: "unsubscribe", messageIds: [id(2)] },
      ];
      const out = unwrap(await provider.applyCommands(commands, live()));
      expect(out.map((a) => a.command)).toEqual(commands);
      expect(out[0]?.inverse).toEqual({ kind: "unarchive", messageIds: [id(1)] });
      expect(out[1]?.inverse).toBeNull();
    },
  ),
  check(
    "every call is Cancelled when the signal is already aborted (guards provider calls after cancel)",
    async ({ provider }) => {
      const c = new AbortController();
      c.abort();
      const results = [
        await provider.sync(null, c.signal),
        await provider.applyCommands([{ kind: "archive", messageIds: [id(1)] }], c.signal),
      ];
      for (const r of results) {
        expect(r.ok).toBe(false);
        if (!r.ok) expect(r.error.code).toBe("operation.cancelled");
      }
    },
  ),
];

export function mailProviderContract(
  make: () => MailProviderHarness | Promise<MailProviderHarness>,
): void {
  registerContract("MailProvider contract", mailProviderChecks, make);
}

export interface MailUndoHarness extends MailProviderHarness {
  /** Where the server holds a message, in any form that compares. */
  placeOf(id: MessageId): string;
}

const undoChecks: readonly Check<MailUndoHarness>[] = [
  check(
    "undoing Trash puts each message back where it was (guards archived mail restored to the Inbox)",
    async ({ provider, deliver, placeOf }) => {
      await deliver(makeIncomingMessage(1), makeIncomingMessage(2));
      await syncAll(provider, null);
      unwrap(await provider.applyCommands([{ kind: "archive", messageIds: [id(2)] }], live()));
      const before = [id(1), id(2)].map(placeOf);
      const trashed = unwrap(
        await provider.applyCommands([{ kind: "trash", messageIds: [id(1), id(2)] }], live()),
      );
      unwrap(
        await provider.applyCommands(
          trashed.flatMap((a) => a.inverse ?? []),
          live(),
        ),
      );
      expect([id(1), id(2)].map(placeOf)).toEqual(before);
    },
  ),
];

export function mailUndoContract(make: () => MailUndoHarness | Promise<MailUndoHarness>): void {
  registerContract("MailProvider undo contract", undoChecks, make);
}

const sizeChecks: readonly Check<MailProviderHarness>[] = [
  check(
    "a synced message says its size (guards an account with no space figure)",
    async ({ provider, deliver }) => {
      await deliver(makeIncomingMessage(1));
      const { messages } = await syncAll(provider, null);
      expect(messages[0]?.size).toBeGreaterThan(0);
    },
  ),
];

export function mailSizeContract(
  make: () => MailProviderHarness | Promise<MailProviderHarness>,
): void {
  registerContract("MailProvider size contract", sizeChecks, make);
}

/** Delivers one email to a mailbox of its own for this account, and returns what a first sync reads. */
export type DeliverToAccount = (
  accountId: AccountId,
  mail: IncomingMessage,
) => Promise<readonly IncomingMessage[]>;

const accountChecks: readonly Check<DeliverToAccount>[] = [
  check(
    "two accounts receiving the same mail keep separate messages (guards one account overwriting the other's)",
    async (deliver) => {
      const [first] = await deliver(ACCOUNT_1, makeIncomingMessage(1));
      const [second] = await deliver(ACCOUNT_2, makeIncomingMessage(1));
      expect([first?.accountId, second?.accountId]).toEqual([ACCOUNT_1, ACCOUNT_2]);
      expect(second?.id).not.toBe(first?.id);
      expect(second?.threadId).not.toBe(first?.threadId);
    },
  ),
];

/** Messages are stored by their id alone, so an adapter's ids must differ between accounts. */
export function mailAccountsContract(deliver: DeliverToAccount): void {
  registerContract("MailProvider accounts contract", accountChecks, () => deliver);
}
