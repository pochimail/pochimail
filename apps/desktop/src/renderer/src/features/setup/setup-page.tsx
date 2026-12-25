import { Button } from "@pochimail/ui/components/button";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { useQuery } from "@tanstack/react-query";
import { GateMasthead, GateSteps } from "#renderer/lib/onboarding-gate.tsx";
import { accountsQuery } from "#renderer/lib/query/account-queries.ts";
import { ResultsPreview } from "#renderer/lib/results-preview.tsx";
import { useWorkerClient } from "#renderer/lib/worker-context.tsx";
import { ModelsProgress } from "./models-progress.tsx";
import { useStartReading } from "./use-start-reading.ts";

export function SetupPage() {
  const t = useT();
  const client = useWorkerClient();
  const accounts = useQuery(accountsQuery(client));
  const connected = accounts.data?.[0] !== undefined;
  const start = useStartReading();
  const restPose = accounts.isSuccess ? "celebrate" : "idle";
  return (
    <>
      <GateMasthead
        title={connected ? t("setup.connected") : t("setup.title")}
        step={<GateSteps current={2} t={t} />}
        pose={start.isPending ? "thinking" : restPose}
        says={t("setup.useMeanwhile")}
        size="gateShort"
      >
        <div className="mt-4 flex flex-col items-start gap-2 pl-25.5 @min-tablet/masthead:[@media(min-height:820px)]:pl-36.5">
          <Button size="lg" className="min-w-56" disabled={start.isPending} onClick={start.run}>
            {t("setup.start")}
          </Button>
          {start.isError ? (
            <p role="alert" className="text-ui text-destructive">
              {t("setup.error")}
            </p>
          ) : null}
        </div>
      </GateMasthead>
      <div className="flex w-full flex-1 flex-col gap-4 p-5 @tablet:p-8">
        <ModelsProgress />
        <ResultsPreview />
      </div>
    </>
  );
}
