import type { AccountId } from "@pochimail/kernel/ids";
import type { DigestFigures } from "../model/digest.ts";

export interface DigestStatus extends DigestFigures {
  readonly ready: boolean;
  readonly itemCount: number;
}

export type DigestTallyInput = {
  readonly [K in keyof DigestFigures]?: DigestFigures[K] | undefined;
} & {
  readonly accountId: AccountId;
  readonly itemCount: number;
};

export interface DigestTally {
  record(eventId: string, digest: DigestTallyInput): void;
  status(accountId: AccountId): DigestStatus;
  statuses(): readonly DigestStatus[];
}
