// Guards: a newsletter, offer or person's mail counted as an account, or a real account email missed.
import { describe, expect, it } from "vitest";
import { COMMON_LOOK_ALIKES, COMMON_PHRASINGS } from "./account-event.phrasings.samples.ts";
import { LOOK_ALIKES, REAL_SUBJECTS } from "./account-event.samples.ts";
import { ACCOUNT_SEARCH_TERMS, accountEventKindSchema, accountEventOf } from "./account-event.ts";

const read = (subject: string, from = "no-reply@fernbank.test", hasListUnsubscribe = false) =>
  accountEventOf({ from, subject, hasListUnsubscribe });

const real = accountEventKindSchema.options.flatMap((kind) =>
  [...REAL_SUBJECTS[kind], ...COMMON_PHRASINGS[kind]].map((subject) => ({ kind, subject })),
);

describe("accountEventOf", () => {
  it("names every real account subject in en, fr and ja", () => {
    const wrong = real.filter(({ kind, subject }) => read(subject) !== kind);
    expect(wrong.map(({ subject }) => `${subject} -> ${read(subject)}`)).toEqual([]);
  });

  it("counts no newsletter, offer or look-alike", () => {
    expect(
      [...LOOK_ALIKES, ...COMMON_LOOK_ALIKES].filter((subject) => read(subject) !== undefined),
    ).toEqual([]);
  });

  it("reads a welcome only when it names the sender", () => {
    for (const subject of [
      "Welcome to Fernbank",
      "Bienvenue chez Fernbank",
      "Fernbankへようこそ",
    ]) {
      expect(read(subject)).toBe("account-created");
      expect(read(subject, "no-reply@quillpad.test")).toBeUndefined();
    }
  });

  it("counts nothing from a mailing list, a person or a marketing address", () => {
    for (const { subject } of real) {
      expect(read(subject, "no-reply@fernbank.test", true)).toBeUndefined();
      expect(read(subject, "sam.lee@gmail.com")).toBeUndefined();
      expect(read(subject, "newsletter@fernbank.test")).toBeUndefined();
    }
  });

  it("holds a search word in every real subject, so a server search finds it", () => {
    const missed = real.filter(
      ({ subject }) =>
        !ACCOUNT_SEARCH_TERMS.some((term) =>
          subject.normalize("NFKC").toLowerCase().includes(term),
        ),
    );
    expect(missed.map(({ subject }) => subject)).toEqual([]);
  });

  it("reads full-width Japanese punctuation and ignores an empty subject", () => {
    expect(read("【認証コード】４８２９１３")).toBe("verify-address");
    expect(read("")).toBeUndefined();
  });
});
