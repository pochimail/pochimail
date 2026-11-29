import { Button } from "@pochimail/ui/components/button";
import { useLocale, useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { deviceLabel } from "@pochimail/ui/i18n/locale.ts";
import { useQuery } from "@tanstack/react-query";
import type { ModelInfo, ModelsStatus } from "#shared/models-status.ts";
import { queryKeys } from "../../lib/query/keys.ts";
import { SETTINGS_ROW } from "../../lib/settings-row.ts";
import { sizeLabel } from "../../lib/size-label.ts";
import { useWorkerClient } from "../../lib/worker-context.tsx";
import { primaryAction } from "./model-action.ts";
import { modelStateText } from "./model-state-text.ts";
import { useModelActions } from "./use-model-actions.ts";

/** The model Pochi answers with: the generative one when the tier has it, else whatever is in use. */
const modelInUse = (status: ModelsStatus): ModelInfo | undefined => {
  const inUse = status.models.filter((model) => model.inUse);
  return inUse.find((model) => model.role === "generative") ?? inUse[0];
};

/** Settings › AI model, first row: one plain sentence, the model in use with its state and size, and the one action that fits its state. */
export function AiModelSummary({ status }: { status: ModelsStatus }) {
  const t = useT();
  const locale = useLocale();
  const client = useWorkerClient();
  const actions = useModelActions();
  const deviceName = useQuery({
    queryKey: queryKeys.deviceName(),
    queryFn: () => client.call("device.name"),
  });
  const model = modelInUse(status);
  if (model === undefined) return null;
  const action = primaryAction(model, status, t, actions);
  return (
    <li className={SETTINGS_ROW}>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-body font-medium">
          {t("ai.summary", { device: deviceLabel(deviceName.data ?? "device", locale) })}
        </span>
        <span
          role="status"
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
