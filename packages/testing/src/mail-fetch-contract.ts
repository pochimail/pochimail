import type { MessageId } from "@pochimail/kernel/ids";
import { unwrap } from "@pochimail/kernel/result";
import { type Check, check } from "@pochimail/kernel/testing/contract";
import type { IncomingMessage } from "@pochimail/mailbox/model/message";
import type { MailProvider } from "@pochimail/workflows/ports/mail-provider";
import { expect } from "vitest";
import { makeIncomingMessage } from "./fixtures.ts";

export interface MailProviderHarness {
  readonly provider: MailProvider;
  deliver(...messages: IncomingMessage[]): void | Promise<void>;
}

export const live = () => new AbortController().signal;
export const id = (n: number) => `msg-${n}` as MessageId;

export const mailFetchChecks: readonly Check<MailProviderHarness>[] = [
  check(
    "fetchMessages reads the named mail again and leaves out what is not there (guards mail sorted again without its sender and subject)",
    async ({ provider, deliver }) => {
      const sent = [1, 2, 3].map((n) =>
        makeIncomingMessage(n, { from: `jane${n}@shop.example`, subject: `Subject ${n}` }),
      );
      await deliver(...sent);
      const found = unwrap(await provider.fetchMessages([id(1), id(3), id(9)], live()));
      expect(found.map((m) => [m.id, m.from, m.subject]).sort()).toEqual([
        [id(1), "jane1@shop.example", "Subject 1"],
        [id(3), "jane3@shop.example", "Subject 3"],
      ]);
    },
  ),
  check(
    "fetchMessages is Cancelled when the signal is already aborted (guards provider calls after cancel)",
    async ({ provider }) => {
      const c = new AbortController();
      c.abort();
      const result = await provider.fetchMessages([id(1)], c.signal);
      expect(result.ok ? "ok" : result.error.code).toBe("operation.cancelled");
    },
  ),
];
