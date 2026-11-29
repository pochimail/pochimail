/**
 * Runs `work` over `items`, `size` at a time, and answers in the order of `items`. Live screens read one message per
 * request; asking for them one after another is what made a page of them slower than the screen's patience.
 */
export async function inChunks<A, B>(
  items: readonly A[],
  size: number,
  work: (item: A) => Promise<B>,
): Promise<B[]> {
  const out: B[] = [];
  for (let i = 0; i < items.length; i += size)
    out.push(...(await Promise.all(items.slice(i, i + size).map(work))));
  return out;
}

/** Messages read at once for a screen: enough to be quick, few enough to stay inside Gmail's per-user limits. */
export const LIVE_READS_AT_ONCE = 10;
