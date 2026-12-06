import { Button } from "@pochimail/ui/components/button";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "#renderer/lib/query/keys.ts";
import { useModelsStatus } from "#renderer/lib/use-models-status.ts";
import { useWorkerClient } from "#renderer/lib/worker-context.tsx";
import type { ModelsStatus } from "#shared/models-status.ts";

const GB = 1024 ** 3;
const MB = 1024 ** 2;
const SOON_SECONDS = 90;
const FEW_MINUTES = 10;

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
  if (!status) return null;
  // The tier is known only once the machine has been measured, which can take a while: the progress shows before it.
  const tierLine =
    status.tier === null ? null : (
      <p className="text-ui text-muted-foreground">{t(`explain.tier.${status.tier}`)}</p>
    );
  if (status.state === "ready") return tierLine;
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
      {tierLine}
    </section>
  );
}
