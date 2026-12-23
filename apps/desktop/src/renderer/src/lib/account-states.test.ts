import { describe, expect, it } from "vitest";
import { accountStateOf } from "./account-states.ts";

const base = { signedOut: false, reading: false, read: 0, emails: 0 };

describe("accountStateOf", () => {
  // Guards: a signed-out account shown as ready or reading, or a reading one shown with an old total.
  it("puts signed out first, then reading, then ready, then not read yet", () => {
    expect(accountStateOf({ ...base, signedOut: true, reading: true, emails: 9 })).toEqual({
      kind: "signedOut",
    });
    expect(accountStateOf({ ...base, reading: true, read: 3120, emails: 9 })).toEqual({
      kind: "reading",
      read: 3120,
    });
    expect(accountStateOf({ ...base, emails: 48210 })).toEqual({ kind: "ready", emails: 48210 });
    expect(accountStateOf(base)).toEqual({ kind: "unread" });
  });
});
