// Guards: a mailbox shown as read and empty, or one bad email stopping the read for ever.
import { expect, it } from "vitest";
import {
  RefusedForGood,
  readFailed,
  refusedByStatus,
  ServerFailed,
  serverFailureHolds,
} from "./unreadable-mail.ts";

it("fails the read only when several messages are refused and none is read", () => {
  expect(readFailed(0, 2)).toBe(true);
  expect(readFailed(1, 2)).toBe(false);
  expect(readFailed(0, 0)).toBe(false);
});

it("leaves out a lone refused message: a page of one would otherwise never move on", () => {
  expect(readFailed(0, 1)).toBe(false);
});

it("tells a refusal for good from a server failure and from anything else", () => {
  for (const status of [400, 403, 410, 422])
    expect(refusedByStatus(status, "no")).toBeInstanceOf(RefusedForGood);
  for (const status of [500, 502, 504])
    expect(refusedByStatus(status, "no")).toBeInstanceOf(ServerFailed);
  for (const status of [408, 409, 501, 503]) {
    const other = refusedByStatus(status, "no");
    expect(other instanceof RefusedForGood || other instanceof ServerFailed).toBe(false);
  }
});

it("keeps the status of every refusal, so the log can say it", () => {
  for (const status of [400, 500, 503]) expect(refusedByStatus(status, "no").status).toBe(status);
});

it("holds a page where the server fails on most messages, and not for one among others", () => {
  expect(serverFailureHolds(1, 1)).toBe(false);
  expect(serverFailureHolds(48, 1)).toBe(false);
  expect(serverFailureHolds(0, 1)).toBe(true);
  expect(serverFailureHolds(2, 3)).toBe(true);
});
