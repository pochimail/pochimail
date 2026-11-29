import { Button } from "@pochimail/ui/components/button";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import type { ModelsStatus } from "#shared/models-status.ts";
import { queryKeys } from "../../lib/query/keys.ts";
import { useWorkerClient } from "../../lib/worker-context.tsx";

const GB = 1024 ** 3;
const MB = 1024 ** 2;
const SOON_SECONDS = 90;
const FEW_MINUTES = 10;

/** The status of the models, kept fresh by the worker's `ModelsStatusChanged` event. */
function useModelsStatus(): ModelsStatus | undefined {
  const client = useWorkerClient();
  const queryClient = useQueryClient();
  useEffect(
    () =>
      client.subscribe("app.events", undefined, (event) => {
        if (event.type === "ModelsStatusChanged")
          void queryClient.invalidateQueries({ queryKey: queryKeys.modelsStatus() });
      }),
    [client, queryClient],
  );
  return useQuery({
    queryKey: queryKeys.modelsStatus(),
    queryFn: () => client.call("models.status"),
  }).data;
}

type T = ReturnType<typeof useT>;

const sizeLeft = (t: T, left: number): string =>
  left >= GB
    ? t("models.left.gb", { size: Math.round((left / GB) * 10) / 10 })
    : t("models.left.mb", { size: Math.max(1, Math.round(left / MB)) });

/** "A few minutes", never a countdown to the second. */
const timeLeft = (t: T, seconds: number): string => {
  if (seconds <= SOON_SECONDS) return t("models.eta.soon");
  if (seconds <= FEW_MINUTES * 60) return t("models.eta.few");
  return t("models.eta.many", { minutes: Math.round(seconds / 60) });
};

const detailOf = (t: T, status: ModelsStatus): string => {
  if (status.state === "verifying") return t("models.verifying");
  if (status.state === "paused-offline") return t("models.paused");
  const size = sizeLeft(t, Math.max(status.totalBytes - status.receivedBytes, 0));
  return status.etaSeconds === null ? size : `${size} · ${timeLeft(t, status.etaSeconds)}`;
};

/** "Getting Pochi's brain ready": plain words, the size and time left, and no model, tier or file name. */
export function ModelsProgress() {
  const t = useT();
  const client = useWorkerClient();
  const queryClient = useQueryClient();
  const status = useModelsStatus();
  if (!status || status.tier === null) return null;
  if (status.state === "ready")
    return <p className="text-ui text-muted-foreground">{t(`explain.tier.${status.tier}`)}</p>;
  if (!["downloading", "verifying", "paused-offline", "failed"].includes(status.state)) return null;

  const percent =
    status.totalBytes === 0 ? 0 : Math.round((status.receivedBytes / status.totalBytes) * 100);
  const detail = detailOf(t, status);

  return (
    <section aria-labelledby="models-title" className="flex flex-col gap-2" role="status">
      <h2 id="models-title" className="text-ui font-semibold text-foreground">
        {t("models.title")}
      </h2>
      {status.state === "failed" ? (
        <div className="flex items-center gap-3">
          <p className="text-ui text-destructive">{t("models.failed")}</p>
          <Button
            type="button"
            variant="secondary"
            onClick={() =>
              void client
                .call("models.retry")
                .then(() => queryClient.invalidateQueries({ queryKey: queryKeys.modelsStatus() }))
            }
          >
            {t("models.retry")}
          </Button>
        </div>
      ) : (
        <>
          <span
            role="progressbar"
            aria-label={t("models.title")}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={percent}
            className="block h-1.5 w-full overflow-hidden rounded-full bg-muted"
          >
            <span className="block h-full bg-primary" style={{ width: `${percent}%` }} />
          </span>
          <p className="text-ui text-muted-foreground">{detail}</p>
          <p className="text-ui text-muted-foreground">{t("models.hint")}</p>
        </>
      )}
      <p className="text-ui text-muted-foreground">{t(`explain.tier.${status.tier}`)}</p>
    </section>
  );
}
