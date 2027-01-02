import { Button } from "@pochimail/ui/components/button";
import { MastheadTitle } from "@pochimail/ui/components/masthead";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { useQuery } from "@tanstack/react-query";
import {
  GateActs,
  GateHeading,
  GateMasthead,
  GateSays,
  GateSteps,
} from "#renderer/lib/onboarding-gate.tsx";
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
      <GateMasthead>
        <GateHeading>
          <MastheadTitle>{connected ? t("setup.connected") : t("setup.title")}</MastheadTitle>
          <GateSteps current={2} />
        </GateHeading>
        <GateSays pose={start.isPending ? "thinking" : restPose}>
          {t("setup.useMeanwhile")}
        </GateSays>
        <GateActs>
          <Button size="lg" className="min-w-56" disabled={start.isPending} onClick={start.run}>
            {t("setup.start")}
          </Button>
          {start.isError ? (
            <p role="alert" className="text-ui text-destructive">
              {t("setup.error")}
            </p>
          ) : null}
        </GateActs>
      </GateMasthead>
      <div className="mx-auto flex w-full max-w-page flex-1 flex-col gap-4 p-5 @tablet:p-8">
        <ModelsProgress />
        <ResultsPreview />
      </div>
    </>
  );
}
