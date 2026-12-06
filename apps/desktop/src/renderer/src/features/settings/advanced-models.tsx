import { Button } from "@pochimail/ui/components/button";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { useState } from "react";
import { sizeLabel } from "#renderer/lib/size-label.ts";
import type { ModelInfo } from "#shared/models-status.ts";
import { DeleteModelDialog } from "./delete-model-dialog.tsx";
import { useModelActions } from "./use-model-actions.ts";

function Option({ model }: { model: ModelInfo }) {
  const t = useT();
  const actions = useModelActions();
  const [confirming, setConfirming] = useState(false);
  return (
    <li className="flex items-center gap-3 py-2">
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-body font-medium">
          {model.name}
          {model.recommended ? ` · ${t("ai.recommended")}` : ""}
        </span>
        <span className="text-ui text-muted-foreground">
          {t("ai.option.detail", {
            size: sizeLabel(model.sizeBytes, t),
            ram: model.minRamGiB,
          })}
        </span>
      </span>
      {model.inUse ? (
        <span className="text-ui text-muted-foreground">{t("ai.inUse")}</span>
      ) : (
        <>
          <Button
            variant="secondary"
            size="sm"
            aria-label={`${model.recommended ? t("ai.backToRecommended") : t("ai.use")}: ${model.name}`}
            onClick={() => void actions.select(model.recommended ? null : model.id)}
          >
            {model.recommended ? t("ai.backToRecommended") : t("ai.use")}
          </Button>
          {model.state === "ready" ? (
            <Button
              variant="secondary"
              size="sm"
              aria-label={`${t("ai.delete")}: ${model.name}`}
              onClick={() => setConfirming(true)}
            >
              {t("ai.delete")}
            </Button>
          ) : null}
        </>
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

/** The model picker, closed until opened: the recommended model and the smaller ones this computer can also run. Absent when there is no choice. */
export function AdvancedModels({ models }: { models: readonly ModelInfo[] }) {
  const t = useT();
  const options = models.filter((model) => model.role === "generative");
  if (options.length < 2) return null;
  return (
    <li className="border-b border-border px-4.5 py-2.5 last:border-b-0">
      <details>
        <summary className="cursor-pointer text-body font-medium">{t("ai.advanced")}</summary>
        <p className="mt-1 text-ui text-muted-foreground">{t("ai.advanced.hint")}</p>
        <ul className="m-0 list-none p-0">
          {options.map((model) => (
            <Option key={model.id} model={model} />
          ))}
        </ul>
      </details>
    </li>
  );
}
