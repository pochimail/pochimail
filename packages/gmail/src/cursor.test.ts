import { expect, it } from "vitest";
import { decodeCursor, encodeCursor } from "./cursor.ts";

// Guards: a resume that loses its place (page token, start history id) or trusts a foreign cursor.
it("round-trips both positions and starts over on a cursor it did not write", () => {
  const dates = { since: null, after: null, before: null };
  const backfill = { kind: "backfill", startHistoryId: "42", pageToken: "p2", ...dates } as const;
  const history = { kind: "history", historyId: "43", pageToken: "", since: null } as const;
  expect(decodeCursor(encodeCursor(backfill))).toEqual(backfill);
  expect(decodeCursor(encodeCursor(history))).toEqual(history);
  expect(decodeCursor(null)).toBeNull();
  expect(decodeCursor({ scope: "inbox", token: "garbage" })).toBeNull();
});
