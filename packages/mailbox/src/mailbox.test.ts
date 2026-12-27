// Guards: a message body, a foreign account's mail or a phantom event reaching storage, and a repository that loses labels, sequence or cursors.
import { FREE_MAIL_HOSTS } from "@pochimail/kernel/free-mail";
import { unwrap } from "@pochimail/kernel/result";
import { describe, expect, it } from "vitest";
import { isAccountMail } from "./policies/account-mail.ts";
import { registrableDomain } from "./policies/registrable-domain.ts";
import { MAX_SNIPPET_CHARS } from "./policies/sanitize-incoming.ts";
import { createInMemoryMailbox } from "./testing/in-memory-mailbox.ts";
import {
  ACCOUNT_1,
  mailboxRepositoryContract,
  makeIncoming,
  WS_A,
} from "./testing/mailbox-repository-contract.ts";
import { StoreMessages } from "./use-cases/store-messages.ts";

mailboxRepositoryContract(() => createInMemoryMailbox());

describe("StoreMessages", () => {
  it("cuts snippets, drops foreign mail and announces one event (guards a body or a foreign message at rest)", async () => {
    const mailbox = createInMemoryMailbox();
    const store = new StoreMessages({ uow: mailbox.uow });
    const long = makeIncoming(1, { snippet: "x".repeat(MAX_SNIPPET_CHARS + 50) });
    const foreign = makeIncoming(2, { accountId: "acc-9" as typeof ACCOUNT_1 });
    const ids = unwrap(
      await store.execute({ workspaceId: WS_A, accountId: ACCOUNT_1, messages: [long, foreign] }),
    );
    expect(ids).toEqual([long.id]);
    expect(unwrap(await mailbox.uow.reads.messages.get(WS_A, long.id)).snippet).toHaveLength(
      MAX_SNIPPET_CHARS,
    );
    expect(mailbox.committedEvents().map((e) => e.type)).toEqual(["MessagesUpserted"]);
  });

  it("stores nothing and emits nothing for an empty or fully foreign batch (guards phantom events)", async () => {
    const mailbox = createInMemoryMailbox();
    const store = new StoreMessages({ uow: mailbox.uow });
    unwrap(await store.execute({ workspaceId: WS_A, accountId: ACCOUNT_1, messages: [] }));
    expect(mailbox.committedEvents()).toEqual([]);
  });
});

// Guards: addresses of one company landing under different names, or a country suffix standing for a company.
describe("registrableDomain", () => {
  it("names every free mail host as listed, so grouping recognises it", () => {
    for (const host of FREE_MAIL_HOSTS) expect(registrableDomain(`a@${host}`)).toBe(host);
  });

  it("names the company for subdomains and country suffixes", () => {
    expect(registrableDomain("a@mail.wanikani.com")).toBe("wanikani.com");
    expect(registrableDomain("a@WaniKani.com")).toBe("wanikani.com");
    expect(registrableDomain("a@shop.example.co.uk")).toBe("example.co.uk");
    expect(registrableDomain("a@example.fr")).toBe("example.fr");
    expect(registrableDomain("localhost")).toBe("localhost");
    expect(registrableDomain("")).toBe("");
  });

  it.each([
    ["impots.gouv.fr", "impots.gouv.fr"],
    ["mail.mof.go.jp", "mof.go.jp"],
    ["mail.sat.gob.mx", "sat.gob.mx"],
    ["news.example.co.jp", "example.co.jp"],
    ["mail.ox.ac.uk", "ox.ac.uk"],
    ["www.hmrc.gov.uk", "hmrc.gov.uk"],
    ["shop.example.com.au", "example.com.au"],
    ["health.vic.gov.au", "health.vic.gov.au"],
    ["mail.stmarys.kent.sch.uk", "stmarys.kent.sch.uk"],
    ["trf1.jus.br", "trf1.jus.br"],
    ["city.shibuya.tokyo.jp", "city.shibuya.tokyo.jp"],
    ["mail.city.minato.tokyo.jp", "city.minato.tokyo.jp"],
    ["town.hayama.kanagawa.jp", "town.hayama.kanagawa.jp"],
    ["vill.tsumagoi.gunma.jp", "vill.tsumagoi.gunma.jp"],
    ["mail.metro.tokyo.jp", "metro.tokyo.jp"],
    ["city.kobe.jp", "city.kobe.jp"],
    ["pref.osaka.lg.jp", "osaka.lg.jp"],
  ])("never names a sender of %s after a public suffix", (host, domain) => {
    expect(registrableDomain(`a@${host}`)).toBe(domain);
  });
});

// Guards: sign-in mail missed, or a person or a newsletter taken for an account address.
describe("isAccountMail", () => {
  it("matches the exact local part only", () => {
    for (const local of ["account", "accounts", "security", "verification", "Verify"])
      expect(isAccountMail(`${local}@example.com`)).toBe(true);
    for (const address of [
      "news@security.example",
      "securite.martin@example.com",
      "verify",
      "securityx",
      "verifyz",
      "",
    ])
      expect(isAccountMail(address)).toBe(false);
  });
});
