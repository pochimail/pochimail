import { Button } from "@pochimail/ui/components/button";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { useQuery } from "@tanstack/react-query";
import {
  ConnectStep,
  GateMasthead,
  GateNext,
  GateStage,
  GateSteps,
  ReadStep,
} from "#renderer/lib/onboarding-gate.tsx";
import { accountsQuery } from "#renderer/lib/query/account-queries.ts";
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
      />
      <GateStage
        next={
          <GateNext t={t}>
            <ConnectStep state="done" t={t} />
            <ReadStep state="now" t={t} />
          </GateNext>
        }
      >
        <ModelsProgress />
        <div className="flex w-full max-w-140 flex-col items-center gap-3">
          <Button size="lg" className="w-full" disabled={start.isPending} onClick={start.run}>
            {t("setup.start")}
          </Button>
          {start.isError ? (
            <p role="alert" className="text-ui text-destructive">
              {t("setup.error")}
            </p>
          ) : null}
        </div>
      </GateStage>
    </>
  );
}
