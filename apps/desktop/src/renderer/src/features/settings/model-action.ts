import type { T } from "@pochimail/ui/i18n/i18n-provider.tsx";
import type { ModelInfo, ModelsStatus } from "#shared/models-status.ts";
import type { useModelActions } from "./use-model-actions.ts";

type ModelActions = ReturnType<typeof useModelActions>;

export type Action = { label: string; run: () => Promise<void> } | null;

/** The one action that fits the model's state; none while it downloads or verifies. */
export function primaryAction(
  model: ModelInfo,
  status: ModelsStatus,
  t: T,
  actions: Pick<ModelActions, "verify" | "retry" | "redownload">,
): Action {
  if (model.state === "ready") return { label: t("ai.verify"), run: () => actions.verify() };
  if (model.state === "not-downloaded")
    return { label: t("ai.download"), run: () => actions.retry() };
  if (model.state !== "failed") return null;
  if (status.failure === "hash-mismatch")
    return { label: t("ai.downloadAgain"), run: () => actions.redownload(model.id) };
  return { label: t("models.retry"), run: () => actions.retry() };
}
