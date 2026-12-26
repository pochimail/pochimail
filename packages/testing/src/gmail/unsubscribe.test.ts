// Guards: one message that cannot be unsubscribed stopping the requests for all the others.
import { PartiallyApplied } from "@pochimail/actions/ports/mail-commands";
import type { MessageId } from "@pochimail/kernel/ids";
import { describe, expect, it } from "vitest";
import { makeIncomingMessage } from "../fixtures.ts";
import { createGmailHarness } from "./gmail-harness.ts";

describe("Gmail unsubscribe", () => {
  it("skips a message without the header, or gone, and sends the rest", async () => {
    const h = createGmailHarness();
    h.deliver(
      makeIncomingMessage(1, { hasListUnsubscribe: true, hasOneClickUnsubscribe: true }),
      makeIncomingMessage(2, { hasListUnsubscribe: false }),
      makeIncomingMessage(3, { hasListUnsubscribe: true, hasOneClickUnsubscribe: true }),
    );
    const messageIds = ["msg-2", "msg-9", "msg-1", "msg-3"] as MessageId[];
    const done = await h.provider.applyCommands(
      [{ kind: "unsubscribe", messageIds }],
      new AbortController().signal,
    );
    expect(done.ok).toBe(false);
    if (done.ok) return;
    expect(done.error).toBeInstanceOf(PartiallyApplied);
    expect((done.error as PartiallyApplied).applied[0]?.command.messageIds).toEqual([
      "msg-1",
      "msg-3",
    ]);
  });
});
