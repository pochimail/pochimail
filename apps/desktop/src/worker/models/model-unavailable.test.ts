import { AiUnavailable } from "@pochimail/classification/errors";
import type { Classifier } from "@pochimail/classification/ports/classifier";
import { createFakeClassifier } from "@pochimail/classification/testing/fake-ai";
import { err } from "@pochimail/kernel/result";
import { afterEach, describe, expect, it } from "vitest";
import {
  closeHarnesses,
  eventually,
  startRuntimeHarness,
} from "../../test-support/accounts-runtime-harness.ts";

afterEach(closeHarnesses);

const ADDRESS = "first@example.test";

/** A classifier that answers like the model host: unavailable until `start()`. */
const hostThatStartsLater = () => {
  const real = createFakeClassifier();
  let up = false;
  const classifier: Classifier = {
    classify: async (messages, signal) =>
      up ? real.classify(messages, signal) : err(new AiUnavailable()),
  };
  return {
    classifier,
    start: () => {
      up = true;
    },
  };
};

describe("a real-mode scan while the model host is unavailable", () => {
  // Guards: a scan that hangs or crashes with no model, a silent zero, mail proposed for deletion unclassified, or a retry that needs a new full scan.
  it("ends with an honest reason, proposes nothing, and a retry once the host is up classifies the stored mail", async () => {
    const host = hostThatStartsLater();
    const h = await startRuntimeHarness({ classifier: host.classifier });
    h.fill(ADDRESS, 5);
    const accountId = await h.connect(ADDRESS);
    await eventually(() =>
      expect(h.events).toContainEqual({
        type: "ScanFailed",
        accountId,
        reason: "model-unavailable",
      }),
    );
    await h.idle();
    console.error("LOGS", JSON.stringify(h.logs));

    expect((await h.client.call("overview.get", {})).scanned).toBe(5);
    expect((await h.client.call("overview.get", {})).cleanable).toEqual([]);
    expect((await h.client.call("review.get", { accountId })).cleanable).toEqual([]);
    expect(h.events.some((e) => e.type === "ScanCompleted")).toBe(false);

    // Mail the model has not sorted is "not classified yet", never counted under a type.
    expect(await h.client.call("mailbox.unclassified", { accountIds: [accountId] })).toBe(5);
    const before = await h.client.call("mailbox.types", { accountIds: [accountId] });
    expect(Object.values(before).reduce((a, b) => a + b, 0)).toBe(0);

    host.start();
    await h.client.call("scan.start", { accountId });
    await eventually(() =>
      expect(h.events).toContainEqual(
        expect.objectContaining({ type: "ScanCompleted", accountId }),
      ),
    );
    await h.idle();
    const types = await h.client.call("mailbox.types", { accountIds: [accountId] });
    expect(Object.values(types).reduce((a, b) => a + b, 0)).toBe(5);
    expect(await h.client.call("mailbox.unclassified", { accountIds: [accountId] })).toBe(0);
    expect((await h.client.call("overview.get", {})).scanned).toBe(5);
  });
});
