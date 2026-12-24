import { useMotionEnabled } from "@pochimail/ui/hooks/use-motion";
import { type T, useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { ObjectIcon } from "@pochimail/ui/illustrations/object-icon";
import { useNavigate } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { GmailRow, ProblemState, WaitingState } from "#renderer/lib/connect-choices.tsx";
import {
  ConnectStep,
  GateMasthead,
  GateNext,
  GateStage,
  GateSteps,
  QuestionStep,
  ReadStep,
} from "#renderer/lib/onboarding-gate.tsx";
import { useConnectAccount } from "#renderer/lib/use-connect-account.ts";
import { useDeviceLabel } from "#renderer/lib/use-device-label.ts";
import { ConnectPromises } from "./connect-promises.tsx";
import { gateOf, routeAfterConnect } from "./connect-view.ts";

const ConnectNext = ({ t }: { t: T }) => (
  <GateNext t={t}>
    <ConnectStep state="now" t={t} />
    <QuestionStep state={undefined} t={t} />
    <ReadStep state={undefined} t={t} />
  </GateNext>
);

const ConnectMasthead = ({
  gate,
  t,
  children,
}: {
  gate: ReturnType<typeof gateOf>;
  t: T;
  children: ReactNode;
}) => (
  <GateMasthead
    title={t(gate.title)}
    step={<GateSteps current={1} t={t} />}
    pose={gate.pose}
    says={
      gate.says === undefined ? (
        children
      ) : (
        <span role={gate.alert ? "alert" : undefined}>{t(gate.says)}</span>
      )
    }
  />
);

export function ConnectPage() {
  const t = useT();
  const navigate = useNavigate();
  const device = useDeviceLabel();
  const sway = useMotionEnabled();

  const connect = useConnectAccount((connected) =>
    navigate({ to: routeAfterConnect(connected), replace: true }),
  );
  const { waiting, problem: key } = connect;
  return (
    <>
      <ConnectMasthead gate={gateOf(waiting, key, connect.outcome !== undefined)} t={t}>
        {t("welcome.description", { device })}
      </ConnectMasthead>
      <GateStage next={<ConnectNext t={t} />}>
        <div className="flex w-full max-w-140 flex-col items-center gap-5">
          {waiting ? (
            <>
              <ObjectIcon
                name="mailbox"
                className={`w-20 origin-bottom forced-colors:hidden ${sway ? "animate-presence-sway" : ""}`}
              />
              <WaitingState onCancel={connect.cancel} disabled={connect.cancelling} />
            </>
          ) : (
            <>
              {key === undefined ? (
                <GmailRow onStart={connect.start}>{t("connect.gmail")}</GmailRow>
              ) : (
                <ProblemState onRetry={connect.start} onBack={connect.back} />
              )}
              <ConnectPromises device={device} />
            </>
          )}
        </div>
      </GateStage>
    </>
  );
}
