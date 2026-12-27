import { unwrap } from "@pochimail/kernel/result";
import { ACCOUNT_1, WS_A } from "@pochimail/testing/fixtures";
import { describe, expect, it } from "vitest";
import { harness, mail, put } from "../test-support/harness.ts";

const domainRows = (h: ReturnType<typeof harness>) =>
  h.storage.reader.prepare("SELECT sender_hash, domain FROM sender_domain ORDER BY domain").all();

const hashOf = (h: ReturnType<typeof harness>, from: string) =>
  h.storage.senderHasher.hash(ACCOUNT_1, from);

const flagRows = (h: ReturnType<typeof harness>) =>
  h.storage.reader.prepare("SELECT account_mail FROM sender_domain ORDER BY domain").pluck().all();

describe("a sync keeps the domain of a new sender", () => {
  // Guards: a sender's address or name stored with its domain, or a sender of a later sync left without one (ADR 0014 addendum).
  it("stores only the registrable domain of each sender, once", async () => {
    const h = harness();
    await put(h, [
      mail(1, { from: "news@mail.shop.example.co.uk" }),
      mail(2, { from: "news@mail.shop.example.co.uk" }),
    ]);
    await put(h, [mail(3, { from: "alerts@bank.example" })]);
    expect(domainRows(h)).toEqual([
      { sender_hash: hashOf(h, "alerts@bank.example"), domain: "bank.example" },
      { sender_hash: hashOf(h, "news@mail.shop.example.co.uk"), domain: "example.co.uk" },
    ]);
    expect(flagRows(h)).toEqual([0, 0]);
  });

  // Guards: a sender stored before the flag existed never being read again, so it stays unknown.
  it("offers a sender without a flag to the backfill, and only that one", async () => {
    const h = harness();
    await put(h, [mail(1, { from: "a@old.example" }), mail(2, { from: "b@new.example" })]);
    h.storage.writer
      .prepare(
        "INSERT INTO derived (workspace_id, message_id, account_id, category, reason_code, confidence, model_version, derived_at) SELECT workspace_id, id, account_id, 'newsletter', '', 0.9, 'test', '' FROM message",
      )
      .run();
    h.storage.writer
      .prepare("UPDATE sender_domain SET account_mail = NULL WHERE domain = 'old.example'")
      .run();
    const todo = unwrap(await h.uow.reads.mailboxFacts.unindexedSenders(WS_A, ACCOUNT_1, 10));
    expect(todo.map((each) => each.senderHash)).toEqual([hashOf(h, "a@old.example")]);
  });

  // Guards: a new account address stored without its flag.
  it("flags a sender that writes from an account address", async () => {
    const h = harness();
    await put(h, [mail(1, { from: "security@bank.example" })]);
    expect(flagRows(h)).toEqual([1]);
  });

  // Guards: a later sync regrouping a listed sender (`s:` to `d:`) under an open plan, so a sender left out is acted on.
  it("leaves a listed sender without a domain as it is, while a new sender of that company joins its group", async () => {
    const h = harness();
    await put(h, [mail(1, { from: "old@acme.example" }), mail(2, { from: "kept@acme.example" })]);
    h.storage.writer
      .prepare("DELETE FROM sender_domain WHERE sender_hash = ?")
      .run(hashOf(h, "old@acme.example"));
    await put(h, [mail(3, { from: "old@acme.example" }), mail(4, { from: "new@acme.example" })]);
    expect(domainRows(h)).toEqual(
      expect.arrayContaining([
        { sender_hash: hashOf(h, "kept@acme.example"), domain: "acme.example" },
        { sender_hash: hashOf(h, "new@acme.example"), domain: "acme.example" },
      ]),
    );
    expect(domainRows(h)).toHaveLength(2);
  });

  // Guards: the domain write turning a first scan into a per-message search. One transaction, like the sender insert,
  // so the figure is the write and not the runner's commits (about 6 s here, 14 s for that insert on Windows).
  it("syncs 100,000 messages from 10,000 senders inside its budget", {
    timeout: 120_000,
  }, async () => {
    const h = harness();
    const messages = Array.from({ length: 100_000 }, (_, i) =>
      mail(i + 1, { from: `sender@s${(i + 1) % 10_000}.example` }),
    );
    const start = performance.now();
    await put(h, messages);
    const ms = performance.now() - start;
    console.info(`sync of 100,000 messages: ${Math.round(ms)} ms`);
    expect(h.storage.reader.prepare("SELECT count(*) AS n FROM sender_domain").get()).toEqual({
      n: 10_000,
    });
    expect(ms).toBeLessThan(60_000);
  });
});
