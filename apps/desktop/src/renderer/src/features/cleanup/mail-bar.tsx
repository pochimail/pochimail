import { SpaceBar, type SpaceSegment } from "@pochimail/ui/components/space-bar";
import { type T, useLocale } from "@pochimail/ui/i18n/i18n-provider.tsx";
import type { Cleanup } from "#renderer/lib/moves.ts";

export function MailBar({
  cleanup,
  toGo,
  t,
}: {
  readonly cleanup: Cleanup;
  readonly toGo: number | null;
  readonly t: T;
}) {
  const locale = useLocale();
  const rest = toGo ?? Math.max(cleanup.emails, 1);
  const unread: SpaceSegment[] =
    toGo !== 0
      ? [
          {
            id: "unread",
            pattern: "unread",
            value: rest,
            valueLabel:
              toGo === null ? t("cleanup.bar.unread.unknown") : toGo.toLocaleString(locale),
            label: t("cleanup.bar.unread"),
          },
        ]
      : [];
  return (
    <SpaceBar
      size="lg"
      keys="columns"
      total={cleanup.emails + rest}
      segments={[
        ...cleanup.bar.map((part) => ({
          id: part.pattern,
          pattern: part.pattern,
          value: part.emails,
          valueLabel: part.emails.toLocaleString(locale),
          label: t(`cleanup.bar.${part.pattern}`),
          note: t(`cleanup.bar.${part.pattern}.note`),
        })),
        ...unread,
      ]}
    >
      {t("cleanup.bar.summary")}
    </SpaceBar>
  );
}
