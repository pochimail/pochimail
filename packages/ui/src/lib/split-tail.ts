/** Senders below this share of all emails, or past this many boxes, are grouped to begin with: a box must stay readable at 15 emails and at 100,000. */
const MIN_SHARE = 0.025;
const MAX_BOXES = 20;
/** The grouped box never takes more than this share of the map: more senders get their own box until it fits. */
const MAX_TAIL_SHARE = 0.2;

type Split<T> = { shown: T[]; tail: T[] };

/** The items that get their own box, biggest first, and the long tail that shares one. A tail of one keeps its own box. Items with no value are dropped. */
export function splitTail<T extends { value: number }>(items: T[]): Split<T> {
  const sorted = items
    .filter((item) => Number.isFinite(item.value) && item.value > 0)
    .sort((a, b) => b.value - a.value);
  const total = sorted.reduce((sum, item) => sum + item.value, 0);
  let keep = sorted.filter(
    (item, index) => index < MAX_BOXES && item.value / total >= MIN_SHARE,
  ).length;
  let tailValue = sorted.slice(keep).reduce((sum, item) => sum + item.value, 0);
  while (keep < sorted.length && tailValue > MAX_TAIL_SHARE * total) {
    tailValue -= sorted[keep]?.value ?? 0;
    keep += 1;
  }
  if (sorted.length - keep === 1) keep = sorted.length;
  return { shown: sorted.slice(0, keep), tail: sorted.slice(keep) };
}
