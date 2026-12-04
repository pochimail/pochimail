/** "Dec 2024" for `2024-12`, in the person's language. Months are UTC like the stored dates. */
export const monthLabel = (month: string, locale: string): string =>
  new Intl.DateTimeFormat(locale, { month: "short", year: "numeric", timeZone: "UTC" }).format(
    new Date(`${month}-01T00:00:00Z`),
  );
