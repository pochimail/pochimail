import type { WorkspaceId } from "@pochimail/kernel/ids";
import { UNAVAILABLE_STATUS } from "#shared/models-status.ts";
import type { ManageSettings } from "#worker/common/manage-settings.ts";
import type { ModelsControl } from "./model-host-client.ts";

/** The models' procedures; `models` is absent outside a user install (demo, tests), where the status reads `unavailable`. */
export function modelsProcedures(deps: {
  readonly models: Omit<ModelsControl, "start" | "onRestart"> | undefined;
  readonly settings: ManageSettings;
  readonly workspaceId: WorkspaceId;
}) {
  const { models, settings, workspaceId } = deps;
  return {
    "models.status": async () => (await models?.status()) ?? UNAVAILABLE_STATUS,
    "models.retry": async () => void (await models?.retry()),
    /** Saved only when the host accepted the model, so a refused id is never the choice. */
    "models.select": async ({ modelId }: { modelId: string | null }) => {
      if (!(await models?.select(modelId))) return false;
      const saved = await settings.update(workspaceId, { aiModel: modelId });
      if (!saved.ok) throw saved.error;
      return true;
    },
    "models.verify": async () => void (await models?.verify()),
    "models.delete": async ({ modelId }: { modelId: string }) =>
      void (await models?.remove(modelId)),
  };
}
