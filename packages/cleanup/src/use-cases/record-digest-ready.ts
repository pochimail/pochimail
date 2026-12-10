import { AccountId } from "@pochimail/kernel/ids";
import type { DigestReady } from "../events.ts";
import type { DigestTally } from "../ports/digest-tally.ts";

const legacyAccount = (id: string): AccountId | undefined => {
  const prefix = "digest:";
  if (!id.startsWith(prefix)) return undefined;
  const rest = id.slice(prefix.length);
  const end = rest.indexOf(":");
  const account = AccountId(end === -1 ? rest : rest.slice(0, end));
  return account.ok ? account.value : undefined;
};

export class RecordDigestReady {
  constructor(private readonly deps: { readonly tally: DigestTally }) {}

  execute(event: DigestReady): void {
    const accountId = event.payload.accountId ?? legacyAccount(event.id);
    if (accountId === undefined) return;
    this.deps.tally.record(event.id, {
      ...event.payload,
      accountId,
      generatedAt: event.payload.generatedAt ?? event.occurredAt,
    });
  }
}
