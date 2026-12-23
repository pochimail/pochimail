import { useSenderNames } from "#renderer/lib/use-sender-names.ts";
import type { SectionRow } from "./section-plan.ts";

export function useRowNames(rows: readonly SectionRow[]) {
  const { nameOf, settled } = useSenderNames(rows);
  return {
    nameOf: (row: SectionRow): string | undefined =>
      nameOf(row.accountId, row.messageId) ?? row.domain ?? undefined,
    settled,
  };
}
