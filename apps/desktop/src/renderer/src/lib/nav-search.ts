export const carryAccount = (prev: {
  readonly account?: string | undefined;
}): { account?: string } => (prev.account === undefined ? {} : { account: prev.account });

export const withMove =
  <Move extends string>(move: Move | undefined) =>
  <Search extends object>(prev: Search) => ({ ...prev, move });

export const YOUR_CALL = "your-call";
