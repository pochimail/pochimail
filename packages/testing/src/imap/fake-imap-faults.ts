import { inSet } from "./fake-imap-mailbox.ts";
import type { FakeImapMessage } from "./fake-imap-replies.ts";

export type Fault =
  | "drop"
  | "hang"
  | "throttle"
  | "unavailable"
  | "refuse"
  | "server-bug"
  | "lose-reply";

/** What the server answers instead of doing as asked. */
export function createFakeImapFaults(user: string, initial: string, token: string) {
  let password = initial;
  let faults: { readonly command: string; readonly fault: Fault; skip: number }[] = [];
  const refused = new Map<string, string | undefined>();

  return {
    next(command: string): Fault | undefined {
      const due = faults.find((f) => f.command === command);
      const fault = due && due.skip-- === 0 ? due.fault : undefined;
      if (fault) faults = faults.filter((f) => f !== due);
      return fault;
    },
    signsIn(mechanism: string, response: string): boolean {
      const decoded = Buffer.from(response, "base64").toString("utf8");
      return mechanism === "PLAIN"
        ? decoded.endsWith(`\0${user}\0${password}`)
        : decoded.includes(`Bearer ${token}\x01`);
    },
    changePassword() {
      password = `${password}-changed`;
    },
    add(command: string, fault: Fault, skip: number) {
      faults.push({ command, fault, skip });
    },
    /** Every later read of this message's structure is refused; `forgive` ends it. */
    refuseMessage(id: string, code?: string) {
      refused.set(id, code);
    },
    forgive: () => refused.clear(),
    /**
     * The `NO` a server answers to a whole FETCH for one message it cannot read. Only a read of the
     * structure trips on it, as on a server whose stored MIME is broken.
     */
    refusal(messages: readonly FakeImapMessage[], set: string, items: string): string | undefined {
      if (!items.includes("BODYSTRUCTURE")) return undefined;
      const asked = inSet(set, Number.POSITIVE_INFINITY);
      const bad = messages.find((m) => refused.has(m.source.id) && asked(m.uid));
      if (!bad) return undefined;
      const code = refused.get(bad.source.id);
      return code === undefined ? "NO Some messages could not be FETCHed" : `NO [${code}] failed`;
    },
  };
}
