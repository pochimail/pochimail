import { Button } from "@pochimail/ui/components/button";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { SETTINGS_ROW } from "#renderer/lib/settings-row.ts";
import { sizeLabel } from "#renderer/lib/size-label.ts";
import { useDeviceLabel } from "#renderer/lib/use-device-label.ts";
import type { ModelInfo, ModelsStatus } from "#shared/models-status.ts";
import { primaryAction } from "./model-action.ts";
import { modelStateText } from "./model-state-text.ts";
import { useModelActions } from "./use-model-actions.ts";

const modelInUse = (status: ModelsStatus): ModelInfo | undefined => {
  const inUse = status.models.filter((model) => model.inUse);
  return inUse.find((model) => model.role === "generative") ?? inUse[0];
};

export function AiModelSummary({ status }: { status: ModelsStatus }) {
  const t = useT();
  const actions = useModelActions();
  const device = useDeviceLabel();
  const model = modelInUse(status);
  if (model === undefined) return null;
  const action = primaryAction(model, status, t, actions);
  return (
    <li className={SETTINGS_ROW}>
      <span className="flex min-w-48 flex-1 flex-col gap-0.5">
        <span className="text-body font-medium">{t("ai.summary", { device })}</span>
        <span
          className={
            model.state === "failed" ? "text-ui text-destructive" : "text-ui text-muted-foreground"
          }
        >
          {t("ai.summary.model", {
            name: model.name,
            state: modelStateText(t, model, status),
            size: sizeLabel(model.diskBytes, t),
          })}
        </span>
      </span>
      {action === null ? null : (
        <Button variant="secondary" size="sm" onClick={() => void action.run()}>
          {action.label}
        </Button>
      )}
    </li>
  );
}
