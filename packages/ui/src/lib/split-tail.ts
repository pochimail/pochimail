import {
  LABEL_HEIGHT,
  LABEL_WIDTH,
  MAP_HEIGHT,
  MAP_WIDTH,
} from "@pochimail/ui/lib/sender-map-layout";

const MIN_SHARE = 0.025;
const MAX_BOXES = 20;
const MAX_TAIL_SHARE = 0.2;
const MAX_VISIBLE = 40;
const MIN_BOX_SHARE = (LABEL_WIDTH * LABEL_HEIGHT) / (MAP_WIDTH * MAP_HEIGHT);

type Split<T> = { shown: T[]; tail: T[] };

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
  const straggler = sorted.length - keep === 1 ? sorted[keep] : undefined;
  if (straggler && keep < MAX_VISIBLE && straggler.value >= MIN_BOX_SHARE * total)
    return { shown: sorted, tail: [] };
  while (
    keep > 0 &&
    tailValue > 0 &&
    tailValue < MIN_BOX_SHARE * total &&
    tailValue + (sorted[keep - 1]?.value ?? 0) <= MAX_TAIL_SHARE * total
  ) {
    keep -= 1;
    tailValue += sorted[keep]?.value ?? 0;
  }
  return { shown: sorted.slice(0, keep), tail: sorted.slice(keep) };
}
