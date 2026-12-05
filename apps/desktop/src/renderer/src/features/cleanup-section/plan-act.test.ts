import { describe, expect, it } from "vitest";
import { actOf } from "./plan-act.ts";

const line = (senders: number, emails: number) => ({ senders, emails, bytes: 0 });
const NONE = line(0, 0);

describe("plan act", () => {
  // Guards: a mixed plan named "Archive" or "Move to the Trash" with only part of its emails.
  it("names a plan that archives and trashes as one clean up of every email it moves", () => {
    expect(
      actOf({
        archive: line(2, 20),
        trash: line(1, 8),
        unsubscribe: NONE,
        keep: line(1, 0),
        senders: 4,
      }),
    ).toEqual({ kind: "mixed", emails: 28, senders: 3 });
  });
});
