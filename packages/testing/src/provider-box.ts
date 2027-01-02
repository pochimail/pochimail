import type { MailProviderError } from "@pochimail/actions/ports/mail-commands";
import type { ErrorCode } from "@pochimail/kernel/errors";
import type { IncomingMessage } from "@pochimail/mailbox/model/message";
import type { MailReader, SyncCursor } from "@pochimail/mailbox/ports/mail-reader";
import { makeIncomingMessage } from "./fixtures.ts";
import { createGmailHarness } from "./gmail/gmail-harness.ts";
import { createGraphHarness } from "./graph/graph-harness.ts";
import { connectImap, createImapHarness, live } from "./imap/imap-harness.ts";

/** One provider's adapter on its fake server, with the ways that server can go wrong. */
export interface ProviderBox {
  readonly provider: Pick<MailReader<MailProviderError>, "sync">;
  deliver(messages: readonly IncomingMessage[]): void;
  /** The server will never hand these messages over. */
  refuse(...messages: IncomingMessage[]): void;
  /** The server fails on these messages, every time, until `restore`. */
  stumble(...messages: IncomingMessage[]): void;
  dropConnection(): void;
  restore(): void;
  revokeAccess(): void;
  /** How many messages the adapter said it left out. */
  skipped(): number;
  close(): void;
}

type Make = (pageSize?: number) => Promise<ProviderBox>;

const counter = () => {
  let total = 0;
  return {
    onSkipped: (count: number) => {
      total += count;
    },
    total: () => total,
  };
};

const sized = (pageSize: number | undefined) => (pageSize === undefined ? {} : { pageSize });

const gmail = async (pageSize?: number) => {
  const skips = counter();
  const h = createGmailHarness({ ...sized(pageSize), onSkipped: skips.onSkipped });
  return {
    ...h,
    deliver: (messages: readonly IncomingMessage[]) => h.deliver(...messages),
    refuse: (...messages: IncomingMessage[]) =>
      h.server.refuseWhen(({ path }) =>
        messages.some((m) => path === `messages/${m.id}`)
          ? { status: 403, reason: "forbidden" }
          : undefined,
      ),
    stumble: (...messages: IncomingMessage[]) =>
      h.server.refuseWhen(({ path }) =>
        messages.some((m) => path === `messages/${m.id}`) ? { status: 500 } : undefined,
      ),
    dropConnection: h.unplug,
    restore: () => {
      h.plugIn();
      h.server.refuseWhen(undefined);
      h.clock.advance(3_600_000);
    },
    revokeAccess: () => h.server.acceptOnly("none"),
    skipped: skips.total,
    close: () => {},
  };
};

const graph = async (pageSize?: number) => {
  const skips = counter();
  const h = createGraphHarness({ ...sized(pageSize), onSkipped: skips.onSkipped });
  const stumbled: string[] = [];
  return {
    ...h,
    deliver: (messages: readonly IncomingMessage[]) => h.deliver(...messages),
    refuse: (...messages: IncomingMessage[]) => {
      for (const { id } of messages) h.server.refuseMessage(id, 403);
    },
    stumble: (...messages: IncomingMessage[]) => {
      for (const { id } of messages) {
        stumbled.push(id);
        h.server.refuseMessage(id, 500);
      }
    },
    dropConnection: h.unplug,
    restore: () => {
      h.plugIn();
      for (const id of stumbled) h.server.refuseMessage(id);
      h.clock.advance(3_600_000);
    },
    revokeAccess: () => h.server.acceptOnly("none"),
    skipped: skips.total,
    close: () => {},
  };
};

const imap = async (pageSize?: number) => {
  const skips = counter();
  const { server, deps } = await createImapHarness({
    ...sized(pageSize),
    onSkipped: skips.onSkipped,
  });
  return {
    server,
    provider: await connectImap(deps),
    deliver: (messages: readonly IncomingMessage[]) => {
      for (const message of messages) server.add(message);
    },
    refuse: (...messages: IncomingMessage[]) => {
      for (const { id } of messages) server.refuseMessage(id);
    },
    stumble: (...messages: IncomingMessage[]) => {
      for (const { id } of messages) server.refuseMessage(id, "SERVERBUG");
    },
    dropConnection: () => server.failNext("FETCH", "drop"),
    restore: server.forgive,
    revokeAccess: server.changePassword,
    skipped: skips.total,
    close: server.close,
  };
};

export const PROVIDERS = { gmail, graph, imap } satisfies Record<string, Make>;

/** Numbered from 1, so the highest number is the newest. */
export const mailbox = (count: number): IncomingMessage[] =>
  Array.from({ length: count }, (_, i) => makeIncomingMessage(i + 1));

export interface Walk {
  readonly messages: readonly IncomingMessage[];
  /** Why it stopped early, and where the next call would go on from. */
  readonly failed?: ErrorCode;
  readonly cursor: SyncCursor | null;
}

/** Reads page after page, as a first read does, until the end or a failure. */
export async function walk(
  provider: ProviderBox["provider"],
  from: SyncCursor | null = null,
  pages = Number.POSITIVE_INFINITY,
): Promise<Walk> {
  const messages: IncomingMessage[] = [];
  let cursor = from;
  for (let page = 0; page < pages; page += 1) {
    const batch = await provider.sync(cursor, live());
    if (!batch.ok) return { messages, cursor, failed: batch.error.code };
    messages.push(...batch.value.messages);
    cursor = batch.value.nextCursor;
    if (!batch.value.hasMore) break;
  }
  return { messages, cursor };
}
