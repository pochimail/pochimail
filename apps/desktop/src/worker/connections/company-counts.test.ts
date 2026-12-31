import type { SenderGroup } from "@pochimail/cleanup/ports/mailbox-facts";
import type { AccountId, WorkspaceId } from "@pochimail/kernel/ids";
import { ok } from "@pochimail/kernel/result";
import { describe, expect, it } from "vitest";
import { createCompanyCounts } from "./company-counts.ts";

const group = (domain: string | null, count: number, confidence: SenderGroup["confidence"]) =>
  ({ domain, count, confidence }) as SenderGroup;

const counts = createCompanyCounts({
  workspaceId: "ws" as WorkspaceId,
  uow: {
    reads: {
      mailboxFacts: {
        senderGroups: async (_ws, accountId) =>
          ok(
            accountId === "a"
              ? [
                  group("quiet.example", 3, "sure"),
                  group("mixed.example", 5, "sure"),
                  group("mixed.example", 1, "call"),
                  group(null, 9, "sure"),
                ]
              : [group("quiet.example", 2, "sure"), group("mixed.example", 4, "sure")],
          ),
      },
    },
  },
});

describe("company counts", () => {
  // Guards: a company called never opened because its opened sender came after the first page of groups.
  it("reads every sender group before calling a company never opened", async () => {
    const all = [
      group("late.example", 9, "sure"),
      ...Array.from({ length: 5000 }, (_, i) => group(`s${i}.example`, 2, "call")),
      group("late.example", 1, "call"),
    ];
    const paged = createCompanyCounts({
      workspaceId: "ws" as WorkspaceId,
      uow: {
        reads: {
          mailboxFacts: {
            senderGroups: async (_ws, _account, { limit, offset }) =>
              ok(all.slice(offset, offset + limit)),
          },
        },
      },
    });
    expect([...(await paged.unopenedBy(["a"] as AccountId[]))]).toEqual([]);
  });

  // Guards: a company called never opened although one of its senders was, or accounts not added up.
  it("counts a company's newsletters only where every sender of it is sure", async () => {
    const found = await counts.unopenedBy(["a", "b"] as AccountId[]);
    expect([...found]).toEqual([
      ["quiet.example", 5],
      ["mixed.example", 4],
    ]);
  });
});
