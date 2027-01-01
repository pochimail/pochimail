import { AccountId, WorkspaceId } from "@pochimail/kernel/ids";
import { unwrap } from "@pochimail/kernel/result";
import { describe, expect, it } from "vitest";
import { idIn, toIncoming } from "./mapping.ts";

const identity = {
  workspaceId: unwrap(WorkspaceId("wsp_1")),
  accountId: unwrap(AccountId("acc_1")),
};

const raw = {
  seq: 1,
  uid: 7,
  internalDate: new Date("2026-01-01T00:00:00.000Z"),
  envelope: {
    messageId: "<second@mail.example.com>",
    inReplyTo: "<first@mail.example.com>",
    from: [{ address: "Sender@Example.com" }],
  },
};

describe("IMAP message mapping", () => {
  it("keeps a hash of the Message-ID, never the header", () => {
    // Guards: an address or domain from a Message-ID reaching the database.
    const message = toIncoming(raw, identity);
    expect(message).toMatchObject({
      id: idIn(identity.accountId, "<second@mail.example.com>"),
      threadId: idIn(identity.accountId, "<first@mail.example.com>"),
      from: "sender@example.com",
    });
    expect(JSON.stringify(message)).not.toContain("mail.example.com");
  });

  it("tells apart messages that have no Message-ID", () => {
    // Guards: all mail without the header collapsing into one row.
    const bare = { ...raw, envelope: { from: raw.envelope.from } };
    const one = toIncoming({ ...bare, size: 10 }, identity);
    const other = toIncoming({ ...bare, size: 11 }, identity);
    expect(one?.id).not.toBe(other?.id);
    expect(one?.threadId).toBe(one?.id);
  });

  it("drops a message with no usable sender or date", () => {
    // Guards: one malformed message failing a whole page.
    expect(toIncoming({ ...raw, envelope: {} }, identity)).toBeNull();
    expect(toIncoming({ seq: 1, uid: 7, envelope: raw.envelope }, identity)).toBeNull();
  });
});
