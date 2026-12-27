// Guards: putLearnedFirst ignoring Cancelled from the learned layer and calling the fallback classifier.
import { Cancelled } from "@pochimail/kernel/errors";
import { AccountId, MessageId, ThreadId } from "@pochimail/kernel/ids";
import { err, ok, unwrap } from "@pochimail/kernel/result";
import { expect, it, vi } from "vitest";
import { putLearnedFirst } from "./learned-layer.ts";

const signal = { aborted: false, addEventListener() {}, removeEventListener() {} };

it("returns Cancelled immediately without calling the next classifier", async () => {
  const nextClassify = vi.fn(async () => ok([]));
  const combined = putLearnedFirst(
    { classify: async () => err(new Cancelled()) },
    { classify: nextClassify },
  );

  const result = await combined.classify(
    [
      {
        id: unwrap(MessageId("m_1")),
        accountId: unwrap(AccountId("a_1")),
        threadId: unwrap(ThreadId("t_1")),
        from: "sender@example.com",
        to: ["owner@example.com"],
        subject: "",
        snippet: "",
        receivedAt: "2026-12-27T00:00:00.000Z",
        hasListUnsubscribe: false,
        opened: false,
      },
    ],
    signal,
  );
  expect(result.ok).toBe(false);
  if (!result.ok) expect(result.error).toBeInstanceOf(Cancelled);
  expect(nextClassify).not.toHaveBeenCalled();
});
