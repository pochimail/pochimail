// Guards: a list read for an account that is not there, or a provider failure shown as a company with no mail.
import { accountSchema } from "@pochimail/accounts/model/account";
import { createInMemoryAccounts } from "@pochimail/accounts/testing/in-memory-accounts";
import { NotFound, RateLimited } from "@pochimail/kernel/errors";
import type { WorkspaceId } from "@pochimail/kernel/ids";
import { err, ok } from "@pochimail/kernel/result";
import type { MailProvider } from "@pochimail/workflows/ports/mail-provider";
import { describe, expect, it, vi } from "vitest";
import { createSenderMailProcedures } from "./sender-mail-procedures.ts";

const workspaceId = "workspace" as WorkspaceId;

async function procedureOver(searchSender: MailProvider["searchSender"]) {
  const { uow } = createInMemoryAccounts();
  const account = accountSchema.parse({
    schemaVersion: 1,
    id: "account-1",
    workspaceId,
    provider: "google",
    address: "a@example.test",
    connectedAt: "2026-01-01T00:00:00.000Z",
  });
  await uow.run(({ repositories }) => repositories.accounts.save(account));
  const providerFor = () => ({ searchSender }) as unknown as MailProvider;
  const procedure = createSenderMailProcedures({ workspaceId, uow, providerFor })[
    "mail.fromSender"
  ];
  if (procedure === undefined) throw new Error("mail.fromSender is not registered");
  return (accountId: string) =>
    Promise.resolve(procedure({ accountIds: [accountId], domain: "shop.example" }));
}

describe("mail.fromSender", () => {
  it.each(["", "unknown"])("refuses the account id %j without reading mail", async (accountId) => {
    const searchSender = vi.fn(async () => ok({ messages: [], next: null }));
    const fromSender = await procedureOver(searchSender);
    await expect(fromSender(accountId)).rejects.toThrow(accountId === "" ? Error : NotFound);
    expect(searchSender).not.toHaveBeenCalled();
  });

  it("throws the provider's error", async () => {
    const failure = new RateLimited();
    const fromSender = await procedureOver(async () => err(failure));
    await expect(fromSender("account-1")).rejects.toBe(failure);
  });
});
