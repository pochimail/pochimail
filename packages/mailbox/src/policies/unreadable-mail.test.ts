// Guards: a mailbox shown as read and empty, or one bad email stopping the read for ever.
import { expect, it } from "vitest";
import { readFailed } from "./unreadable-mail.ts";

it("fails the read only when several messages are refused and none is read", () => {
  expect(readFailed(0, 2)).toBe(true);
  expect(readFailed(1, 2)).toBe(false);
  expect(readFailed(0, 0)).toBe(false);
});

it("leaves out a lone refused message: a page of one would otherwise never move on", () => {
  expect(readFailed(0, 1)).toBe(false);
});
