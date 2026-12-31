import type { Account } from "@pochimail/accounts/model/account";

/** One `T` per account, built on first use and kept until the account is forgotten. */
export function perAccount<T>(build: (account: Account) => T) {
  const built = new Map<string, T>();
  return {
    of: (account: Account): T => {
      const known = built.get(account.id);
      if (known !== undefined) return known;
      const made = build(account);
      built.set(account.id, made);
      return made;
    },
    forget: (accountId: string): void => {
      built.delete(accountId);
    },
  };
}
