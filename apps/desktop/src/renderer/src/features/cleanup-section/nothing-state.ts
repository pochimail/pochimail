/** Why a move has no list, or undefined when it has one to show. */
export const nothingState = ({
  waiting,
  failed,
  counted,
  empty,
}: {
  readonly waiting: boolean;
  readonly failed: boolean;
  readonly counted: boolean;
  readonly empty: boolean;
}): "loading" | "failed" | "empty" | undefined => {
  if (waiting) return "loading";
  if (failed) return "failed";
  if (!counted) return "loading";
  return empty ? "empty" : undefined;
};
