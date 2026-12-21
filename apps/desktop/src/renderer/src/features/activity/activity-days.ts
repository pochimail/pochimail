import type { T } from "@pochimail/ui/i18n/i18n-provider.tsx";

export type DayGroup =
  | "today"
  | "yesterday"
  | "month"
  | { readonly year: number; readonly month: number };

const sameDay = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() &&
  a.getMonth() === b.getMonth() &&
  a.getDate() === b.getDate();

export function dayGroupOf(at: Date, now: Date): DayGroup {
  if (sameDay(at, now)) return "today";
  if (sameDay(at, new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1)))
    return "yesterday";
  if (at.getFullYear() === now.getFullYear() && at.getMonth() === now.getMonth()) return "month";
  return { year: at.getFullYear(), month: at.getMonth() };
}

const keyOf = (group: DayGroup): string =>
  typeof group === "string" ? group : `${group.year}-${group.month}`;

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

export function dayGroupHeading(group: DayGroup, locale: string, t: T): string {
  if (group === "today") return t("activity.today");
  if (group === "yesterday") return t("activity.yesterday");
  if (group === "month") return t("activity.earlierThisMonth");
  return new Intl.DateTimeFormat(locale, { month: "long", year: "numeric" }).format(
    new Date(group.year, group.month, 1),
  );
}

export const rowWhen = (at: Date, group: DayGroup, locale: string): string =>
  new Intl.DateTimeFormat(
    locale,
    group === "today" || group === "yesterday"
      ? { timeStyle: "short" }
      : { month: "short", day: "numeric" },
  ).format(at);
