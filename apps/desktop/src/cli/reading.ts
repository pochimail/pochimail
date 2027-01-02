import type { RpcClient } from "#shared/ipc/client.ts";
import type { OutputOf } from "#shared/ipc/contract.ts";
import { SENDER_NAMES_MAX } from "#shared/ipc/review-contract.ts";
import { accountNamed } from "./accounts.ts";
import type { Flags } from "./command.ts";

type Account = OutputOf<"accounts.list">[number];

/** The accounts a command reads: the one named with `--account`, or all. */
export const readAccounts = async (client: RpcClient, { account }: Flags) =>
  account === undefined ? client.call("accounts.list") : [await accountNamed(client, account)];

/** The named account, for the requests that take one or none. */
export const scopeOf = async (client: RpcClient, { account }: Flags) =>
  account === undefined ? {} : { accountId: (await accountNamed(client, account)).id };

export const idsOf = (accounts: readonly Account[]): string[] => accounts.map(({ id }) => id);

/** ` · address`, only when several accounts are read. */
export const accountLabel = (accounts: readonly Account[], accountId: string): string => {
  const account = accounts.length > 1 && accounts.find(({ id }) => id === accountId);
  return account ? ` · ${account.displayName}` : "";
};

/** Mail is hostile: a subject or a name must not break or forge a line. */
export const oneLine = (value: string): string => value.replace(/[\p{Cc}\u2028\u2029]+/gu, " ");

/** Every page of a list that gives a cursor. */
export const everyPage = async <T extends { readonly nextCursor: string | null }>(
  read: (cursor: string | undefined) => Promise<T>,
  all = true,
): Promise<T[]> => {
  const pages = [await read(undefined)];
  for (let next = pages[0]?.nextCursor; all && next; next = pages.at(-1)?.nextCursor)
    pages.push(await read(next));
  return pages;
};

type Ref = { readonly accountId: string; readonly messageId: string };

/** Senders' names, read from the provider when asked; the domain where there is none. */
export const senderNames = async (client: RpcClient, refs: readonly Ref[]) => {
  const names = new Map<string, string>();
  for (const accountId of new Set(refs.map((ref) => ref.accountId))) {
    const ids = refs.filter((ref) => ref.accountId === accountId).map((ref) => ref.messageId);
    for (let at = 0; at < ids.length; at += SENDER_NAMES_MAX) {
      const answer = await client.call("review.senderNames", {
        accountId,
        messageIds: ids.slice(at, at + SENDER_NAMES_MAX),
      });
      if (answer.status !== "ok") continue;
      for (const { messageId, name } of answer.names)
        names.set(`${accountId}|${messageId}`, oneLine(name));
    }
  }
  return (ref: Ref & { readonly domain: string | null }): string => {
    const name = names.get(`${ref.accountId}|${ref.messageId}`);
    const domain = ref.domain === null ? undefined : oneLine(ref.domain);
    if (name === undefined) return domain ?? "Unknown sender";
    return domain === undefined || domain === name ? name : `${name} <${domain}>`;
  };
};

export const emails = (count: number): string =>
  `${count.toLocaleString("en-US")} ${count === 1 ? "email" : "emails"}`;

export const size = (bytes: number): string => {
  if (bytes < 1e6) return `${Math.ceil(bytes / 1e3)} KB`;
  const [unit, scale] = bytes >= 1e9 ? ["GB", 1e9] : ["MB", 1e6];
  return `${(bytes / scale).toFixed(1)} ${unit}`;
};

export const day = (at: string): string => at.slice(0, 10);

export const lines = (rows: readonly string[], none: string): string =>
  rows.length === 0 ? none : rows.join("\n");
