import type { CancelSignal } from "@pochimail/kernel/common";
import type { AccountId, MessageId, ThreadId, WorkspaceId } from "@pochimail/kernel/ids";
import type { DerivedMessage } from "../model/derived.ts";
import type { EmailType } from "../model/email-type.ts";
import type { ClassifiableMessage } from "../model/message-facts.ts";
import type { SuspiciousFlag } from "../model/suspicious-flag.ts";

export const WS_A = "ws-a" as WorkspaceId;
export const WS_B = "ws-b" as WorkspaceId;
export const ACCOUNT_1 = "acc-1" as AccountId;
export const OWNER_ADDRESS = "owner@example.com";

export const makeMessage = (
  n: number,
  over: Partial<ClassifiableMessage> = {},
): ClassifiableMessage => ({
  id: `msg-${n}` as MessageId,
  accountId: ACCOUNT_1,
  threadId: `thr-${n}` as ThreadId,
  from: "sender@example.com",
  to: [OWNER_ADDRESS],
  subject: `Subject ${n}`,
  snippet: `Snippet ${n}`,
  receivedAt: new Date(Date.UTC(2026, 0, 1) + n * 60_000).toISOString(),
  hasListUnsubscribe: false,
  opened: false,
  ...over,
});

export const makeDerived = (n: number, over: Partial<DerivedMessage> = {}): DerivedMessage => ({
  schemaVersion: 1,
  workspaceId: WS_A,
  accountId: ACCOUNT_1,
  messageId: `msg-${n}` as MessageId,
  category: "newsletter",
  reason: "Weekly newsletter, never opened",
  confidence: 0.9,
  modelVersion: "rules-1",
  snippet: `Snippet ${n}`,
  derivedAt: "2026-01-01T00:00:00.000Z",
  ...over,
});

export interface SeedRow {
  readonly message?: Partial<ClassifiableMessage>;
  readonly category?: EmailType;
  readonly derived?: Partial<DerivedMessage> | null;
  readonly attachmentCount?: number;
  readonly suspicious?: SuspiciousFlag;
}

export interface SenderSeed {
  readonly vip?: boolean;
  readonly repliedCount?: number;
}

export interface Seeder {
  seed(rows: Record<number, SeedRow>): Promise<void>;
  setSender(address: string, stats: SenderSeed): Promise<void>;
}

export const live = (): CancelSignal => ({
  aborted: false,
  addEventListener() {},
  removeEventListener() {},
});
export const aborted = (): CancelSignal => ({ ...live(), aborted: true });
