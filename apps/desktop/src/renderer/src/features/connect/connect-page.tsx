import { Button } from "@pochimail/ui/components/button";
import { type T, useLocale, useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { deviceLabel } from "@pochimail/ui/i18n/locale.ts";
import type { MessageKey } from "@pochimail/ui/i18n/messages.ts";
import { useQuery } from "@tanstack/react-query";
import { useNavigate, useRouter } from "@tanstack/react-router";
import { ArrowLeftIcon } from "lucide-react";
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
import { queryKeys } from "#renderer/lib/query/keys.ts";
import { type ProblemKey, useConnectAccount } from "#renderer/lib/use-connect-account.ts";
import { useWorkerClient } from "#renderer/lib/worker-context.tsx";
import { ConnectPromises } from "./connect-promises.tsx";

type Gate = {
  readonly title: MessageKey;
  readonly says: MessageKey | undefined;
  readonly pose: "thinking" | "signedOut" | "celebrate" | "idle";
};

const gateOf = (
  waiting: boolean,
  problem: ProblemKey | undefined,
  adding: boolean,
  connected: boolean,
): Gate => {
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
    title: adding ? "connect.title" : "welcome.headline",
    says: undefined,
    pose: connected ? "celebrate" : "idle",
  };
};

const ConnectNext = ({ adding, t }: { adding: boolean; t: T }) => (
  <GateNext t={t}>
    <ConnectStep state="now" t={t} />
    {adding ? null : <QuestionStep state={undefined} t={t} />}
    <ReadStep state={undefined} t={t} />
  </GateNext>
);

const BackButton = ({ onClick, children }: { onClick: () => void; children: ReactNode }) => (
  <Button variant="ghost" size="sm" className="mb-2 -ml-3 self-start" onClick={onClick}>
    <ArrowLeftIcon aria-hidden="true" />
    {children}
  </Button>
);

const ConnectMasthead = ({
  gate,
  adding,
  alert,
  onLeave,
  t,
  children,
}: {
  gate: Gate;
  adding: boolean;
  alert: boolean;
  onLeave: (() => void) | undefined;
  t: T;
  children: ReactNode;
}) => (
  <GateMasthead
    back={
      adding && onLeave !== undefined ? (
        <BackButton onClick={onLeave}>{t("connect.back")}</BackButton>
      ) : null
    }
    title={t(gate.title)}
    step={adding ? null : <GateSteps current={1} t={t} />}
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

export function ConnectPage({ adding }: { adding: boolean }) {
  const t = useT();
  const locale = useLocale();
  const client = useWorkerClient();
  const navigate = useNavigate();
  const router = useRouter();
  const deviceName = useQuery({
    queryKey: queryKeys.deviceName(),
    queryFn: () => client.call("device.name"),
  });
  const device = deviceLabel(deviceName.data ?? "device", locale);

  const connect = useConnectAccount(({ firstAccount }) =>
    navigate({ to: firstAccount ? "/setup" : "/overview" }),
  );
  const { waiting, problem: key } = connect;
  const connected = connect.outcome?.status === "connected";
  const leave = () => {
    if (router.history.canGoBack()) router.history.back();
    else void navigate({ to: "/settings" });
  };
  const signIn = !waiting && key === undefined;
  return (
    <>
      <ConnectMasthead
        gate={gateOf(waiting, key, adding, connected)}
        adding={adding}
        alert={key !== undefined && key !== "connect.cancelled"}
        onLeave={signIn ? leave : undefined}
        t={t}
      >
        <span className={adding || !deviceName.isPending ? undefined : "invisible"}>
          {adding ? t("connect.description") : t("welcome.description", { device })}
        </span>
      </ConnectMasthead>
      <GateStage>
        <div className="flex w-full max-w-140 flex-col items-center gap-5">
          {waiting ? (
            <WaitingState onCancel={connect.cancel} disabled={connect.cancelling} />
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
        <ConnectNext adding={adding} t={t} />
      </GateStage>
    </>
  );
}
