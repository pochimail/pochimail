/** Senders below this share of all emails, or past this many boxes, are grouped to begin with: a box must stay readable at 15 emails and at 100,000. */
const MIN_SHARE = 0.025;
const MAX_BOXES = 20;
/** The grouped box takes at most this share of the map: more senders get their own box until it fits. */
const MAX_TAIL_SHARE = 0.2;
/** Never more boxes than this, however big the tail stays. */
const MAX_VISIBLE = 40;
/** A box below this share of the map is too small to read or to click, so it never gets its own. A flat mailbox keeps a bigger tail. */
const MIN_BOX_SHARE = 0.005;

type Split<T> = { shown: T[]; tail: T[] };

/** The items that get their own box, biggest first (at most 40), and the long tail that shares one. A tail of one keeps its own box. Items with no value are dropped. */
export function splitTail<T extends { value: number }>(items: T[]): Split<T> {
  const sorted = items
    .filter((item) => Number.isFinite(item.value) && item.value > 0)
    .sort((a, b) => b.value - a.value);
  const total = sorted.reduce((sum, item) => sum + item.value, 0);
  let keep = sorted.filter(
    (item, index) => index < MAX_BOXES && item.value / total >= MIN_SHARE,
  ).length;
  let tailValue = sorted.slice(keep).reduce((sum, item) => sum + item.value, 0);
  const fitsNext = () => keep < MAX_VISIBLE && (sorted[keep]?.value ?? 0) / total >= MIN_BOX_SHARE;
  while (tailValue > MAX_TAIL_SHARE * total && fitsNext()) {
    tailValue -= sorted[keep]?.value ?? 0;
    keep += 1;
  }
  if (sorted.length - keep === 1 && keep < MAX_VISIBLE) keep = sorted.length;
  return { shown: sorted.slice(0, keep), tail: sorted.slice(keep) };
}
