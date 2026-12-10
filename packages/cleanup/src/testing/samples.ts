import type { CancelSignal } from "@pochimail/kernel/common";
import type { AccountId, MessageId, WorkspaceId } from "@pochimail/kernel/ids";
import { unwrap } from "@pochimail/kernel/result";
import { type Suggestion, SuggestionId } from "../model/suggestion.ts";
import type { MessageFact } from "../ports/mailbox-facts.ts";

export const WS_A = "ws-a" as WorkspaceId;
export const WS_B = "ws-b" as WorkspaceId;
export const ACCOUNT_1 = "acc-1" as AccountId;
export const idOf = (n: number) => `msg-${n}` as MessageId;

export const makeSuggestion = (over: Partial<Suggestion> = {}): Suggestion => ({
  schemaVersion: 1,
  id: unwrap(SuggestionId("sug-1")),
  workspaceId: WS_A,
  accountId: ACCOUNT_1,
  recommendation: { kind: "archive", messageIds: [idOf(1)] },
  reasons: ["Weekly newsletter, never opened"],
  confidence: 0.9,
  state: "pending",
  createdAt: "2026-01-01T00:00:00.000Z",
  ...over,
});

export interface SeedRow {
  readonly message?: Partial<Omit<MessageFact, "id" | "category" | "senderHash">> & {
    readonly from?: string;
  };
  readonly category?: string;
  readonly reason?: string;
  readonly confidence?: number;
  readonly undecided?: boolean;
  readonly signals?: readonly string[];
  readonly unsureSignals?: readonly string[];
}

export interface Seeder {
  seed(rows: Record<number, SeedRow>): Promise<void>;
  eventTypes(): Promise<readonly string[]>;
}

export const live = (): CancelSignal => ({
  aborted: false,
  addEventListener() {},
  removeEventListener() {},
});
