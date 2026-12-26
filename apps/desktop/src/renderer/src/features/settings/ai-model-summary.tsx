import { Button } from "@pochimail/ui/components/button";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { primaryAction } from "#renderer/lib/model-action.ts";
import { SETTINGS_ROW } from "#renderer/lib/settings-row.ts";
import { sizeLabel } from "#renderer/lib/size-label.ts";
import { useModelActions } from "#renderer/lib/use-model-actions.ts";
import type { ModelInfo, ModelsStatus } from "#shared/models-status.ts";
import { modelStateText } from "./model-state-text.ts";

const modelInUse = (status: ModelsStatus): ModelInfo | undefined => {
  const inUse = status.models.filter((model) => model.inUse);
  return inUse.find((model) => model.role === "generative") ?? inUse[0];
};

export function AiModelSummary({ status }: { status: ModelsStatus }) {
  const t = useT();
  const actions = useModelActions();
  const model = modelInUse(status);
  if (model === undefined) return null;
  const action = primaryAction(model, status, t, actions);
  return (
    <li className={SETTINGS_ROW}>
      <span className="flex min-w-48 flex-1 flex-col gap-0.5">
        <span className="text-body font-medium">
          {t("ai.summary.model", { name: model.name, size: sizeLabel(model.diskBytes, t) })}
        </span>
        {model.state === "ready" ? null : (
          <span
            className={
              model.state === "failed"
                ? "text-ui text-destructive"
                : "text-ui text-muted-foreground"
            }
          >
            {modelStateText(t, model, status)}
          </span>
        )}
      </span>
      {action === null ? null : (
        <Button variant="secondary" size="sm" onClick={() => void action.run()}>
          {action.label}
        </Button>
      )}
    </li>
  );
}
