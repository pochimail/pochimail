import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { ReadDepthDialog } from "./read-depth-dialog.tsx";

export function FirstReadDialog(props: {
  readonly accountId: string;
  readonly onClose: () => void;
  readonly onStarted: () => void;
}) {
  const t = useT();
  return (
    <ReadDepthDialog
      key={props.accountId}
      title={t("readDepth.title")}
      action={t("setup.start")}
      {...props}
    />
  );
}
