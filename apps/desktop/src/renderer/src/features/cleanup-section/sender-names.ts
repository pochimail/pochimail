import { useSenderNames } from "#renderer/lib/use-sender-names.ts";
import type { SectionRow } from "./section-plan.ts";

/** What a row is called: the sender's name once read, else its company, else undefined while the name is on its way (ADR 0014). */
export function useRowNames(rows: readonly SectionRow[]) {
  const { nameOf, settled } = useSenderNames(rows);
  return {
    nameOf: (row: SectionRow): string | undefined =>
      nameOf(row.accountId, row.messageId) ?? row.domain ?? undefined,
    settled,
  };
}
