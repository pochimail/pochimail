import { Button } from "@pochimail/ui/components/button";
import { StatusLine } from "@pochimail/ui/components/status-strip";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { primaryAction } from "#renderer/lib/model-action.ts";
import { useModelActions } from "#renderer/lib/use-model-actions.ts";
import { useModelsStatus } from "#renderer/lib/use-models-status.ts";

export function ModelNotice() {
  const t = useT();
  const status = useModelsStatus();
  const actions = useModelActions();
  if (status?.state !== "failed") return null;
  const failed = status.models.find((model) => model.inUse && model.state === "failed");
  const action = (failed && primaryAction(failed, status, t, actions)) ?? {
    label: t("models.retry"),
    run: actions.retry,
  };
  return (
    <StatusLine className="mx-5 my-3">
      <span className="min-w-0 flex-1 break-words">{t("models.notice")}</span>
      <Button variant="ghost" onClick={() => void action.run()}>
        {action.label}
      </Button>
    </StatusLine>
  );
}
