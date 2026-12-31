import type { AccountId, WorkspaceId } from "@pochimail/kernel/ids";
import { describe, expect, it } from "vitest";
import { toIncoming } from "./mapping.ts";

const identity = { workspaceId: "wsp_1" as WorkspaceId, accountId: "acc_1" as AccountId };
const message = {
  id: "AAkAL-invented=",
  conversationId: "AAQk-invented=",
  receivedDateTime: "2026-01-02T03:04:05Z",
  isRead: false,
  from: { emailAddress: { name: "News", address: "News@Example.com" } },
  toRecipients: [{ emailAddress: { address: "owner@example.com" } }, { emailAddress: null }],
  internetMessageHeaders: [{ name: "list-unsubscribe", value: "<mailto:off@example.com>" }],
};

describe("Graph message mapping", () => {
  // Guards: a subject or name stored (ADR 0014), or a mail-only unsubscribe offered as one click.
  it("keeps only the minimal record", () => {
    expect(toIncoming(message, identity)).toEqual({
      schemaVersion: 1,
      id: "AAkAL-invented=",
      ...identity,
      threadId: "AAQk-invented=",
      from: "news@example.com",
      to: ["owner@example.com"],
      subject: "",
      snippet: "",
      receivedAt: "2026-01-02T03:04:05.000Z",
      hasListUnsubscribe: true,
      hasOneClickUnsubscribe: false,
      opened: false,
      flagged: false,
      topicIds: [],
    });
  });

  // Guards: bulk mail shielding itself from clean-up with the importance its sender set.
  it("takes the user's flag, never the sender's importance", () => {
    const urgent = { ...message, importance: "high" };
    expect(toIncoming(urgent, identity)?.flagged).toBe(false);
    const own = { ...message, flag: { flagStatus: "flagged" } };
    expect(toIncoming(own, identity)?.flagged).toBe(true);
  });

  // Guards: archived or binned Outlook mail stored as if it were still in the inbox.
  it("places a message by the folder that holds it", () => {
    const places = { inbox: "in", binned: new Set(["bin"]) };
    const at = (parentFolderId: string) =>
      toIncoming({ ...message, parentFolderId }, identity, undefined, places);
    expect(at("in")).toMatchObject({ outOfInbox: false, trashed: false });
    expect(at("archive")).toMatchObject({ outOfInbox: true, trashed: false });
    expect(at("bin")).toMatchObject({ outOfInbox: true, trashed: true });
  });

  // Guards: a broken date or a missing sender stored as a message.
  it("refuses a message it cannot date or attribute", () => {
    expect(toIncoming({ ...message, receivedDateTime: "soon" }, identity)).toBeNull();
    expect(toIncoming({ ...message, from: null }, identity)).toBeNull();
  });
});
