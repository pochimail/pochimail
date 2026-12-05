/** What a link to another screen carries: the account selection, never a list filter or a tab of the screen it leaves. */
export const carryAccount = (prev: {
  readonly account?: string | undefined;
}): { account?: string } => (prev.account === undefined ? {} : { account: prev.account });
