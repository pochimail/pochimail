import type { MessageId } from "@pochimail/kernel/ids";
import { unwrap } from "@pochimail/kernel/result";
import type { MailReader, SyncCursor } from "@pochimail/mailbox/ports/mail-reader";
import { describe, expect, it } from "vitest";
import { makeIncomingMessage } from "./fixtures.ts";
import { createGmailHarness } from "./gmail/gmail-harness.ts";
import { createGraphHarness } from "./graph/graph-harness.ts";
import { connectImap, createImapHarness } from "./imap/imap-harness.ts";

const live = () => new AbortController().signal;
const msg = (n: number) => `msg-${n}` as MessageId;

async function sync(provider: MailReader, from: SyncCursor | null) {
  const flagged = new Map<MessageId, boolean | undefined>();
  let cursor = from;
  for (;;) {
    const batch = unwrap(await provider.sync(cursor, live()));
    for (const m of batch.messages) flagged.set(m.id, m.flagged);
    cursor = batch.nextCursor;
    if (!batch.hasMore) return { flagged, cursor };
  }
}

async function flaggedIds(provider: MailReader) {
  const ids: MessageId[] = [];
  let page: string | null = null;
  do {
    const found: { ids: readonly MessageId[]; next: string | null } = unwrap(
      await provider.flaggedIds(page, live()),
    );
    ids.push(...found.ids);
    page = found.next;
  } while (page !== null);
  return ids;
}

const delivered = [1, 2, 3].map((n) => makeIncomingMessage(n));

describe("starred and flagged mail", () => {
  // Guards: a Gmail star or importance mark not read, on new or already synced mail.
  it("Gmail reads STARRED and IMPORTANT", async () => {
    const h = createGmailHarness();
    h.deliver(...delivered);
    h.server.star("msg-1");
    const first = await sync(h.provider, null);
    expect([1, 2, 3].map((n) => first.flagged.get(msg(n)))).toEqual([true, false, false]);
    h.server.star("msg-2", "IMPORTANT");
    expect((await sync(h.provider, first.cursor)).flagged.get(msg(2))).toBe(true);
    expect(await flaggedIds(h.provider)).toEqual([msg(1), msg(2)]);
  });

  // Guards: an IMAP flag or $Important keyword not read, on new or already synced mail.
  it("IMAP reads \\Flagged and $Important", async () => {
    const h = await createImapHarness();
    for (const m of delivered) h.server.add(m);
    h.server.star("msg-1");
    const provider = await connectImap(h.deps);
    const first = await sync(provider, null);
    expect([...first.flagged.values()].filter(Boolean)).toHaveLength(1);
    h.server.star("msg-2", "$Important");
    const later = await sync(provider, first.cursor);
    const marked = [...later.flagged].flatMap(([id, flagged]) => (flagged ? [id] : []));
    expect(await flaggedIds(provider)).toEqual(expect.arrayContaining(marked));
    expect(await flaggedIds(provider)).toHaveLength(2);
  });

  // Guards: an Outlook flag not read, on new or already synced mail.
  it("Outlook reads the follow-up flag", async () => {
    const h = createGraphHarness();
    for (const m of delivered) h.server.add(m, "inbox");
    h.server.star("msg-1");
    const first = await sync(h.provider, null);
    expect([1, 2, 3].map((n) => first.flagged.get(msg(n)))).toEqual([true, false, false]);
    h.server.star("msg-2");
    expect((await sync(h.provider, first.cursor)).flagged.get(msg(2))).toBe(true);
    expect(await flaggedIds(h.provider)).toEqual([msg(1), msg(2)]);
  });

  // Guards: an Outlook mailbox that refuses the undocumented flag filter left unread for good.
  it("Outlook lists every message when the flag filter is refused", async () => {
    const h = createGraphHarness({ refuseFlagFilter: true });
    for (let n = 1; n <= 250; n += 1) h.server.add(makeIncomingMessage(n), "inbox");
    h.server.star("msg-1");
    h.server.star("msg-220");
    expect(await flaggedIds(h.provider)).toEqual([msg(1), msg(220)]);
  });
});
