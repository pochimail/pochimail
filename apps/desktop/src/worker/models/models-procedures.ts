import { UNAVAILABLE_STATUS } from "#shared/models-status.ts";
import type { ModelsControl } from "./model-host-client.ts";

export function modelsProcedures(models: Omit<ModelsControl, "start" | "onRestart"> | undefined) {
  return {
    "models.status": async () => (await models?.status()) ?? UNAVAILABLE_STATUS,
    "models.retry": async () => void (await models?.retry()),
    "models.verify": async () => void (await models?.verify()),
    "models.delete": async ({ modelId }: { modelId: string }) =>
      void (await models?.remove(modelId)),
  };
}
