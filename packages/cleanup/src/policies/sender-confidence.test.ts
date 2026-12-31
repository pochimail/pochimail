// Guards: a sender with a protecting signal, a Keep rule, unsure mail or opened mail being pre-picked.
import { describe, expect, it } from "vitest";
import { type ConfidenceFacts, confidenceOf, neverOpened } from "./sender-confidence.ts";

const plain: ConfidenceFacts = { protecting: false, kept: false, unsure: 0, opened: 0 };

describe("confidenceOf", () => {
  it("is sure only for an unprotected, unkept sender with no unsure and no opened mail", () => {
    expect(confidenceOf(plain)).toBe("sure");
    expect(confidenceOf({ ...plain, unsure: 1 })).toBe("call");
    expect(confidenceOf({ ...plain, opened: 3 })).toBe("call");
    expect(confidenceOf({ ...plain, kept: true })).toBe("kept");
    expect(confidenceOf({ ...plain, kept: true, protecting: true })).toBe("protected");
    expect(confidenceOf({ ...plain, protecting: true, opened: 3 })).toBe("protected");
  });
});

describe("neverOpened", () => {
  it("counts a company only when Clean up is sure of every sender of it", () => {
    const sure = { confidence: "sure" as const, count: 3 };
    expect(neverOpened([sure, { ...sure, count: 2 }])).toBe(5);
    expect(neverOpened([sure, { confidence: "call", count: 2 }])).toBe(0);
    expect(neverOpened([])).toBe(0);
  });
});
