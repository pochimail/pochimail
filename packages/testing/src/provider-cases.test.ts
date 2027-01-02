// Guards: a first read that loses mail to a passing failure, never moves past mail the provider refuses
// for good, or cannot take what real mailboxes hold.

import { afterEach, describe, expect, it } from "vitest";
import { makeIncomingMessage } from "./fixtures.ts";
import { createGmailHarness } from "./gmail/gmail-harness.ts";
import { createGraphHarness } from "./graph/graph-harness.ts";
import { connectImap, createImapHarness, live } from "./imap/imap-harness.ts";
import { mailbox, PROVIDERS, type ProviderBox, walk } from "./provider-box.ts";

const opened: ProviderBox[] = [];
afterEach(() => {
  for (const box of opened.splice(0)) box.close();
});

describe.each(Object.entries(PROVIDERS))("%s", (_name, make) => {
  // Six messages in pages of two: the newest pair first, then 4 and 3, then 2 and 1.
  const six = async () => {
    const box = await make(2);
    opened.push(box);
    const messages = mailbox(6);
    box.deliver(messages);
    const at = (n: number) => messages[n - 1] as (typeof messages)[number];
    return { box, at };
  };

  it("leaves out one refused message and counts it", async () => {
    const { box, at } = await six();
    box.refuse(at(3));
    const read = await walk(box.provider);
    expect(read.failed).toBeUndefined();
    expect(read.messages).toHaveLength(5);
    expect(box.skipped()).toBe(1);
  });

  it("moves past a later page that is refused whole", async () => {
    const { box, at } = await six();
    box.refuse(at(4), at(3));
    const read = await walk(box.provider);
    expect(read.failed).toBeUndefined();
    expect(read.messages).toHaveLength(4);
    expect(box.skipped()).toBe(2);
  });

  it("fails on a first page that is refused whole, so a broken account is not read as empty", async () => {
    const { box, at } = await six();
    box.refuse(at(6), at(5));
    const read = await walk(box.provider);
    expect(read).toMatchObject({ failed: "provider.failed", cursor: null });
    expect(box.skipped()).toBe(0);
  });

  it("leaves out a message the server keeps failing on while it reads the rest of the page", async () => {
    const { box, at } = await six();
    box.stumble(at(3));
    const read = await walk(box.provider);
    expect(read.failed).toBeUndefined();
    expect(read.messages).toHaveLength(5);
    expect(box.skipped()).toBe(1);
  }, 30_000);

  it("leaves nothing out when the server fails on a whole page: it reads it later", async () => {
    const { box, at } = await six();
    const start = await walk(box.provider, null, 1);
    box.stumble(at(4), at(3));
    const stopped = await walk(box.provider, start.cursor);
    expect(stopped.failed).toBeDefined();
    expect(stopped.cursor).toEqual(start.cursor);
    expect(box.skipped()).toBe(0);
    box.restore();
    const rest = await walk(box.provider, stopped.cursor);
    expect([...start.messages, ...rest.messages]).toHaveLength(6);
  }, 30_000);

  it("keeps its place through a dropped connection", async () => {
    const { box } = await six();
    const start = await walk(box.provider, null, 1);
    box.dropConnection();
    const stopped = await walk(box.provider, start.cursor);
    expect(stopped).toMatchObject({ failed: "provider.offline", cursor: start.cursor });
    box.restore();
    const rest = await walk(box.provider, stopped.cursor);
    expect([...start.messages, ...rest.messages]).toHaveLength(6);
  });

  it("asks for a new sign-in when access is taken away mid-read", async () => {
    const { box } = await six();
    const start = await walk(box.provider, null, 1);
    box.revokeAccess();
    expect(await walk(box.provider, start.cursor)).toMatchObject({
      failed: "provider.auth_expired",
      cursor: start.cursor,
    });
    expect(box.skipped()).toBe(0);
  });

  it("reads a message with thousands of recipients and very long headers", async () => {
    const box = await make();
    opened.push(box);
    const to = Array.from({ length: 5_000 }, (_, i) => `person${i}@example.com`);
    const subject = "long ".repeat(4_000).trim();
    box.deliver([makeIncomingMessage(1, { to, subject })]);
    const [read] = (await walk(box.provider)).messages;
    expect(read?.to).toHaveLength(5_000);
    expect(read?.subject).toBe(subject);
  });
});

const syncCode = async (provider: ProviderBox["provider"]) => {
  const batch = await provider.sync(null, live());
  return batch.ok ? "read" : batch.error.code;
};

describe("what only one provider answers", () => {
  it.each([
    ["dailyLimitExceeded", 403],
    ["rateLimitExceeded", 429],
  ])("waits, and skips nothing, when Gmail answers %s mid-page", async (reason, status) => {
    const h = createGmailHarness();
    h.deliver(...mailbox(3));
    h.server.refuseWhen(({ path }) => (path === "messages/msg-2" ? { status, reason } : undefined));
    expect(await syncCode(h.provider)).toBe("provider.rate_limited");
  });

  it("waits, and skips nothing, when Outlook answers 429 for one message", async () => {
    const h = createGraphHarness();
    h.deliver(...mailbox(3));
    h.server.refuseMessage("msg-2", 429);
    expect(await syncCode(h.provider)).toBe("provider.rate_limited");
  });

  it("stops asking an IMAP server that fails on every message", async () => {
    const { server, deps } = await createImapHarness();
    opened.push({ close: server.close } as ProviderBox);
    for (const message of mailbox(40)) {
      server.add(message);
      server.refuseMessage(message.id, "SERVERBUG");
    }
    expect(await syncCode(await connectImap(deps))).toBe("provider.failed");
    // Each of the first three alone, three times, and the halves above them: not all forty.
    expect(server.commands.filter((c) => c.startsWith("UID FETCH")).length).toBeLessThan(20);
  }, 30_000);

  // Microsoft documents neither the status nor the code of a mailbox its API cannot reach.
  it("fails, without asking to sign in, on an Outlook mailbox the API cannot reach", async () => {
    const h = createGraphHarness();
    h.server.failNext(404, { times: 100 });
    expect(await syncCode(h.provider)).toBe("provider.failed");
  });

  // No provider documents the reply; one that refuses the sign-in reads as a lost sign-in.
  it("asks to sign in again once IMAP is turned off", async () => {
    const { server, deps } = await createImapHarness();
    opened.push({ close: server.close } as ProviderBox);
    const provider = await connectImap(deps);
    server.disableImap();
    expect(await syncCode(provider)).toBe("provider.auth_expired");
  });

  it.each(["UNAVAILABLE", "INUSE", "LIMIT"])(
    "keeps its place when an IMAP server refuses a message with %s",
    async (code) => {
      const { server, deps } = await createImapHarness();
      opened.push({ close: server.close } as ProviderBox);
      for (const message of mailbox(3)) server.add(message);
      server.refuseMessage("msg-2", code);
      expect(await syncCode(await connectImap(deps))).not.toBe("read");
    },
  );
});
