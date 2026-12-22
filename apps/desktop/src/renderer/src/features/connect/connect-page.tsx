import { useLoopsEnabled } from "@pochimail/ui/hooks/use-motion";
import { type T, useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import type { MessageKey } from "@pochimail/ui/i18n/messages.ts";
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
import { type ProblemKey, useConnectAccount } from "#renderer/lib/use-connect-account.ts";
import { useDeviceLabel } from "#renderer/lib/use-device-label.ts";
import { ConnectPromises } from "./connect-promises.tsx";

type Gate = {
  readonly title: MessageKey;
  readonly says: MessageKey | undefined;
  readonly pose: "thinking" | "signedOut" | "celebrate" | "idle";
};

const gateOf = (waiting: boolean, problem: ProblemKey | undefined, connected: boolean): Gate => {
  if (waiting)
    return { title: "connect.waiting.title", says: "connect.waiting.say", pose: "thinking" };
  if (problem === "connect.cancelled")
    return {
      title: "state.signInCancelled.title",
      says: "state.signInCancelled.body",
      pose: "signedOut",
    };
  if (problem !== undefined)
    return { title: "shell.error.title", says: problem, pose: "signedOut" };
  return {
    title: "welcome.headline",
    says: undefined,
    pose: connected ? "celebrate" : "idle",
  };
};

const ConnectNext = ({ t }: { t: T }) => (
  <GateNext t={t}>
    <ConnectStep state="now" t={t} />
    <QuestionStep state={undefined} t={t} />
    <ReadStep state={undefined} t={t} />
  </GateNext>
);

const ConnectMasthead = ({
  gate,
  alert,
  t,
  children,
}: {
  gate: Gate;
  alert: boolean;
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
        <span role={alert ? "alert" : undefined}>{t(gate.says)}</span>
      )
    }
  />
);

export function ConnectPage() {
  const t = useT();
  const navigate = useNavigate();
  const device = useDeviceLabel();
  const loops = useLoopsEnabled();

  const connect = useConnectAccount(({ outcome, firstAccount }) =>
    navigate({ to: firstAccount && outcome.status === "connected" ? "/setup" : "/overview" }),
  );
  const { waiting, problem: key } = connect;
  const connected = connect.outcome !== undefined && connect.problem === undefined;
  return (
    <>
      <ConnectMasthead
        gate={gateOf(waiting, key, connected)}
        alert={key !== undefined && key !== "connect.cancelled"}
        t={t}
      >
        {t("welcome.description", { device })}
      </ConnectMasthead>
      <GateStage>
        <div className="flex w-full max-w-140 flex-col items-center gap-5">
          {waiting ? (
            <>
              <ObjectIcon
                name="mailbox"
                className={`w-20 origin-bottom forced-colors:hidden ${loops ? "animate-presence-sway" : ""}`}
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
        <ConnectNext t={t} />
      </GateStage>
    </>
  );
}
