import { describe, expect, it } from "vitest";
import { cleanupOf, holdsMoves, readingOf } from "./moves.ts";

const line = (emails: number, senders: number, sizeBytes: number | null = null) => ({
  emails,
  senders,
  sizeBytes,
  unsubscribable: Math.floor(senders / 2),
});
const section = (sure: number, call: number, kept: number, protectedEmails: number) => ({
  sure: line(sure, Math.ceil(sure / 10), sure * 1000),
  call: line(call, Math.ceil(call / 20)),
  kept: line(kept, 1),
  protected: line(protectedEmails, 1),
});

describe("cleanupOf", () => {
  // Guards: a move ordered or counted from a different figure than its section
  it("makes one move per kind from its sure senders, biggest first, and names the rest", () => {
    const cleanup = cleanupOf(
      {
        notification: section(31260, 6000, 0, 10000),
        newsletter: section(9840, 200, 642, 0),
        promotion: section(18940, 12000, 16000, 0),
      },
      [
        { kind: "invoice", count: 5000, saved: 188, destination: null },
        { kind: "payslip", count: 10, saved: 10, destination: null },
      ],
    );

    expect(cleanup.moves.map((move) => [move.type, move.act, move.emails, move.senders])).toEqual([
      ["notification", "archive", 31260, 3126],
      ["promotion", "trash", 18940, 1894],
      ["newsletter", "unsubscribe", 9840, 984],
    ]);
    expect(cleanup.cleared).toBe(60040);
    expect(cleanup.bar).toEqual([
      { pattern: "archive", emails: 31260 },
      { pattern: "unsubscribe", emails: 9840 },
      { pattern: "trash", emails: 18940 },
      { pattern: "call", emails: 18200 },
      { pattern: "stays", emails: 26642 },
    ]);
    expect(cleanup.emails).toBe(104882);
    expect(cleanup.yourCalls).toEqual([
      { type: "promotion", emails: 12000 },
      { type: "notification", emails: 6000 },
      { type: "newsletter", emails: 200 },
    ]);
    expect(cleanup.unsaved).toBe(4812);
  });

  // Guards: a kind with nothing sure offered as a move, or newsletters with no unsubscribe link offered as leaving
  it("offers no move for a kind with no sure email, archives newsletters it cannot leave, and no call when none is left", () => {
    const cleanup = cleanupOf(
      {
        notification: section(0, 0, 4, 0),
        newsletter: { ...section(33, 0, 0, 0), sure: { ...line(33, 4), unsubscribable: 0 } },
        promotion: section(0, 0, 0, 0),
      },
      [],
    );

    expect(cleanup.moves.map((move) => [move.type, move.act])).toEqual([["newsletter", "archive"]]);
    expect(cleanup.bar.map((part) => part.pattern)).toEqual(["archive", "stays"]);
    expect(cleanup.yourCalls).toEqual([]);
  });
});

describe("readingOf", () => {
  const scan = { active: true, paused: false, processed: 41200, total: 104200 };

  // Guards: a move offered before the read ends
  it("holds every move while the first read runs or is paused", () => {
    expect(readingOf(scan, undefined, true)).toEqual({
      state: "reading",
      read: 41200,
      toGo: 63000,
    });
    expect(holdsMoves(readingOf(scan, undefined, true))).toBe(true);
    expect(holdsMoves(readingOf({ ...scan, paused: true }, undefined, true))).toBe(true);
    expect(readingOf({ ...scan, total: null }, undefined, true)).toMatchObject({ toGo: null });
  });

  // Guards: an account added after another finished, offering moves from its partial read or before its first job exists
  it("holds the moves while any account has not finished its first read, even before its job starts", () => {
    const waiting = readingOf({ ...scan, active: false, processed: 0 }, undefined, true);
    expect(waiting).toEqual({ state: "reading", read: 0, toGo: null });
    expect(holdsMoves(waiting)).toBe(true);
  });

  // Guards: a routine check of new mail that hides the moves of a mailbox already read
  it("holds nothing once every account has finished a read", () => {
    expect(readingOf(scan, undefined, false)).toBeNull();
  });

  // Guards: a first read that failed and leaves Clean up locked with no word of why
  it("names a stopped first read and holds no move", () => {
    const stopped = readingOf({ ...scan, active: false }, { reason: "auth-expired", at: 2 }, true);
    expect(stopped).toEqual({ state: "stopped", reason: "auth-expired" });
    expect(holdsMoves(stopped)).toBe(false);
  });
});
