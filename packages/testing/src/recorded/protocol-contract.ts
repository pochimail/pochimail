import { type Check, check, registerContract } from "@pochimail/kernel/testing/contract";
import type { IncomingMessage } from "@pochimail/mailbox/model/message";
import { expect } from "vitest";

export interface ProtocolHarness {
  readonly expected: readonly IncomingMessage[];
  read(): Promise<readonly IncomingMessage[]>;
}

const byId = (a: IncomingMessage, b: IncomingMessage) => a.id.localeCompare(b.id);

export const protocolChecks: readonly Check<ProtocolHarness>[] = [
  check(
    "the same fixture mailbox yields the same IncomingMessage set through this protocol (guards a reader that drops, duplicates or rewrites messages across pages)",
    async ({ expected, read }) => {
      const actual = await read();
      expect([...actual].sort(byId)).toEqual([...expected].sort(byId));
    },
  ),
  check(
    "no message id appears twice (guards a paging loop that re-reads the last page)",
    async ({ read }) => {
      const ids = (await read()).map((m) => m.id);
      expect(new Set(ids).size).toBe(ids.length);
    },
  ),
];

export function protocolContract(
  title: string,
  make: () => ProtocolHarness | Promise<ProtocolHarness>,
): void {
  registerContract(title, protocolChecks, make);
}
