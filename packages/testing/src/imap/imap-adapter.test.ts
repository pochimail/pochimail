import { createImapProvider, type ImapProvider } from "@pochimail/imap/provider";
import { ok, unwrap } from "@pochimail/kernel/result";
import type { IncomingMessage } from "@pochimail/mailbox/model/message";
import type { SyncCursor } from "@pochimail/mailbox/ports/mail-reader";
import { describe, expect, it } from "vitest";
import { makeIncomingMessage } from "../fixtures.ts";
import { FAKE_IMAP_TOKEN } from "./fake-imap-server.ts";
import { connectImap, createImapHarness, live } from "./imap-harness.ts";

async function walk(provider: ImapProvider, from: SyncCursor | null = null) {
  const messages: IncomingMessage[] = [];
  let cursor = from;
  let restarted = false;
  for (;;) {
    const batch = unwrap(await provider.sync(cursor, live()));
    messages.push(...batch.messages);
    cursor = batch.nextCursor;
    restarted ||= batch.restarted;
    if (!batch.hasMore) return { messages, cursor, restarted };
  }
}

/** What the store holds after upserting by id. */
const state = (...walks: readonly IncomingMessage[][]) =>
  [...new Map(walks.flat().map((m) => [m.id, m])).values()].sort((a, b) =>
    a.receivedAt.localeCompare(b.receivedAt),
  );

const numbers = [1, 2, 3, 4, 5];

async function filled(options: Parameters<typeof createImapHarness>[0] = {}) {
  const harness = await createImapHarness({ pageSize: 2, ...options });
  for (const n of numbers) harness.server.add(makeIncomingMessage(n));
  return { ...harness, provider: await connectImap(harness.deps) };
}

describe("IMAP sync", () => {
  it("walks newest first and reads headers only (guards a slow first screen and bodies on disk)", async () => {
    // Guards: an oldest-first backfill, and message bodies fetched during sync.
    const { server, provider } = await filled();
    server.add(makeIncomingMessage(6, { hasListUnsubscribe: true, hasOneClickUnsubscribe: true }));
    const { messages } = await walk(provider);
    expect(messages.map((m) => m.receivedAt)).toEqual(
      messages
        .map((m) => m.receivedAt)
        .toSorted()
        .reverse(),
    );
    expect(messages[0]).toMatchObject({
      from: "sender@example.com",
      to: ["owner@example.com"],
      subject: makeIncomingMessage(6).subject,
      snippet: "",
      hasListUnsubscribe: true,
      hasOneClickUnsubscribe: true,
      opened: false,
    });
    const fetched = server.commands.filter((c) => c.startsWith("UID FETCH"));
    expect(fetched.join()).not.toMatch(/TEXT|BODY\.PEEK\[\]/);
  });

  it("asks once where mail is after a cursor that never counted folders", async () => {
    // Guards: mail moved between an update and the first sync after it, never noticed.
    const { provider } = await filled();
    const before = await walk(provider);
    const token = JSON.parse(before.cursor?.token ?? "");
    delete token.folders;
    const after = await walk(provider, { scope: "inbox", token: JSON.stringify(token) });
    expect(after.restarted).toBe(true);
    expect((await walk(provider, after.cursor)).restarted).toBe(false);
  });

  it("searches subjects and fetches only the matches", async () => {
    // Guards: old account mail never found, or the whole mailbox fetched to find it.
    const { server, provider } = await filled();
    server.add(makeIncomingMessage(11, { subject: "Your order" }));
    server.add(makeIncomingMessage(12, { subject: "Lunch" }));
    server.add(makeIncomingMessage(13, { subject: "Password reset" }));
    const found = unwrap(await provider.searchSubjects(["order", "password"], null, live()));
    expect(found.messages.map((m) => m.subject)).toEqual(["Password reset", "Your order"]);
    expect(found.next).toBeNull();
    expect(server.commands.filter((c) => c.startsWith("UID FETCH"))).toHaveLength(1);
  });

  it("splits a long word list into small searches and merges the matches", async () => {
    // Guards: a server refusing one long OR, so old mail is never found, or a match read twice.
    const { server, provider } = await filled();
    server.add(makeIncomingMessage(11, { subject: "word0 and word24" }));
    server.add(makeIncomingMessage(12, { subject: "Lunch" }));
    server.add(makeIncomingMessage(13, { subject: "word15" }));
    const words = Array.from({ length: 25 }, (_, n) => `word${n}`);
    const found = unwrap(await provider.searchSubjects(words, null, live()));
    expect(found.messages.map((m) => m.subject)).toEqual(["word15", "word0 and word24"]);
    const searches = server.commands.filter((c) => c.startsWith("UID SEARCH"));
    expect(searches.map((c) => c.match(/SUBJECT/g)?.length)).toEqual([10, 10, 5]);
  });

  it("ends in the same state after a UIDVALIDITY change", async () => {
    // Guards: duplicated or lost mail when a server renumbers a mailbox.
    const { server, provider } = await filled();
    const before = await walk(provider);
    server.renumber();
    const after = await walk(provider, before.cursor);
    expect(after.restarted).toBe(true);
    expect(after.messages).toHaveLength(numbers.length);
    expect(state(before.messages, after.messages)).toEqual(state(before.messages));
  });

  it("ends in the same state on a server without CONDSTORE", async () => {
    // Guards: the UID-range fallback missing mail, or re-reading the last message.
    const run = async (condstore: boolean) => {
      const { server, provider } = await filled({ condstore });
      const first = await walk(provider);
      const idle = await walk(provider, first.cursor);
      server.add(makeIncomingMessage(6));
      const second = await walk(provider, idle.cursor);
      expect([idle.messages.length, second.messages.length]).toEqual([0, 1]);
      return state(first.messages, second.messages);
    };
    expect(await run(false)).toEqual(await run(true));
  });

  it("picks up mail read elsewhere when the server has CONDSTORE", async () => {
    // Guards: opened state never refreshing after the first walk.
    const { server, provider } = await filled();
    const first = await walk(provider);
    server.markSeen("msg-2");
    const second = await walk(provider, first.cursor);
    expect(second.messages.map((m) => m.opened)).toEqual([true]);
  });

  it("matches an uninterrupted walk after a dropped connection", async () => {
    // Guards: gaps or repeats when a walk resumes, and a drop that is not retryable.
    const whole = await walk((await filled()).provider);
    const { server, provider } = await filled();
    const first = unwrap(await provider.sync(null, live()));
    server.failNext("FETCH", "drop");
    const dropped = await provider.sync(first.nextCursor, live());
    expect(dropped.ok ? null : dropped.error.code).toBe("provider.offline");
    server.add(makeIncomingMessage(6));
    const rest = await walk(provider, first.nextCursor);
    expect(state(first.messages as IncomingMessage[], rest.messages)).toEqual(
      state(whole.messages),
    );
    expect((await walk(provider, rest.cursor)).messages).toHaveLength(1);
  });
});

describe("IMAP folders", () => {
  const folders = {
    Archive: "\\Archive",
    Projects: undefined,
    Trash: "\\Trash",
    Drafts: "\\Drafts",
  };
  const body = { text: "Hello" };

  async function filed() {
    const harness = await createImapHarness({ folders, pageSize: 2 });
    const { server } = harness;
    server.add(makeIncomingMessage(1, { subject: "Your order" }));
    for (const n of [2, 3, 4])
      server.add(makeIncomingMessage(n, { subject: "Your order" }), body, "Projects");
    server.add(makeIncomingMessage(5, { subject: "Your order" }), body, "Drafts");
    return { ...harness, provider: await connectImap(harness.deps) };
  }

  it("finds subjects outside the inbox, then opens only folders that changed", async () => {
    // Guards: a filed receipt never found, or every folder opened at every poll.
    const { server, provider } = await filed();
    const first = unwrap(await provider.searchSubjects(["order"], null, live()));
    const second = unwrap(await provider.searchSubjects(["order"], first.next, live()));
    expect([...first.messages, ...second.messages]).toHaveLength(4);
    const { cursor } = await walk(provider);
    server.commands.length = 0;
    await walk(provider, cursor);
    expect(server.commands.filter((c) => c.startsWith("EXAMINE"))).toHaveLength(1);
  });

  it("deletes filed mail and puts it back where it was", async () => {
    // Guards: mail read from a folder that cannot be cleaned up from it.
    const { server, provider } = await filed();
    const { messages } = await walk(provider);
    const id = messages.find((m) => m.receivedAt === makeIncomingMessage(3).receivedAt)?.id;
    const applied = unwrap(
      await provider.applyCommands([{ kind: "trash", messageIds: [id as never] }], live()),
    );
    expect(server.folder("Trash")?.map((m) => m.id)).toEqual(["msg-3"]);
    unwrap(
      await provider.applyCommands(
        applied.flatMap((a) => a.inverse ?? []),
        live(),
      ),
    );
    expect(server.folder("Projects")?.map((m) => m.id)).toContain("msg-3");
  });
});

describe("IMAP failures", () => {
  const code = async (result: ReturnType<typeof createImapProvider>) => {
    const settled = await result;
    return settled.ok ? "ok" : settled.error.code;
  };

  it("reports a wrong password as expired credentials", async () => {
    // Guards: retrying a password the server rejected.
    const { deps } = await createImapHarness({ password: "wrong" });
    expect(await code(createImapProvider(deps, live()))).toBe("provider.auth_expired");
  });

  it("reports an unreachable server as offline", async () => {
    // Guards: a network failure that stops being retried.
    const { server, deps } = await createImapHarness();
    server.close();
    expect(await code(createImapProvider(deps, live()))).toBe("provider.offline");
  });

  it("refuses a certificate it was not told to trust", async () => {
    // Guards: certificate verification being turned off.
    const { deps } = await createImapHarness();
    const { host, port } = deps.endpoint;
    const result = createImapProvider({ ...deps, endpoint: { host, port } }, live());
    expect(await code(result)).toBe("provider.failed");
  });

  it("tells a busy server from bad credentials and from throttling", async () => {
    // Guards: asking the user to sign in again, or hammering a server, during a server hiccup.
    const { server, provider } = await filled();
    server.failNext("EXAMINE", "unavailable");
    const busy = await provider.sync(null, live());
    expect(busy.ok ? null : busy.error.code).toBe("provider.offline");
    server.failNext("SEARCH", "throttle");
    const throttled = await provider.sync(null, live());
    expect(throttled.ok ? null : throttled.error).toMatchObject({
      code: "provider.rate_limited",
      retryAfterMs: 20,
    });
  });

  it("marks a change as never sent only when no connection was made", async () => {
    // Guards: a clean-up made offline that can no longer be cancelled, or one that may have
    // reached the server offered for cancelling.
    const { server, provider } = await filled();
    const [message] = (await walk(provider)).messages;
    const apply = () =>
      provider.applyCommands([{ kind: "archive", messageIds: [message?.id as never] }], live());
    server.failNext("SELECT", "drop");
    const cut = await apply();
    expect(cut.ok ? null : cut.error).toMatchObject({ code: "provider.offline", unsent: false });
    server.close();
    const never = await apply();
    expect(never.ok ? null : never.error).toMatchObject({
      code: "provider.offline",
      unsent: true,
    });
  });

  it("renews an expired access token once", async () => {
    // Guards: an XOAUTH2 account asking for sign-in every time its token ages out.
    const { deps } = await createImapHarness();
    const token = (value: string) =>
      ok({ token: value, expiresAt: "2099-01-01T00:00:00.000Z", scopes: [] });
    const tokens = {
      token: async () => token("stale"),
      refresh: async () => token(FAKE_IMAP_TOKEN),
    };
    const result = createImapProvider({ ...deps, auth: { kind: "xoauth2", tokens } }, live());
    expect(await code(result)).toBe("ok");
  });
});

const TEXT = `("TEXT" "PLAIN" ("CHARSET" "utf-8") NIL NIL "7BIT" 5 1)`;
const FILE = `("APPLICATION" "PDF" ("NAME" "a.pdf") NIL NIL "BASE64" 9 NIL ("ATTACHMENT" ("FILENAME" "a.pdf")))`;

const EMAIL = `("MESSAGE" "RFC822" NIL NIL NIL "7BIT" 90 (NIL "s" NIL NIL NIL NIL NIL NIL NIL "<inner>") ${TEXT} 3 NIL ("ATTACHMENT" ("FILENAME" "fwd.eml")))`;
const LOGO = `("IMAGE" "PNG" ("NAME" "logo.png") "<logo>" NIL "BASE64" 9 NIL ("INLINE" ("FILENAME" "logo.png")))`;

const PDF = { name: "a.pdf", mimeType: "application/pdf", bytes: new Uint8Array([1, 2, 3]) };

describe("IMAP attachments and sender names", () => {
  it("counts files from the structure and says nothing when it cannot tell", async () => {
    // Guards: a message with a file, or one the server does not describe, losing its protection.
    const { server, deps } = await createImapHarness();
    const structures = [
      undefined,
      `(${TEXT}${FILE} "MIXED")`,
      null,
      `("APPLICATION" "OCTET-STREAM" NIL NIL NIL "BASE64" 9)`,
      `(${TEXT}("IMAGE" "PNG" NIL NIL NIL "BASE64" 9) "MIXED")`,
      // A file beside an attached email: what the email holds is not known.
      `(${TEXT}${FILE}${EMAIL} "MIXED")`,
      // A logo shown in the text is not a file.
      `(${TEXT}${LOGO}${FILE} "MIXED")`,
      // Text in several parts is still no file, and a part attached without a name is unknown.
      `(${TEXT}${TEXT} "MIXED")`,
      `("TEXT" "PLAIN" NIL NIL NIL "7BIT" 5 1 NIL ("ATTACHMENT" NIL))`,
    ];
    structures.forEach((structure, at) => {
      const body = structure === undefined ? { text: "Hello" } : { structure };
      server.add(makeIncomingMessage(at + 1), body);
    });
    const { messages } = await walk(await connectImap(deps));
    const counts = messages
      .toSorted((a, b) => a.receivedAt.localeCompare(b.receivedAt))
      .map((m) => m.savedCount);
    expect(counts).toEqual([0, 1, undefined, undefined, undefined, undefined, 1, 0, undefined]);
  });

  // Guards: file bytes downloaded during sync.
  it("reads no body part while syncing", async () => {
    const { server, deps } = await createImapHarness();
    server.add(makeIncomingMessage(1));
    server.attach("msg-1", PDF);
    await walk(await connectImap(deps));
    const bodies = server.commands.flatMap((command) => command.match(/BODY\.PEEK\[[^\]]*/g) ?? []);
    expect(bodies.length).toBeGreaterThan(0);
    expect(bodies.filter((part) => !part.startsWith("BODY.PEEK[HEADER"))).toEqual([]);
  });

  // Guards: a document that can no longer be listed or saved once its mail is filed or deleted.
  it("lists and downloads a file wherever the mail now is, large ones whole", async () => {
    const { server, deps } = await createImapHarness({
      folders: { Archive: "\\Archive", Trash: "\\Trash" },
    });
    server.add(makeIncomingMessage(1));
    const bytes = new Uint8Array(200_000).fill(7);
    server.attach("msg-1", { ...PDF, bytes });
    const provider = await connectImap(deps);
    const [id = ""] = (await walk(provider)).messages.map((m) => m.id);
    for (const kind of ["archive", "trash"] as const) {
      unwrap(await provider.applyCommands([{ kind, messageIds: [id as never] }], live()));
      const [file] = unwrap(await provider.listAttachments([id], live()));
      const saved = unwrap(await provider.downloadAttachment(id, file?.partId ?? "", live()));
      expect(Buffer.from(saved).equals(Buffer.from(bytes))).toBe(true);
    }
  });

  it("reads sender names live, wherever the message now is", async () => {
    // Guards: blank sender names, or a name lost once the message is archived.
    const { server, deps } = await createImapHarness({
      folders: { Archive: "\\Archive", Trash: "\\Trash" },
    });
    server.add(makeIncomingMessage(1), { text: "Hi", fromName: "Shop News" });
    server.add(makeIncomingMessage(2));
    const provider = await connectImap(deps);
    const { messages } = await walk(provider);
    const ids = messages.map((m) => m.id);
    unwrap(
      await provider.applyCommands([{ kind: "archive", messageIds: [ids[1] as never] }], live()),
    );
    const fields = unwrap(await provider.fetchDisplayFields(ids, live()));
    expect(fields.map((f) => [f.sender, f.domain]).toSorted()).toEqual([
      ["Shop News", "example.com"],
      ["example.com", "example.com"],
    ]);
  });
});
