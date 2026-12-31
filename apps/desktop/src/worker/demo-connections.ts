import type { MessageId } from "@pochimail/kernel/ids";
import { ok } from "@pochimail/kernel/result";
import { type IncomingMessage, incomingMessageSchema } from "@pochimail/mailbox/model/message";
import type { AccountEventKind } from "@pochimail/mailbox/policies/account-event";
import type { ConnectionReads } from "@pochimail/mailbox/ports/connection-reads";
import type { MailProvider } from "@pochimail/workflows/ports/mail-provider";
import type { WorkerAdapters } from "./app.ts";

type Sent = readonly [kind: AccountEventKind | "mail", monthsAgo: number];

const COMPANIES: readonly (readonly [name: string, ...sent: Sent[]])[] = [
  ["Northbank", ["new-sign-in", 0], ["account-created", 40]],
  ["Paperkite", ["password-reset", 9], ["new-sign-in", 24], ["account-created", 55]],
  ["Tramline Rail", ["account-created", 17]],
  ["Cloudnest", ["new-sign-in", 26]],
  ["Quillpad", ["account-created", 44]],
  ["Ferry & Co", ["account-created", 49]],
  ["Glasshouse", ["password-reset", 66], ["verify-address", 80]],
  ["Birchmail", ["account-created", 82]],
  ["Mapfold", ["password-reset", 85]],
  ["Tuneloft", ["account-closed", 18], ["account-created", 60]],
  ["Harbor Forum", ["account-closed", 38]],
  ["Parkside Gym", ["plan-started", 33]],
  ["Harbor Energy", ["mail", 0], ["plan-started", 34]],
  ["Reelbox and the Weekend Cinema Film Society", ["mail", 1], ["plan-started", 22]],
  ["Copper Kettle", ["order", 1], ["order", 8]],
  ["Juniper Outfitters", ["order", 5]],
  ["Bramble Books", ["order", 12]],
  ["Fieldhouse", ["order", 20]],
  ["Saltmarsh Supply", ["order", 29]],
  ["Little Weir", ["order", 45]],
];

const slug = (name: string) => name.toLowerCase().replaceAll(/[^a-z]+/g, "-");

const monthsBefore = (now: number, months: number): string => {
  const date = new Date(now);
  date.setUTCMonth(date.getUTCMonth() - months, 3);
  return date.toISOString();
};

export const demoConnectionMail = (now: number) =>
  COMPANIES.flatMap(([name, ...sent]) =>
    sent.map(([kind, monthsAgo], n) => ({
      name,
      domain: `${name.toLowerCase().replaceAll(/[^a-z]+/g, "")}.example`,
      ...(kind === "mail" ? {} : { kind }),
      messageId: `demo-proof-${slug(name)}-${n}` as MessageId,
      receivedAt: monthsBefore(now, monthsAgo),
    })),
  );

const SUBJECTS: Record<Sent[0], string> = {
  "account-created": "Welcome, your account is ready",
  "account-closed": "Your account is closed",
  "new-sign-in": "New sign-in to your account",
  "password-reset": "Reset your password",
  "verify-address": "Confirm your address",
  "plan-started": "Your plan has started",
  order: "Your order is on its way",
  mail: "This month’s statement",
};

/** The invented mail is in no fixture mailbox, so a company's list is answered from here. */
export function withDemoCompanyMail(
  provider: MailProvider,
  owner: Pick<IncomingMessage, "workspaceId" | "accountId">,
  now: number,
): MailProvider {
  const invented = demoConnectionMail(now);
  return {
    ...provider,
    searchSender: async (domain, page, signal) => {
      const found = await provider.searchSender(domain, page, signal);
      if (!found.ok || page !== null) return found;
      const added = invented
        .filter((mail) => mail.domain === domain)
        .map(({ messageId, kind, receivedAt }) =>
          incomingMessageSchema.parse({
            ...owner,
            schemaVersion: 1,
            id: messageId,
            threadId: messageId,
            from: `hello@${domain}`,
            to: [],
            subject: SUBJECTS[kind ?? "mail"],
            snippet: "",
            receivedAt,
            hasListUnsubscribe: false,
            opened: false,
            topicIds: [],
          }),
        );
      return ok({ ...found.value, messages: [...added, ...found.value.messages] });
    },
  };
}

export function withDemoConnections(
  uow: WorkerAdapters["uow"],
  invented: ConnectionReads,
): WorkerAdapters["uow"] {
  const connections: typeof uow.reads.connections = {
    summary: async (ws, accountIds, domain) => {
      const stored = await uow.reads.connections.summary(ws, accountIds, domain);
      if (!stored.ok) return stored;
      const added = await invented.summary(ws, accountIds, domain);
      if (!added.ok) return added;
      const dates = [stored.value.lastReceivedAt, added.value.lastReceivedAt];
      return ok({
        emails: stored.value.emails + added.value.emails,
        opened: stored.value.opened + added.value.opened,
        lastReceivedAt:
          dates
            .filter((date) => date !== null)
            .sort()
            .at(-1) ?? null,
      });
    },
    proofs: async (ws, accountIds, q) => {
      const stored = await uow.reads.connections.proofs(ws, accountIds, q);
      if (!stored.ok) return stored;
      const added = await invented.proofs(ws, accountIds, q);
      if (!added.ok) return added;
      return ok(
        [...stored.value, ...added.value].toSorted((a, b) =>
          b.receivedAt.localeCompare(a.receivedAt),
        ),
      );
    },
    lastEmails: async (ws, accountIds, domains) => {
      const stored = await uow.reads.connections.lastEmails(ws, accountIds, domains);
      if (!stored.ok) return stored;
      const added = await invented.lastEmails(ws, accountIds, domains);
      return added.ok ? ok(new Map([...stored.value, ...added.value])) : added;
    },
  };
  return { ...uow, reads: { ...uow.reads, connections } };
}
