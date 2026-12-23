import { describe, expect, it } from "vitest";
import { actOf } from "./plan-act.ts";

const line = (senders: number, emails: number) => ({ senders, emails, bytes: 0 });
const NONE = line(0, 0);
const stays = { senders: 0, emails: 0, one: null };

describe("plan act", () => {
  // Guards: a mixed plan named "Archive" or "Move to the Trash" with only part of its emails.
  it("names a plan that archives and trashes as one clean up of every email it moves", () => {
    expect(
      actOf({
        archive: line(2, 20),
        trash: line(1, 8),
        unsubscribe: NONE,
        keep: line(1, 0),
        stays,
        senders: 4,
      }),
    ).toEqual({ kind: "mixed", emails: 28, senders: 3 });
  });

  // Guards: a plan that unsubscribes and trashes named only "Move to the Trash", hiding a step that can't be undone.
  it("names a plan that unsubscribes and trashes as a clean up, not as Trash alone", () => {
    expect(
      actOf({
        archive: line(1, 0),
        trash: line(1, 8),
        unsubscribe: line(1, 0),
        keep: NONE,
        stays,
        senders: 2,
      }),
    ).toEqual({ kind: "mixed", emails: 8, senders: 2 });
  });
});
