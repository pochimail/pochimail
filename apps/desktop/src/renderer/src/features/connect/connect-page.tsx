import { Button } from "@pochimail/ui/components/button";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { ConnectChoices } from "#renderer/lib/connect-choices.tsx";
import { GateActs, GateMasthead, GateSteps } from "#renderer/lib/onboarding-gate.tsx";
import { appStateQuery } from "#renderer/lib/query/account-queries.ts";
import { ResultsPreview } from "#renderer/lib/results-preview.tsx";
import { useConnectAccount } from "#renderer/lib/use-connect-account.ts";
import { useDeviceLabel } from "#renderer/lib/use-device-label.ts";
import { useWorkerClient } from "#renderer/lib/worker-context.tsx";
import { gateOf, routeAfterConnect } from "./connect-view.ts";

export function ConnectPage() {
  const t = useT();
  const navigate = useNavigate();
  const device = useDeviceLabel();
  const { data: state } = useQuery(appStateQuery(useWorkerClient()));
  const greeting = state?.reconnect ? "welcome.reconnect" : "welcome.description";

  const connect = useConnectAccount((connected) =>
    navigate({ to: routeAfterConnect(connected), replace: true }),
  );
  const { waiting, problem } = connect;
  const gate = gateOf(waiting, problem, connect.outcome !== undefined, connect.provider);
  return (
    <>
      <GateMasthead
        title={t(gate.title)}
        step={<GateSteps current={1} t={t} />}
        pose={gate.pose}
        says={
          gate.says === undefined ? (
            t(greeting, { device })
          ) : (
            <span role={gate.alert ? "alert" : undefined}>{t(gate.says)}</span>
          )
        }
        size="gateShort"
      >
        <GateActs>
          <div className="flex min-h-18 items-center">
            {waiting ? (
              <Button
                variant="secondary"
                size="lg"
                className="min-w-56"
                disabled={connect.cancelling}
                onClick={connect.cancel}
              >
                {t("connect.cancel")}
              </Button>
            ) : (
              <ConnectChoices
                retry={problem === undefined ? undefined : connect.provider}
                onStart={connect.start}
              />
            )}
          </div>
          {state?.sessionSignIn ? (
            <p className="m-0 text-caption text-muted-foreground">{t("signIn.eachLaunch")}</p>
          ) : null}
        </GateActs>
      </GateMasthead>
      <div className="mx-auto flex w-full max-w-page flex-1 flex-col p-5 @tablet:p-8">
        <ResultsPreview />
      </div>
    </>
  );
}
