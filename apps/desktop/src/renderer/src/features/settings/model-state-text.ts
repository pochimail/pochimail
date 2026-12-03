import type { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import type { ModelInfo, ModelsStatus } from "#shared/models-status.ts";

/** What a model's state says in words, including why a failed one failed. */
export const modelStateText = (
  t: ReturnType<typeof useT>,
  model: ModelInfo,
  status: ModelsStatus,
): string => {
  if (model.state !== "failed") return t(`ai.state.${model.state}`);
  if (status.failure === "hash-mismatch") return t("ai.failed.hash-mismatch");
  return t(status.failure === "disk-full" ? "ai.failed.disk-full" : "models.failed");
};
