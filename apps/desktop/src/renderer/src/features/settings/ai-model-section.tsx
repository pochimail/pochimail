import { Button } from "@pochimail/ui/components/button";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { useState } from "react";
import type { ModelInfo, ModelsStatus } from "#shared/models-status.ts";
import { SETTINGS_ROW } from "../../lib/settings-row.ts";
import { sizeLabel } from "../../lib/size-label.ts";
import { useModelsStatus } from "../../lib/use-models-status.ts";
import { AdvancedModels } from "./advanced-models.tsx";
import { DeleteModelDialog } from "./delete-model-dialog.tsx";
import { SettingsSection } from "./settings-section.tsx";
import { useModelActions } from "./use-model-actions.ts";

type T = ReturnType<typeof useT>;

const stateText = (t: T, model: ModelInfo, status: ModelsStatus): string => {
  if (model.state !== "failed") return t(`ai.state.${model.state}`);
  if (status.failure === "hash-mismatch") return t("ai.failed.hash-mismatch");
  return t(status.failure === "disk-full" ? "ai.failed.disk-full" : "models.failed");
};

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
          {stateText(t, model, status)}
        </span>
      </span>
      {model.state === "ready" ? (
        <Button variant="secondary" size="sm" onClick={() => void actions.verify()}>
          {t("ai.verify")}
        </Button>
      ) : null}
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
 * Settings › AI model (#314): the models in use with their size and state, where they run, and, under Advanced, the
 * choice of a smaller model. Hidden when there is no model host (demo) or the tier is not known yet.
 */
export function AiModelSection() {
  const t = useT();
  const status = useModelsStatus();
  if (!status || status.tier === null || status.models.length === 0) return null;
  const inUse = status.models.filter((model) => model.inUse);
  return (
    <SettingsSection id="settings-ai" title={t("settings.ai")}>
      {inUse.map((model) => (
        <ModelRow key={model.id} model={model} status={status} />
      ))}
      <li className={SETTINGS_ROW}>
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="text-body font-medium">{t("ai.runsLocal")}</span>
          <span className="text-ui text-muted-foreground">{t(`explain.tier.${status.tier}`)}</span>
          <span className="text-ui text-muted-foreground">
            {t("ai.tier", { tier: status.tier })}
          </span>
        </span>
      </li>
      <AdvancedModels models={status.models} />
    </SettingsSection>
  );
}
