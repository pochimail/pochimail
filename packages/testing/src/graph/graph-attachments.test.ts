import { createInMemoryCleanup } from "@pochimail/cleanup/testing/in-memory-cleanup";
import { GetOverview } from "@pochimail/cleanup/use-cases/get-overview";
import { unwrap } from "@pochimail/kernel/result";
import type { IncomingMessage } from "@pochimail/mailbox/model/message";
import type { SyncBatch, SyncCursor } from "@pochimail/mailbox/ports/mail-reader";
import { describe, expect, it } from "vitest";
import { createFakeClock } from "../fake-clock.ts";
import { ACCOUNT_1, makeIncomingMessage, WS_A } from "../fixtures.ts";
import { createGraphHarness } from "./graph-harness.ts";

const live = () => new AbortController().signal;
const bytes = new Uint8Array([1, 2, 3]);
const pdf = { name: "a.pdf", mimeType: "application/pdf", bytes };
const picture = { name: "logo.png", mimeType: "image/png", bytes, isInline: true };

type Harness = ReturnType<typeof createGraphHarness>;

async function synced({ provider }: Harness): Promise<readonly IncomingMessage[]> {
  const out: IncomingMessage[] = [];
  let cursor: SyncCursor | null = null;
  for (let guard = 0; guard < 100; guard++) {
    const batch: SyncBatch = unwrap(await provider.sync(cursor, live()));
    out.push(...batch.messages);
    cursor = batch.nextCursor;
    if (!batch.hasMore) return out.sort((a, b) => a.id.localeCompare(b.id));
  }
  throw new Error("sync never finished");
}

describe("Graph attachments", () => {
  // Guards: an email with a file treated as empty, or a logo counted as one.
  it("counts attached files only", async () => {
    const h = createGraphHarness({ attachmentPageSize: 1 });
    h.deliver(...[1, 2, 3, 4].map((n) => makeIncomingMessage(n)));
    h.server.attach("msg-2", pdf);
    h.server.attach("msg-3", picture);
    h.server.attach("msg-4", picture);
    h.server.attach("msg-4", pdf);
    h.server.attach("msg-4", { ...pdf, name: "scan.pdf", isInline: true });
    expect((await synced(h)).map((m) => m.savedCount)).toEqual([0, 1, 0, 2]);
  });

  // Guards: mail holding an attached email or a cloud link read as empty, and losing its clean-up protection.
  it.each(["item", "reference"] as const)(
    "leaves the count unknown for an %s attachment",
    async (kind) => {
      const h = createGraphHarness();
      h.deliver(makeIncomingMessage(1));
      h.server.attach("msg-1", { name: "Fwd", mimeType: "message/rfc822", kind });
      const [message] = await synced(h);
      expect(message).toBeDefined();
      expect(message).not.toHaveProperty("savedCount");
    },
  );

  // Guards: file bytes downloaded during sync, or an attachment list read for mail that has none.
  it("reads only attachment metadata, and only when there is something to count", async () => {
    const h = createGraphHarness();
    h.deliver(makeIncomingMessage(1), makeIncomingMessage(2));
    h.server.attach("msg-2", pdf);
    await synced(h);
    const lists = h.server.requests().filter((r) => r.url.pathname.endsWith("/attachments"));
    expect(lists.map((r) => [r.url.pathname, r.url.searchParams.get("$select")])).toEqual([
      ["/v1.0/me/messages/msg-2/attachments", "name,contentType,size,isInline"],
    ]);
  });

  // Guards: a GB figure shown for a Microsoft account, whose message sizes are unknown.
  it("gives the overview no size for its mail", async () => {
    const h = createGraphHarness();
    h.deliver(makeIncomingMessage(1, { size: 5_000_000 }));
    h.server.attach("msg-1", pdf);
    const [message] = await synced(h);
    const cleanup = createInMemoryCleanup();
    await cleanup.seed({
      1: {
        message: {
          ...(message?.size === undefined ? {} : { size: message.size }),
          ...(message?.savedCount === undefined ? {} : { savedCount: message.savedCount }),
        },
      },
    });
    const overview = unwrap(
      await new GetOverview({ uow: cleanup.uow, clock: createFakeClock() }).execute(
        WS_A,
        ACCOUNT_1,
      ),
    );
    expect(overview.scanned).toBe(1);
    expect(overview.figures).toMatchObject({ savedCount: 1, totalSize: 0, mailboxSize: 0 });
  });
});
