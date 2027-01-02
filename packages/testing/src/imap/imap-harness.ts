import { createInMemorySecretStore } from "@pochimail/accounts/testing/in-memory-secret-store";
import { idIn } from "@pochimail/imap/mapping";
import {
  createImapProvider,
  type ImapProvider,
  type ImapProviderDeps,
} from "@pochimail/imap/provider";
import type { AccountId, MessageId, ThreadId } from "@pochimail/kernel/ids";
import { ok, unwrap } from "@pochimail/kernel/result";
import type { IncomingMessage } from "@pochimail/mailbox/model/message";
import type { MailHistory } from "@pochimail/mailbox/ports/mail-history";
import type { MailProvider } from "@pochimail/workflows/ports/mail-provider";
import { ACCOUNT_1, WS_A } from "../fixtures.ts";
import {
  FAKE_IMAP_PASSWORD,
  FAKE_IMAP_USER,
  type FakeImapOptions,
  startFakeImapServer,
} from "./fake-imap-server.ts";

export const live = () => new AbortController().signal;

export async function createImapHarness(
  options: FakeImapOptions &
    Pick<ImapProviderDeps, "unsubscribe"> & {
      allowFolders?: boolean;
      pageSize?: number;
      onSkipped?: (count: number) => void;
      password?: string;
      accountId?: AccountId;
    } = {},
) {
  const server = await startFakeImapServer(options);
  const secrets = createInMemorySecretStore();
  unwrap(await secrets.set("imap-password", options.password ?? FAKE_IMAP_PASSWORD));
  const deps: ImapProviderDeps = {
    workspaceId: WS_A,
    accountId: options.accountId ?? ACCOUNT_1,
    endpoint: server.endpoint,
    user: FAKE_IMAP_USER,
    auth: { kind: "password", secrets, key: "imap-password" },
    allowFolders: async () => options.allowFolders ?? false,
    ...(options.unsubscribe === undefined ? {} : { unsubscribe: options.unsubscribe }),
    sync: {
      ...(options.pageSize === undefined ? {} : { pageSize: options.pageSize }),
      ...(options.onSkipped === undefined ? {} : { onSkipped: options.onSkipped }),
    },
  };
  return { server, deps };
}

export async function connectImap(deps: ImapProviderDeps): Promise<ImapProvider> {
  return unwrap(await createImapProvider(deps, live()));
}

/** Gives synced mail the ids and owners the contract suites delivered it with. */
export function asDelivered(provider: ImapProvider) {
  const byImapId = new Map<string, string>();
  const owners = new Map<string, Pick<IncomingMessage, "workspaceId" | "accountId">>();
  const onServer = (id: MessageId) => idIn(ACCOUNT_1, `<${id}>`) as MessageId;
  const delivered = (id: MessageId) => (byImapId.get(id) ?? id) as MessageId;
  // The spread keeps the history methods: dates need no translating.
  const translated: MailProvider & MailHistory = {
    ...provider,
    searchSender: async (domain, page, signal) => {
      const found = await provider.searchSender(domain, page, signal);
      if (!found.ok) return found;
      const messages = found.value.messages.map((m) => ({ ...m, id: delivered(m.id) }));
      return ok({ ...found.value, messages });
    },
    fetchMessages: async (ids, signal) => {
      const asked = new Map(ids.map((id) => [onServer(id), id]));
      const found = await provider.fetchMessages([...asked.keys()], signal);
      if (!found.ok) return found;
      return ok(found.value.map((m) => ({ ...m, id: asked.get(m.id) ?? m.id })));
    },
    messageLink: (id, signal) => provider.messageLink(onServer(id), signal),
    mailboxState: async (page, signal) => {
      const found = await provider.mailboxState(page, signal);
      return found.ok ? ok({ ...found.value, ids: found.value.ids.map(delivered) }) : found;
    },
    missingIds: async (ids, signal) => {
      const found = await provider.missingIds(ids.map(onServer), signal);
      return found.ok ? ok(found.value.map(delivered)) : found;
    },
    applyCommands: async (commands, signal) => {
      const result = await provider.applyCommands(
        commands.map((c) => ({ ...c, messageIds: c.messageIds.map(onServer) })),
        signal,
      );
      if (!result.ok) return result;
      const back = <T extends { messageIds: MessageId[] }>(command: T): T => ({
        ...command,
        messageIds: command.messageIds.map(delivered),
      });
      return ok(
        result.value.map(({ command, inverse }) => ({
          command: back(command),
          inverse: inverse && back(inverse),
        })),
      );
    },
    sync: async (cursor, signal) => {
      const batch = await provider.sync(cursor, signal);
      if (!batch.ok) return batch;
      return ok({
        ...batch.value,
        messages: batch.value.messages.map((m) => {
          const id = delivered(m.id);
          const threadId = (byImapId.get(m.threadId) ?? m.threadId) as ThreadId;
          return { ...m, ...owners.get(id), id, threadId };
        }),
      });
    },
  };
  const remember = (message: IncomingMessage) => {
    byImapId.set(idIn(ACCOUNT_1, `<${message.id}>`), message.id);
    byImapId.set(idIn(ACCOUNT_1, `<${message.threadId}>`), message.threadId);
    const { workspaceId, accountId } = message;
    owners.set(message.id, { workspaceId, accountId });
  };
  return { provider: translated, remember };
}
