import { ok } from "@pochimail/kernel/result";
import type { ServiceChoice, ServiceChoiceRepository } from "../ports/service-choice-repository.ts";

export type ChoiceRows = Map<string, ServiceChoice & { readonly workspaceId: string }>;

const keyOf = (ws: string, accountId: string, domain: string) => [ws, accountId, domain].join("/");

export function createInMemoryServiceChoices(rows: () => ChoiceRows): ServiceChoiceRepository {
  return {
    list: async (ws, accountIds) =>
      ok(
        [...rows().values()]
          .filter((r) => r.workspaceId === ws && accountIds.includes(r.accountId))
          .map(({ workspaceId: _, ...choice }) => choice)
          .sort((a, b) =>
            keyOf("", a.accountId, a.domain).localeCompare(keyOf("", b.accountId, b.domain)),
          ),
      ),
    save: async (ws, choice) => {
      rows().set(keyOf(ws, choice.accountId, choice.domain), { ...choice, workspaceId: ws });
      return ok(undefined);
    },
    remove: async (ws, accountId, domain) => {
      rows().delete(keyOf(ws, accountId, domain));
      return ok(undefined);
    },
  };
}
