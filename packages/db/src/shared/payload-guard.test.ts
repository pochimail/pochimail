// Guards: deeply nested or ADR 0014 sensitive keys bypassing the job/outbox payload guard.
import { describe, expect, it } from "vitest";
import { guardPayload } from "./payload-guard.ts";

describe("guardPayload", () => {
  it("fails closed when nesting exceeds the maximum depth", () => {
    let nested: Record<string, unknown> = { body: "secret" };
    for (let i = 0; i < 22; i += 1) nested = { child: nested };
    expect(guardPayload(nested).ok).toBe(false);
  });

  it.each([
    "subject",
    "snippet",
    "filename",
    "unsubscribe",
    "token",
    "secret",
    "password",
    "authorization",
    "cookie",
    "from",
    "to",
    "sender",
    "email",
    "address",
    "url",
  ])("rejects ADR 0014 key %s", (key) => {
    expect(guardPayload({ [key]: "value" }).ok).toBe(false);
  });

  it("allows safe hash and identifier keys", () => {
    expect(guardPayload({ accountId: "a1", senderHash: "h1", count: 3 }).ok).toBe(true);
  });

  it("allows real domain event and job retry payload shapes", () => {
    const shapes = [
      { accountId: "acc_1", state: "connected" },
      { accountId: "acc_1", fetched: 10 },
      { accountId: "acc_1", count: 10 },
      { accountId: "acc_1", messageId: "msg_1", category: "newsletter", confidence: 0.9 },
      { messageId: "msg_1", kind: "needs-reply", confidence: 0.8 },
      { suggestionId: "sug_1", accountId: "acc_1", kind: "archive", messageCount: 5 },
      { suggestionId: "sug_1" },
      {
        archived: 2,
        saved: 1,
        unsubscribed: 1,
        generatedAt: "2026-12-27T00:00:00.000Z",
        itemCount: 4,
        accountId: "acc_1",
      },
      { actionId: "act_1", actionLogId: "log_1", kind: "archive", messageCount: 2 },
      { actionId: "act_1", errorCode: "domain.invalid_state" },
      { actionId: "act_1", actionLogId: "log_1" },
      { accountId: "acc_1", processed: 5, total: 10 },
      { accountId: "acc_1", processed: 10, startedAt: "2026-12-27T00:00:00.000Z" },
      { accountId: "acc_1", stored: 10, classified: 10 },
      {
        accountId: "acc_1",
        errorCode: "network.offline",
        resumeAt: "2026-12-27T00:05:00.000Z",
      },
      { stage: 1, item: { ids: ["msg_1", "msg_2"] } },
    ];
    for (const shape of shapes) expect(guardPayload(shape).ok, JSON.stringify(shape)).toBe(true);
  });
});
