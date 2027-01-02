import { useLocale, useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import type { ReactNode } from "react";
import type { OutputOf } from "#shared/ipc/contract.ts";
import type { DepthOption } from "./depth-choice.ts";

function Figure({ name, children }: { readonly name: string; readonly children: ReactNode }) {
  return (
    <div className="min-w-0 flex-1 rounded-xl bg-muted px-3.5 py-2.5">
      <dt className="text-caption text-muted-foreground">{name}</dt>
      <dd className="m-0 text-body font-semibold tabular-nums">{children}</dd>
    </div>
  );
}

/** Only what is certain: a number is the real one, and a time was measured, or it is left out. */
export function DepthFigures({
  status,
  selected,
}: {
  readonly status: OutputOf<"reading.count">["status"];
  readonly selected: DepthOption | undefined;
}) {
  const t = useT();
  const locale = useLocale();
  const { count = null, minutes = null } = selected?.figures ?? {};
  const duration = (total: number) =>
    total < 60
      ? t("readDepth.minutes", { minutes: total })
      : t("readDepth.hours", { hours: Math.floor(total / 60), minutes: total % 60 });
  if (count === null && status !== "counting")
    return <p className="m-0 text-ui text-muted-foreground">{t("readDepth.unknown")}</p>;
  return (
    <dl aria-live="polite" className="m-0 flex min-h-15 gap-4">
      <Figure name={t("readDepth.emails")}>
        {count === null ? t("readDepth.counting") : new Intl.NumberFormat(locale).format(count)}
      </Figure>
      {minutes === null ? (
        <div className="flex-1" />
      ) : (
        <Figure name={t("readDepth.about")}>{duration(minutes)}</Figure>
      )}
    </dl>
  );
}
