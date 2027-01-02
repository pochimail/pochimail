// Guards: a mailbox shown as read and empty, or one bad email stopping the read for ever.
import { expect, it } from "vitest";
import { RefusedForGood, readFailed, refusedByStatus } from "./unreadable-mail.ts";

it("fails the read only when several messages are refused and none is read", () => {
  expect(readFailed(0, 2)).toBe(true);
  expect(readFailed(1, 2)).toBe(false);
  expect(readFailed(0, 0)).toBe(false);
});

it("leaves out a lone refused message: a page of one would otherwise never move on", () => {
  expect(readFailed(0, 1)).toBe(false);
});

it("counts a refusal as for good only when asking again cannot help", () => {
  for (const status of [400, 403, 410, 422])
    expect(refusedByStatus(status, "no")).toBeInstanceOf(RefusedForGood);
  for (const status of [408, 409, 500, 502, 503, 504])
    expect(refusedByStatus(status, "no")).not.toBeInstanceOf(RefusedForGood);
});
