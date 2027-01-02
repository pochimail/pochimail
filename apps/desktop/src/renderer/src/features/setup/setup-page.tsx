import { Button } from "@pochimail/ui/components/button";
import { MastheadTitle } from "@pochimail/ui/components/masthead";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import {
  GateActs,
  GateHeading,
  GateMasthead,
  GateSays,
  GateSteps,
} from "#renderer/lib/onboarding-gate.tsx";
import { accountsQuery } from "#renderer/lib/query/account-queries.ts";
import { FirstReadDialog } from "#renderer/lib/read-depth/first-read-dialog.tsx";
import { ResultsPreview } from "#renderer/lib/results-preview.tsx";
import { useReadingAccounts } from "#renderer/lib/use-reading-accounts.ts";
import { useWorkerClient } from "#renderer/lib/worker-context.tsx";
import { ModelsProgress } from "./models-progress.tsx";

export function SetupPage() {
  const t = useT();
  const client = useWorkerClient();
  const accounts = useQuery(accountsQuery(client));
  const connected = accounts.data?.[0] !== undefined;
  const navigate = useNavigate();
  const reading = useReadingAccounts();
  const waiting = reading?.filter((entry) => entry.state === "waiting") ?? [];
  const [asking, setAsking] = useState(false);
  const overview = () => void navigate({ to: "/overview", replace: true });
  const restPose = accounts.isSuccess ? "celebrate" : "idle";
  return (
    <>
      <GateMasthead>
        <GateHeading>
          <MastheadTitle>{connected ? t("setup.connected") : t("setup.title")}</MastheadTitle>
          <GateSteps current={2} />
        </GateHeading>
        <GateSays pose={asking ? "thinking" : restPose}>{t("setup.useMeanwhile")}</GateSays>
        <GateActs>
          <Button
            size="lg"
            className="min-w-56"
            disabled={!accounts.isSuccess || (connected && reading === undefined)}
            onClick={() => (waiting.length > 0 ? setAsking(true) : overview())}
          >
            {t("setup.start")}
          </Button>
        </GateActs>
      </GateMasthead>
      <div className="mx-auto flex w-full max-w-page flex-1 flex-col gap-4 p-5 @tablet:p-8">
        <ModelsProgress />
        <ResultsPreview />
      </div>
      {asking && waiting[0] !== undefined ? (
        <FirstReadDialog
          accountId={waiting[0].accountId}
          onClose={() => setAsking(false)}
          onStarted={() => {
            if (waiting.length === 1) overview();
          }}
        />
      ) : null}
    </>
  );
}
