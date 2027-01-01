import type { Command } from "@pochimail/actions/model/action";
import type { AccountId, MessageId } from "@pochimail/kernel/ids";
import { unwrap } from "@pochimail/kernel/result";
import { type Check, check, registerContract } from "@pochimail/kernel/testing/contract";
import type { IncomingMessage } from "@pochimail/mailbox/model/message";
import type { MailMatches, SyncCursor } from "@pochimail/mailbox/ports/mail-reader";
import type { MailProvider } from "@pochimail/workflows/ports/mail-provider";
import { ReadMailboxState } from "@pochimail/workflows/use-cases/read-mailbox-state";
import { RunIncrementalSync } from "@pochimail/workflows/use-cases/run-incremental-sync";
import { expect } from "vitest";
import { createFakeClock } from "./fake-clock.ts";
import { ACCOUNT_1, ACCOUNT_2, makeAccount, makeIncomingMessage, WS_A } from "./fixtures.ts";
import { createInMemoryUnitOfWork } from "./in-memory-store.ts";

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

export interface MailChangesHarness extends MailProviderHarness {
  /** What the user does in another mail app. */
  readonly elsewhere: Record<"archive" | "trash" | "delete" | "read", (id: MessageId) => void>;
}

/** The store after a sync and, where one is due, a new read of where mail is. */
function follower(provider: MailProvider) {
  const { uow } = createInMemoryUnitOfWork();
  const clock = createFakeClock();
  const request = { workspaceId: WS_A, accountId: ACCOUNT_1 };
  const sync = new RunIncrementalSync({ uow, provider, clock });
  const places = new ReadMailboxState({ uow, provider, pause: async () => {} });
  return {
    async connect() {
      unwrap(await uow.run((tx) => tx.repositories.accounts.save(makeAccount())));
    },
    async follow() {
      unwrap(await sync.execute(request, live()));
      unwrap(await places.execute(request, live()));
      const stored = unwrap(await uow.reads.messages.query(WS_A, { ...request, limit: 100 }));
      return new Map(stored.items.map((m) => [m.id, m]));
    },
  };
}

const changeChecks: readonly Check<MailChangesHarness>[] = [
  check(
    "mail archived, trashed, deleted or read elsewhere is followed (guards offering mail that is no longer there)",
    async ({ provider, deliver, elsewhere }) => {
      await deliver(...[1, 2, 3, 4].map((n) => makeIncomingMessage(n)));
      const { connect, follow } = follower(provider);
      await connect();
      await follow();
      elsewhere.archive(id(1));
      elsewhere.trash(id(2));
      elsewhere.delete(id(3));
      elsewhere.read(id(4));
      const after = await follow();
      expect(after.get(id(1))).toMatchObject({ outOfInbox: true });
      expect(after.get(id(1))?.trashed ?? false).toBe(false);
      expect(after.get(id(2))).toMatchObject({ trashed: true });
      expect(after.get(id(3))).toMatchObject({ trashed: true });
      expect(after.get(id(4))).toMatchObject({ opened: true, outOfInbox: false });
      // A second change, once the places have been read, is followed too.
      elsewhere.trash(id(1));
      expect((await follow()).get(id(1))).toMatchObject({ trashed: true });
    },
  ),
];

export function mailChangesContract(
  make: () => MailChangesHarness | Promise<MailChangesHarness>,
): void {
  registerContract("MailProvider changes contract", changeChecks, make);
}

export interface MailScopeHarness extends MailProviderHarness {
  /** Files a delivered message, before anything is read. */
  file(id: MessageId, place: "archive" | "own" | "trash" | "junk"): void;
}

const scopeChecks: readonly Check<MailScopeHarness>[] = [
  check(
    "every folder but Trash and Junk is read (guards filed mail that is never found)",
    async ({ provider, deliver, file }) => {
      await deliver(...[1, 2, 3, 4, 5].map((n) => makeIncomingMessage(n)));
      file(id(2), "archive");
      file(id(3), "own");
      file(id(4), "trash");
      file(id(5), "junk");
      const { messages } = await syncAll(provider, null);
      expect(messages.map((m) => m.id).sort()).toEqual([1, 2, 3].map(id));
    },
  ),
];

export function mailScopeContract(make: () => MailScopeHarness | Promise<MailScopeHarness>): void {
  registerContract("MailProvider scope contract", scopeChecks, make);
}

export interface MailLabelHarness extends MailProviderHarness {
  /** Where the server holds a message and what it carries, in any form that compares. */
  stateOf(id: MessageId): unknown;
}

const labelChecks: readonly Check<MailLabelHarness>[] = [
  check(
    "a label, then its inverse, leaves mail as it was, archived mail too (guards an undo that moves mail)",
    async ({ provider, deliver, stateOf }) => {
      await deliver(makeIncomingMessage(1), makeIncomingMessage(2));
      await syncAll(provider, null);
      unwrap(await provider.applyCommands([{ kind: "archive", messageIds: [id(2)] }], live()));
      const before = [id(1), id(2)].map(stateOf);
      const label: Command = { kind: "apply-label", messageIds: [id(1), id(2)], label: "Travel" };
      const applied = unwrap(await provider.applyCommands([label], live()));
      expect([id(1), id(2)].map(stateOf)).not.toEqual(before);
      unwrap(
        await provider.applyCommands(
          applied.flatMap((a) => a.inverse ?? []),
          live(),
        ),
      );
      expect([id(1), id(2)].map(stateOf)).toEqual(before);
    },
  ),
];

export function mailLabelContract(make: () => MailLabelHarness | Promise<MailLabelHarness>): void {
  registerContract("MailProvider label contract", labelChecks, make);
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

const senderChecks: readonly Check<MailProviderHarness>[] = [
  check(
    "lists one domain's mail across pages, each openable by a web page or its Message-ID (guards a company list with mail missing, or rows that open nothing)",
    async ({ provider, deliver }) => {
      const shop = [1, 2, 3, 4, 5].map((n) =>
        makeIncomingMessage(n, { from: "news@shop.example" }),
      );
      await deliver(...shop, makeIncomingMessage(6, { from: "someone@else.example" }));
      const found: IncomingMessage[] = [];
      let page: string | null = null;
      do {
        const got: MailMatches = unwrap(await provider.searchSender("shop.example", page, live()));
        found.push(...got.messages);
        page = got.next;
      } while (page !== null);
      expect(found.map((m) => m.id).sort()).toEqual([1, 2, 3, 4, 5].map(id));
      const link = unwrap(await provider.messageLink(id(1), live()));
      expect("webUrl" in link ? link.webUrl : link.messageId).toMatch(/msg-1\b/);
    },
  ),
];
export function mailSenderContract(
  make: () => MailProviderHarness | Promise<MailProviderHarness>,
): void {
  registerContract("MailProvider sender contract", senderChecks, make);
}
