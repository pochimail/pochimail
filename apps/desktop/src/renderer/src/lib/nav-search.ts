export const carryAccount = (prev: {
  readonly account?: string | undefined;
}): { account?: string } => (prev.account === undefined ? {} : { account: prev.account });
