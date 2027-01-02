import { useLocale, useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { ReadDepthDialog } from "./read-depth-dialog.tsx";

export function FurtherBackDialog({
  accountId,
  onClose,
}: {
  readonly accountId: string;
  readonly onClose: () => void;
}) {
  const t = useT();
  const locale = useLocale();
  const date = new Intl.DateTimeFormat(locale, {
    dateStyle: "long",
    timeZone: "UTC",
  });
  return (
    <ReadDepthDialog
      accountId={accountId}
      title={t("readDepth.further")}
      description={(since) => t("readDepth.have", { date: date.format(new Date(since)) })}
      action={t("readDepth.further")}
      onClose={onClose}
      onStarted={onClose}
    />
  );
}
