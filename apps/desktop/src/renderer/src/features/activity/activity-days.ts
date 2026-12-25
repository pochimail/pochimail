import type { T } from "@pochimail/ui/i18n/i18n-provider.tsx";

export type DayGroup = "today" | "yesterday" | { readonly date: Date };

const sameDay = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() &&
  a.getMonth() === b.getMonth() &&
  a.getDate() === b.getDate();

export function dayGroupOf(at: Date, now: Date): DayGroup {
  if (sameDay(at, now)) return "today";
  if (sameDay(at, new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1)))
    return "yesterday";
  return { date: new Date(at.getFullYear(), at.getMonth(), at.getDate()) };
}

const keyOf = (group: DayGroup): string =>
  typeof group === "string" ? group : group.date.toDateString();

export function groupByDay<E extends { readonly at: string }>(
  entries: readonly E[],
  now: Date,
): { readonly key: string; readonly group: DayGroup; readonly rows: E[] }[] {
  const groups = new Map<string, { key: string; group: DayGroup; rows: E[] }>();
  for (const entry of entries) {
    const group = dayGroupOf(new Date(entry.at), now);
    const key = keyOf(group);
    const found = groups.get(key);
    if (found === undefined) groups.set(key, { key, group, rows: [entry] });
    else found.rows.push(entry);
  }
  return [...groups.values()];
}

export function dayGroupHeading(group: DayGroup, locale: string, now: Date, t: T): string {
  if (group === "today") return t("activity.today");
  if (group === "yesterday") return t("activity.yesterday");
  return new Intl.DateTimeFormat(locale, {
    month: "short",
    day: "numeric",
    ...(group.date.getFullYear() === now.getFullYear() ? {} : { year: "numeric" }),
  }).format(group.date);
}
