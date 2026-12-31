import { describe, expect, it } from "vitest";
import {
  actsOf,
  decide,
  decisionOf,
  drifted,
  EMPTY_PLAN,
  exceptOf,
  pickSure,
  reconcile,
  type SectionPlan,
  type SectionRow,
  type SectionTotals,
  settled,
  stepsOf,
  summarize,
} from "./section-plan.ts";

const row = (key: string, over: Partial<SectionRow> = {}): SectionRow => ({
  accountId: "a1",
  senderKey: key,
  domain: `${key}.example`,
  senders: 1,
  messageId: `msg-${key}`,
  emails: 10,
  firstAt: "2026-01-01T00:00:00.000Z",
  lastAt: "2026-06-01T00:00:00.000Z",
  sizeBytes: 1_000,
  protectedMail: false,
  hasProtected: false,
  suspicious: false,
  kept: false,
  canUnsubscribe: true,
  opened: 0,
  confidence: "sure",
  actionableEmails: 10,
  actionableBytes: 1_000,
  archivableEmails: over.actionableEmails ?? over.emails ?? 10,
  archivableBytes: over.actionableBytes ?? 1_000,
  ...over,
});

const sureOf = (rows: readonly SectionRow[]): SectionTotals["sure"] => ({
  senders: rows.length,
  emails: rows.reduce((sum, each) => sum + each.emails, 0),
  sizeBytes: rows.reduce((sum, each) => sum + (each.sizeBytes ?? 0), 0),
  unsubscribable: rows.filter((each) => each.canUnsubscribe && !each.kept).length,
  archivableSenders: rows.length,
  archivableEmails: rows.reduce((sum, each) => sum + each.emails, 0),
  archivableBytes: rows.reduce((sum, each) => sum + (each.sizeBytes ?? 0), 0),
});

const SURE = [row("s1", { canUnsubscribe: false }), row("s2"), row("s3")];

const outsideOf = (plan: SectionPlan, sure: readonly SectionRow[] = SURE) =>
  sureOf(sure.filter((each) => !exceptOf(plan).some((out) => out.senderKey === each.senderKey)));

const totals: SectionTotals = {
  sure: sureOf(SURE),
  call: {
    senders: 1,
    emails: 10,
    sizeBytes: 1_000,
    unsubscribable: 1,
    archivableSenders: 1,
    archivableEmails: 10,
    archivableBytes: 1_000,
  },
  kept: {
    senders: 0,
    emails: 0,
    sizeBytes: null,
    unsubscribable: 0,
    archivableSenders: 0,
    archivableEmails: 0,
    archivableBytes: null,
  },
  protected: {
    senders: 1,
    emails: 8,
    sizeBytes: 800,
    unsubscribable: 0,
    archivableSenders: 1,
    archivableEmails: 8,
    archivableBytes: 800,
  },
};

describe("section plan", () => {
  // Guards: a sure sender left out of Pochi's picks, or a sender Pochi is unsure of picked without the person.
  it("picks every sure sender with the section's decision and nothing else until the person decides", () => {
    expect(decisionOf(EMPTY_PLAN, row("s"), "promotion")).toBe("trash");
    expect(decisionOf(EMPTY_PLAN, row("c", { confidence: "call" }), "promotion")).toBeNull();
    expect(decisionOf(EMPTY_PLAN, row("p", { confidence: "protected" }), "promotion")).toBeNull();
    const out = decide(EMPTY_PLAN, row("s"), null, "promotion");
    expect(decisionOf(out, row("s"), "promotion")).toBeNull();
    expect(decisionOf(decide(out, row("s"), "trash", "promotion"), row("s"), "promotion")).toBe(
      "trash",
    );
  });

  // Guards: an archive planned for a sender whose mail already left the inbox elsewhere.
  it("never archives a sender with nothing left in the inbox, and still offers the trash", () => {
    const gone = row("g", { canUnsubscribe: false, archivableEmails: 0, archivableBytes: null });
    expect(decisionOf(EMPTY_PLAN, gone, "newsletter")).toBeNull();
    expect(decide(EMPTY_PLAN, gone, "archive", "newsletter")).toBe(EMPTY_PLAN);
    expect(actsOf(gone, "newsletter")).toEqual(["trash", "keep"]);
  });

  // Guards: an unsubscribe sent to a sender with no link or one the person keeps (ADR 0013).
  it("archives a sender it cannot unsubscribe from", () => {
    const noLink = row("n", { canUnsubscribe: false });
    expect(decisionOf(EMPTY_PLAN, noLink, "newsletter")).toBe("archive");
    const kept = row("k", { confidence: "kept", kept: true });
    expect(
      decisionOf(decide(EMPTY_PLAN, kept, "unsubscribe", "newsletter"), kept, "newsletter"),
    ).toBe("archive");
  });

  // Guards: a bar or confirmation whose numbers differ from what the actions move, or a protected pick counted short.
  it("sums the sure senders less the ones taken out, plus each sender decided by hand", () => {
    let plan = decide(EMPTY_PLAN, row("s1", { canUnsubscribe: false }), null, "newsletter");
    plan = decide(
      plan,
      row("c", { confidence: "call", actionableEmails: 6, actionableBytes: 600 }),
      "archive",
      "newsletter",
    );
    plan = decide(
      plan,
      row("p", { confidence: "protected", emails: 8, sizeBytes: 800, actionableEmails: 2 }),
      "trash",
      "newsletter",
    );
    const summary = summarize(plan, totals, outsideOf(plan), "newsletter");
    expect(summary.unsubscribe.senders).toBe(2);
    expect(summary.archive).toEqual({ senders: 3, emails: 26, bytes: 2_600 });
    expect(summary.trash).toEqual({ senders: 1, emails: 8, bytes: 800 });
    expect(summary.senders).toBe(4);
  });

  // Guards: a plan bar offering to keep nobody when no sure sender has anything left to archive.
  it("reaches no sender when every sure one has nothing left to archive or unsubscribe from", () => {
    const gone = { ...totals.sure, unsubscribable: 0, archivableSenders: 0, archivableEmails: 0 };
    expect(summarize(EMPTY_PLAN, totals, gone, "newsletter").senders).toBe(0);
    expect(summarize(EMPTY_PLAN, totals, gone, "promotion").senders).toBe(totals.sure.senders);
  });

  // Guards: "every sure sender" reaching a sure sender the person took out or decided otherwise.
  it("leaves every changed sure sender out of the bulk call and acts on the decided ones alone", () => {
    let plan = decide(EMPTY_PLAN, row("s1"), null, "promotion");
    plan = decide(plan, row("s2"), "archive", "promotion");
    plan = decide(plan, row("c", { confidence: "call" }), "trash", "promotion");
    const steps = stepsOf(plan, "promotion");
    expect(steps.bulk).toBe("trash");
    expect(steps.except.get("a1")).toEqual(["s1", "s2", "c"]);
    expect(steps.single.map((s) => [s.row.senderKey, s.decision])).toEqual([
      ["s2", "archive"],
      ["c", "trash"],
    ]);
  });

  // Guards: "Pick none" leaving some sure senders in the bulk call, or dropping senders the person decided by hand.
  it("picks no sure sender after Pick none, keeps hand decisions, and Pick all restores Pochi's picks", () => {
    let plan = decide(EMPTY_PLAN, row("c", { confidence: "call" }), "archive", "promotion");
    plan = pickSure(plan, false);
    expect(decisionOf(plan, row("s"), "promotion")).toBeNull();
    expect(stepsOf(plan, "promotion").bulk).toBeNull();
    expect(summarize(plan, totals, outsideOf(plan), "promotion").senders).toBe(1);
    plan = decide(plan, row("s"), "trash", "promotion");
    expect(stepsOf(plan, "promotion").single).toHaveLength(2);
    plan = pickSure(plan, true);
    expect(stepsOf(plan, "promotion").single.map((s) => s.row.senderKey)).toEqual(["c"]);
    expect(decisionOf(plan, row("s"), "promotion")).toBe("trash");
  });
  // Guards: a sender decided while it was sure or the person's call, now protected, moving all its mail with no confirm line (ADR 0012).
  it("drops a decision whose sender has turned protected since, but keeps one the person confirmed as protected", () => {
    let plan = decide(EMPTY_PLAN, row("c", { confidence: "call" }), "trash", "promotion");
    plan = decide(plan, row("p", { confidence: "protected" }), "archive", "promotion");
    const now = reconcile(plan, [
      row("c", { confidence: "protected" }),
      row("p", { confidence: "protected", emails: 12 }),
    ]);
    expect([...now.decided.keys()]).toEqual(["a1|p"]);
    expect(now.decided.get("a1|p")?.row.emails).toBe(12);
    expect(stepsOf(now, "promotion").single.map((s) => s.row.senderKey)).toEqual(["p"]);
  });

  // Guards: an unsubscribe sent to a sender that lost its link or that the person kept since (ADR 0013).
  it("checks an unsubscribe again against today's link and Keep", () => {
    let plan = decide(EMPTY_PLAN, row("l", { confidence: "call" }), "unsubscribe", "promotion");
    plan = decide(plan, row("k", { confidence: "call" }), "unsubscribe", "promotion");
    plan = decide(plan, row("s", { confidence: "call" }), "unsubscribe", "promotion");
    const now = reconcile(plan, [
      row("l", { confidence: "call", canUnsubscribe: false }),
      row("k", { confidence: "call", kept: true }),
      row("s", { confidence: "call" }),
    ]);
    expect([...now.decided.values()].map((d) => [d.row.senderKey, d.decision])).toEqual([
      ["l", "archive"],
      ["k", "archive"],
      ["s", "unsubscribe"],
    ]);
  });

  // Guards: the run using the row a sender had when it was changed, or a sender no longer sure still left out of the bulk.
  it("keeps today's row of a changed sender, and keeps it out of the bulk whatever its confidence today", () => {
    let plan = decide(EMPTY_PLAN, row("s1"), null, "promotion");
    plan = decide(plan, row("s2"), null, "promotion");
    const now = reconcile(plan, [row("s1", { emails: 4 }), row("s2", { confidence: "call" })]);
    expect(now.out.get("a1|s1")?.emails).toBe(4);
    expect(stepsOf(now, "promotion").except.get("a1")).toEqual(["s1", "s2"]);
    expect(reconcile(plan, []).out.size).toBe(2);
  });

  // Guards: the bulk moving a sender the person unticked or chose Keep for, because it sits on a page not loaded now.
  it("leaves every changed sender out of the bulk, loaded or not", () => {
    let plan = decide(EMPTY_PLAN, row("gone"), null, "promotion");
    plan = decide(plan, row("kept"), "keep", "promotion");
    const now = reconcile(plan, [row("other")]);
    expect(stepsOf(now, "promotion").except.get("a1")).toEqual(["gone", "kept"]);
  });

  // Guards: a decision on a sender not loaded at run time silently not applied, while the card still counts that sender.
  it("runs and counts a decision on a sender that is not loaded", () => {
    let plan = decide(EMPTY_PLAN, row("s1"), "keep", "promotion");
    plan = decide(
      plan,
      row("c", { confidence: "call", emails: 7, actionableEmails: 7 }),
      "trash",
      "promotion",
    );
    const now = reconcile(plan, [row("other")]);
    expect(stepsOf(now, "promotion").single.map((s) => [s.row.senderKey, s.decision])).toEqual([
      ["s1", "keep"],
      ["c", "trash"],
    ]);
    const summary = summarize(now, totals, outsideOf(now), "promotion");
    expect(summary.trash).toEqual({ senders: 3, emails: 27, bytes: 3_000 });
    expect(summary.keep.senders).toBe(1);
    expect(summary.stays).toMatchObject({ senders: 1, emails: 10 });
    expect(summary.senders).toBe(4);
  });

  // Guards: after Pick none, a sure sender picked again or kept counted both as leaving and as staying.
  it("counts a sure sender picked or kept after Pick none once, where it goes", () => {
    const a = row("a", { emails: 25, actionableEmails: 25 });
    const b = row("b");
    const two = { ...totals, sure: sureOf([a, b]) };
    const none = pickSure(EMPTY_PLAN, false);
    const picked = summarize(decide(none, a, "trash", "promotion"), two, two.sure, "promotion");
    expect(picked.trash).toMatchObject({ senders: 1, emails: 25 });
    expect(picked.stays).toEqual({ senders: 1, emails: 10, one: null });
    const kept = decide(decide(none, a, "trash", "promotion"), b, "keep", "promotion");
    const both = summarize(kept, two, two.sure, "promotion");
    expect(both.trash).toMatchObject({ senders: 1, emails: 25 });
    expect(both.stays).toEqual({ senders: 1, emails: 10, one: { row: b, kept: true } });
  });

  // Guards: a Keep that was not applied (nothing kept) dropped after the run, so the sender is picked by default again.
  it("leaves every sure sender decided by hand out of Pochi's picks after a run, Keep included", () => {
    const a = row("a");
    const b = row("b");
    const after = settled(decide(EMPTY_PLAN, a, "keep", "promotion"), null);
    expect(decisionOf(after, a, "promotion")).toBeNull();
    expect(decisionOf(after, b, "promotion")).toBe("trash");
  });

  // Guards: a sender whose Keep was applied shown as "you took it out" in what stays.
  it("counts in what stays only the senders taken out that are still sure", () => {
    const a = row("a");
    const b = row("b");
    const after = settled(decide(EMPTY_PLAN, a, "keep", "promotion"), null);
    const now = reconcile(after, [row("a", { confidence: "kept", kept: true }), b]);
    const section = { ...totals, sure: sureOf([b]) };
    expect(summarize(now, section, outsideOf(now, [b]), "promotion").stays).toEqual({
      senders: 0,
      emails: 0,
      one: null,
    });
  });

  // Guards: a decision that ran before a failure run again or counted again, or its sender, still listed on a page not loaded, picked again for a stronger act.
  it("keeps a sender a run already handled out of the card and the bulk, listed or gone", () => {
    const a = row("a");
    const b = row("b");
    const after = settled(decide(EMPTY_PLAN, a, "archive", "promotion"), new Set(["a1|a"]));
    expect(stepsOf(after, "promotion").single).toEqual([]);
    expect(stepsOf(after, "promotion").except.get("a1")).toEqual(["a"]);
    expect(decisionOf(after, a, "promotion")).toBeNull();
    const gone = { ...totals, sure: sureOf([b]) };
    expect(summarize(after, gone, outsideOf(after, [b]), "promotion").trash).toMatchObject({
      senders: 1,
      emails: 10,
    });
    const left = { ...totals, sure: sureOf([a, b]) };
    const summary = summarize(after, left, outsideOf(after, [a, b]), "promotion");
    expect(summary.trash).toMatchObject({ senders: 1, emails: 10 });
    expect(summary.stays).toEqual({ senders: 1, emails: 10, one: { row: a, kept: false } });
  });

  // Guards: a decision dropped for a sender that turned protected coming back once its row unloads.
  it("tells when a loaded row changes a decision, so it can be saved", () => {
    const a = row("a");
    const plan = decide(EMPTY_PLAN, a, "archive", "promotion");
    expect(drifted(plan, reconcile(plan, [a]))).toBe(false);
    const now = reconcile(plan, [row("a", { confidence: "protected" })]);
    expect(drifted(plan, now)).toBe(true);
    expect(stepsOf(reconcile(now, []), "promotion").single).toEqual([]);
  });
});
