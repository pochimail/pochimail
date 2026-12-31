// Guards: a company listed under the wrong kind, a closed account shown as open, or "Not mine" that cannot be undone.
import type { AccountId, MessageId, WorkspaceId } from "@pochimail/kernel/ids";
import { ok, unwrap } from "@pochimail/kernel/result";
import { describe, expect, it } from "vitest";
import type { AccountEventKind } from "./policies/account-event.ts";
import { connectionOf, type Proof, shelfOf } from "./policies/connections.ts";
import type { ConnectionUnitOfWork } from "./ports/connection-unit-of-work.ts";
import {
  connectionDismissalContract,
  connectionMarkContract,
  connectionReadsContract,
} from "./testing/connection-contracts.ts";
import {
  createInMemoryConnectionDismissals,
  createInMemoryConnectionMarks,
  createInMemoryConnectionReads,
  type DismissalRows,
  type MarkRows,
  type ProofSeed,
} from "./testing/in-memory-connections.ts";
import { DismissConnection } from "./use-cases/dismiss-connection.ts";
import { CONNECTION_PAGE_SIZE, ListConnections } from "./use-cases/list-connections.ts";
import { MarkConnection } from "./use-cases/mark-connection.ts";
import { RestoreConnection } from "./use-cases/restore-connection.ts";
import { RestoreConnectionMarks } from "./use-cases/restore-connection-marks.ts";

connectionReadsContract(async (seed) => createInMemoryConnectionReads(() => seed));
connectionDismissalContract(() => {
  const rows: DismissalRows = new Map();
  return createInMemoryConnectionDismissals(() => rows);
});

connectionMarkContract(() => {
  const rows: MarkRows = new Map();
  return createInMemoryConnectionMarks(() => rows);
});

const WS = "ws-a" as WorkspaceId;
const ACCOUNT = "acc-1" as AccountId;

const proofs = (...kinds: AccountEventKind[]): Proof[] =>
  kinds.map((kind, n) => ({
    kind,
    accountId: ACCOUNT,
    messageId: `msg-${n}` as MessageId,
    receivedAt: `2026-01-${String(28 - n).padStart(2, "0")}T00:00:00.000Z`,
  }));

describe("the kind of a company, from its emails newest first", () => {
  it.each<[string, AccountEventKind[], string | undefined]>([
    ["a plan outranks an account", ["new-sign-in", "plan-started"], "subscriptions plan-started"],
    ["an account outranks an order", ["order", "account-created"], "accounts account-created"],
    ["orders alone", ["order", "order"], "orders order"],
    ["a closed account", ["account-closed", "account-created"], "accounts account-closed closed"],
    [
      "closed, then an order",
      ["order", "account-closed", "plan-started"],
      "accounts account-closed closed",
    ],
    [
      "opened again",
      ["password-reset", "account-closed", "plan-started"],
      "accounts password-reset",
    ],
    ["a lone address check", ["verify-address"], undefined],
    [
      "an address check beside a reset",
      ["verify-address", "password-reset"],
      "accounts password-reset",
    ],
  ])("%s", (_, kinds, expected) => {
    const found = connectionOf("acme.example", proofs(...kinds));
    expect(
      found && [found.kind, found.proof.kind, ...(found.closed ? ["closed"] : [])].join(" "),
    ).toBe(expected);
  });
});

function world(seed: readonly ProofSeed[]): ConnectionUnitOfWork {
  const rows: DismissalRows = new Map();
  const dismissals = createInMemoryConnectionDismissals(() => rows);
  const marked: MarkRows = new Map();
  const marks = createInMemoryConnectionMarks(() => marked);
  return {
    reads: {
      connections: createInMemoryConnectionReads(() => seed),
      connectionDismissals: dismissals,
      connectionMarks: marks,
    },
    run: (work) =>
      work({ repositories: { connectionDismissals: dismissals, connectionMarks: marks } }),
  };
}

const seeds = (domain: string, ...kinds: AccountEventKind[]): ProofSeed[] =>
  proofs(...kinds).map((proof) => ({
    ...proof,
    messageId: `${domain}-${proof.messageId}` as MessageId,
    workspaceId: WS,
    domain,
  }));

const NOW = new Date("2026-06-15T00:00:00.000Z");

const listOf = async (uow: ConnectionUnitOfWork, closed = false, own: string[] = []) =>
  unwrap(
    await new ListConnections({ uow }).execute(WS, [ACCOUNT], own, {
      kind: "accounts",
      closed,
      offset: 0,
      now: NOW,
    }),
  );

describe("the shelf of a company", () => {
  it.each<[string, string, string, AccountEventKind, string]>([
    ["an account email over two years old", "2024-06-14", "2026-06-01", "password-reset", "quiet"],
    ["an account email within two years", "2024-06-16", "2024-06-16", "password-reset", "recent"],
    ["a plan with no email this year", "2024-02-01", "2025-12-31", "plan-started", "quiet"],
    ["a plan still writing", "2024-02-01", "2026-01-02", "plan-started", "recent"],
    ["an order, by its year", "2023-05-01", "2026-01-02", "order", "2023"],
    ["a closed account", "2026-01-01", "2026-01-01", "account-closed", "closed"],
  ])("%s", (_, received, last, kind, shelf) => {
    const at = (day: string) => `${day}T00:00:00.000Z`;
    const found = connectionOf(
      "acme.example",
      proofs(kind).map((proof) => ({ ...proof, receivedAt: at(received) })),
    );
    expect(found && shelfOf(found, at(last), NOW)).toBe(shelf);
  });
});

describe("the list of connections", () => {
  it("counts every kind, lists closed accounts only when asked and leaves out own and free-mail domains", async () => {
    const uow = world([
      ...seeds("closed.example", "account-closed"),
      ...seeds("open.example", "password-reset"),
      ...seeds("shop.example", "order"),
      ...seeds("home.example", "password-reset"),
      ...seeds("gmail.com", "password-reset"),
    ]);
    const page = await listOf(uow, false, ["me@home.example"]);
    expect(page.counts).toEqual({ accounts: 2, subscriptions: 0, orders: 1 });
    expect(page.closed).toBe(1);
    expect(page.connections.map((c) => c.domain)).toEqual(["open.example"]);
    const all = await listOf(uow, true, ["me@home.example"]);
    expect(all.connections.map((c) => c.domain)).toEqual(["open.example", "closed.example"]);
  });

  it("hides a dismissed company until it is restored", async () => {
    const uow = world(seeds("open.example", "password-reset"));
    const dismissed = await new DismissConnection({ uow }).execute(WS, [ACCOUNT], "open.example");
    expect(dismissed).toEqual(ok([ACCOUNT]));
    expect((await listOf(uow)).counts.accounts).toBe(0);
    unwrap(await new RestoreConnection({ uow }).execute(WS, [ACCOUNT], "open.example"));
    expect((await listOf(uow)).counts.accounts).toBe(1);
  });

  it("shows a mark on the company, and undoes it", async () => {
    const uow = world(seeds("open.example", "password-reset"));
    const markOf = async () => (await listOf(uow)).connections[0]?.mark;
    const mark = new MarkConnection({ uow });
    unwrap(await mark.execute(WS, [ACCOUNT], "open.example", "keep"));
    const was = unwrap(await mark.execute(WS, [ACCOUNT], "open.example", "close"));
    expect(await markOf()).toBe("close");
    unwrap(await new RestoreConnectionMarks({ uow }).execute(WS, "open.example", was));
    expect(await markOf()).toBe("keep");
  });

  // Guards: a company whose newsletters are never opened buried among the others, or a closed one raised.
  it("lists the companies never read first", async () => {
    const uow = world([
      ...seeds("copper-kettle.example", "password-reset"),
      ...seeds("open.example", "password-reset"),
    ]);
    const page = unwrap(
      await new ListConnections({ uow }).execute(WS, [ACCOUNT], [], {
        kind: "accounts",
        closed: false,
        unopened: new Set(["open.example"]),
        offset: 0,
        now: NOW,
      }),
    );
    expect(page.connections.map((c) => [c.domain, c.shelf])[0]).toEqual(["open.example", "unread"]);
  });

  // Guards: "Show more" offered when the next page is empty, or missing when companies are left.
  it("says whether another page follows", async () => {
    const uow = world(
      Array.from({ length: CONNECTION_PAGE_SIZE + 1 }, (_, index) =>
        seeds(`company-${index}.example`, "password-reset"),
      ).flat(),
    );
    const moreAt = async (offset: number) =>
      unwrap(
        await new ListConnections({ uow }).execute(WS, [ACCOUNT], [], {
          kind: "accounts",
          closed: false,
          offset,
          now: NOW,
        }),
      ).more;
    expect(await moreAt(0)).toBe(true);
    expect(await moreAt(CONNECTION_PAGE_SIZE)).toBe(false);
  });

  // Guards: a search that misses a name typed with spaces, or a filter whose count does not match what it lists.
  it("narrows the list by mark and by a company's name", async () => {
    const uow = world([
      ...seeds("copper-kettle.example", "password-reset"),
      ...seeds("open.example", "password-reset"),
    ]);
    unwrap(await new MarkConnection({ uow }).execute(WS, [ACCOUNT], "open.example", "close"));
    const narrowed = async (over: { mark?: "change" | "close"; search?: string }) => {
      const page = unwrap(
        await new ListConnections({ uow }).execute(WS, [ACCOUNT], [], {
          kind: "accounts",
          closed: false,
          offset: 0,
          now: NOW,
          ...over,
        }),
      );
      expect(page.more).toBe(false);
      return { marked: page.marked, domains: page.connections.map((c) => c.domain) };
    };
    const marked = { change: 0, close: 1 };
    expect(await narrowed({ mark: "close" })).toEqual({ marked, domains: ["open.example"] });
    expect(await narrowed({ search: "Copper Kettle" })).toEqual({
      marked,
      domains: ["copper-kettle.example"],
    });
    expect((await narrowed({ search: "nothing" })).domains).toEqual([]);
    expect((await narrowed({ mark: "change" })).domains).toHaveLength(2);
  });
});
