import { Button } from "@pochimail/ui/components/button";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { useState } from "react";
import { SETTINGS_ROW } from "#renderer/lib/settings-row.ts";
import { sizeLabel } from "#renderer/lib/size-label.ts";
import { useModelsStatus } from "#renderer/lib/use-models-status.ts";
import type { ModelInfo, ModelsStatus } from "#shared/models-status.ts";
import { AdvancedModels } from "./advanced-models.tsx";
import { AiModelSummary } from "./ai-model-summary.tsx";
import { DeleteModelDialog } from "./delete-model-dialog.tsx";
import { modelStateText } from "./model-state-text.ts";
import { SettingsSection } from "./settings-section.tsx";
import { useModelActions } from "./use-model-actions.ts";

/** One model in use: what it is, how big it is on disk, its state, and what can be done to it. */
function ModelRow({ model, status }: { model: ModelInfo; status: ModelsStatus }) {
  const t = useT();
  const actions = useModelActions();
  const [confirming, setConfirming] = useState(false);
  const mismatch = model.state === "failed" && status.failure === "hash-mismatch";
  return (
    <li className={SETTINGS_ROW}>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-body font-medium">{model.name}</span>
        <span className="text-ui text-muted-foreground">{t(`ai.role.${model.role}`)}</span>
        <span className="text-ui text-muted-foreground">
          {t("ai.detail", {
            publisher: model.publisher,
            license: model.license,
            size: sizeLabel(model.diskBytes, t),
          })}
        </span>
        <span
          role="status"
          className={
            model.state === "failed" ? "text-ui text-destructive" : "text-ui text-muted-foreground"
          }
        >
          {modelStateText(t, model, status)}
        </span>
      </span>
      {model.state === "not-downloaded" ? (
        <Button variant="secondary" size="sm" onClick={() => void actions.retry()}>
          {t("ai.download")}
        </Button>
      ) : null}
      {model.state === "failed" ? (
        <Button
          variant="secondary"
          size="sm"
          onClick={() => void (mismatch ? actions.redownload(model.id) : actions.retry())}
        >
          {mismatch ? t("ai.downloadAgain") : t("models.retry")}
        </Button>
      ) : null}
      {model.state === "not-downloaded" ? null : (
        <Button
          variant="secondary"
          size="sm"
          aria-label={`${t("ai.delete")}: ${model.name}`}
          onClick={() => setConfirming(true)}
        >
          {t("ai.delete")}
        </Button>
      )}
      {confirming ? (
        <DeleteModelDialog
          model={model}
          onConfirm={() => void actions.remove(model.id)}
          onClose={() => setConfirming(false)}
        />
      ) : null}
    </li>
  );
}

/**
 * Settings › AI model (#314): one plain row (the model in use, its state and size, the one action for its state);
 * everything technical (each model, the tier, delete, the choice of a smaller model) sits under Details. Hidden when
 * there is no model host (demo) or the tier is not known yet.
 */
export function AiModelSection() {
  const t = useT();
  const status = useModelsStatus();
  if (!status || status.tier === null || status.models.length === 0) return null;
  const inUse = status.models.filter((model) => model.inUse);
  return (
    <SettingsSection id="settings-ai" title={t("settings.ai")}>
      <AiModelSummary status={status} />
      <li className="border-b border-border px-4.5 py-2.5 last:border-b-0">
        <details>
          <summary className="cursor-pointer text-body font-medium">{t("ai.details")}</summary>
          <ul className="m-0 mt-1 list-none p-0">
            {inUse.map((model) => (
              <ModelRow key={model.id} model={model} status={status} />
            ))}
            <li className={SETTINGS_ROW}>
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="text-body font-medium">{t("ai.runsLocal")}</span>
                <span className="text-ui text-muted-foreground">
                  {t(`explain.tier.${status.tier}`)}
                </span>
                <span className="text-ui text-muted-foreground">
                  {t("ai.tier", { tier: status.tier })}
                </span>
              </span>
            </li>
            <AdvancedModels models={status.models} />
          </ul>
        </details>
      </li>
    </SettingsSection>
  );
}
