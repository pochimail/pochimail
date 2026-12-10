import { AccountId } from "@pochimail/kernel/ids";

export const accountIdsOf = (raw: readonly string[]): AccountId[] =>
  raw.flatMap((id) => {
    const parsed = AccountId(id);
    return parsed.ok ? [parsed.value] : [];
  });
