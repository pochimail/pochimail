import type { AccountId, MessageId } from "@pochimail/kernel/ids";
import type { AccountEventKind } from "./account-event.ts";

export const CONNECTION_KINDS = ["accounts", "subscriptions", "orders"] as const;
export type ConnectionKind = (typeof CONNECTION_KINDS)[number];

export const CONNECTION_MARKS = ["keep", "change", "close"] as const;
export type ConnectionMark = (typeof CONNECTION_MARKS)[number];

/** The one mark a company shows when its accounts hold different ones. */
export const shownMark = (held: readonly (ConnectionMark | null)[]): ConnectionMark | null =>
  CONNECTION_MARKS.findLast((mark) => held.includes(mark)) ?? null;

const QUIET_YEARS = 2;

export interface Proof {
  readonly kind: AccountEventKind;
  readonly accountId: AccountId;
  readonly messageId: MessageId;
  readonly receivedAt: string;
}

export interface Connection {
  readonly domain: string;
  readonly kind: ConnectionKind;
  readonly closed: boolean;
  readonly proof: Proof;
}

const ACCOUNT_KINDS: readonly AccountEventKind[] = [
  "account-created",
  "password-reset",
  "new-sign-in",
];

export function connectionOf(domain: string, proofs: readonly Proof[]): Connection | undefined {
  const closedAt = proofs.findIndex(({ kind }) => kind === "account-closed");
  const since = closedAt === -1 ? proofs : proofs.slice(0, closedAt);
  const plan = since.find(({ kind }) => kind === "plan-started");
  if (plan !== undefined) return { domain, kind: "subscriptions", closed: false, proof: plan };
  const account = since.find(({ kind }) => ACCOUNT_KINDS.includes(kind));
  if (account !== undefined) return { domain, kind: "accounts", closed: false, proof: account };
  const closing = proofs[closedAt];
  if (closing !== undefined) return { domain, kind: "accounts", closed: true, proof: closing };
  const order = proofs.find(({ kind }) => kind === "order");
  return order && { domain, kind: "orders", closed: false, proof: order };
}

export function shelfOf(connection: Connection, lastEmailAt: string, now: Date): string {
  const { kind, closed, proof } = connection;
  if (closed) return "closed";
  if (kind === "orders") return proof.receivedAt.slice(0, 4);
  if (kind === "subscriptions")
    return lastEmailAt < String(now.getUTCFullYear()) ? "quiet" : "recent";
  const cutoff = new Date(now);
  cutoff.setUTCFullYear(cutoff.getUTCFullYear() - QUIET_YEARS);
  return proof.receivedAt < cutoff.toISOString() ? "quiet" : "recent";
}

const rankOf = (shelf: string) => {
  if (shelf === "closed") return 2;
  if (shelf === "unread") return -1;
  return shelf === "quiet" ? 0 : 1;
};

export const byShelfThenNewest = (
  a: Connection & { readonly shelf: string },
  b: Connection & { readonly shelf: string },
): number =>
  rankOf(a.shelf) - rankOf(b.shelf) ||
  b.proof.receivedAt.localeCompare(a.proof.receivedAt) ||
  a.domain.localeCompare(b.domain);
