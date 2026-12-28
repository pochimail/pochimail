import type { AccountId, WorkspaceId } from "@pochimail/kernel/ids";
import { ok } from "@pochimail/kernel/result";
import type { WorkerAdapters } from "./app.ts";
import { createDemoServiceReads, type DemoDocument } from "./demo-documents.ts";

// The demo library's mail is not in the demo mail store, so its issuers are added to the services here.
export async function withDemoIssuers(
  uow: WorkerAdapters["uow"],
  workspaceId: WorkspaceId,
  accountId: AccountId | undefined,
  documents: readonly DemoDocument[],
): Promise<WorkerAdapters["uow"]> {
  if (accountId === undefined) return uow;
  const issuers = [...new Set(documents.map((each) => each.domain))];
  const recorded = await uow.run((tx) =>
    tx.repositories.senderDomains.record(
      workspaceId,
      accountId,
      issuers.map((domain) => ({
        senderHash: `demo-doc:${domain}`,
        domain,
        accountMail: false,
      })),
    ),
  );
  if (!recorded.ok) throw recorded.error;
  const mailbox = uow.reads.services;
  const library = createDemoServiceReads(workspaceId, accountId, documents);
  const services: typeof mailbox.services = async (ws, accountIds, q) => {
    const written = await mailbox.services(ws, accountIds, q);
    if (!written.ok) return written;
    const issued = await library.services(ws, accountIds, q);
    if (!issued.ok) return issued;
    return ok([...written.value, ...issued.value]);
  };
  return { ...uow, reads: { ...uow.reads, services: { services } } };
}
