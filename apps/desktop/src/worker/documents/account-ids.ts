import { AccountId } from "@pochimail/kernel/ids";

/** The ids of an input that are valid account ids; the rest are left out. */
export const accountIdsOf = (raw: readonly string[]): AccountId[] =>
  raw.flatMap((id) => {
    const parsed = AccountId(id);
    return parsed.ok ? [parsed.value] : [];
  });
