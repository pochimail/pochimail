import { Button } from "@pochimail/ui/components/button";
import { type T, useLocale, useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { deviceLabel } from "@pochimail/ui/i18n/locale.ts";
import type { MessageKey } from "@pochimail/ui/i18n/messages.ts";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate, useRouter } from "@tanstack/react-router";
import { ArrowLeftIcon, ChevronRightIcon } from "lucide-react";
import type { ReactNode } from "react";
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
import { useWorkerClient } from "#renderer/lib/worker-context.tsx";
import type { OutputOf } from "#shared/ipc/contract.ts";
import { ConnectPromises } from "./connect-promises.tsx";
import gmailLogo from "./gmail.svg";

const providerRow =
  "h-13 w-full justify-start gap-3 rounded-xl border-0 bg-card px-4.5 text-body font-medium shadow-(--lift) inset-ring inset-ring-border hover:bg-muted active:translate-y-(--press-shift) active:shadow-none";

type Outcome = OutputOf<"accounts.connect">;

const problemKey = (outcome: Outcome | undefined, threw: boolean) => {
  if (threw) return "connect.failed";
  if (outcome?.status === "cancelled") return "connect.cancelled";
  if (outcome?.status !== "failed") return undefined;
  if (outcome.reason === "not-configured") return "connect.notConfigured";
  if (outcome.reason === "no-address") return "connect.noAddress";
  if (outcome.reason === "provider-failed") return "connect.providerFailed";
  if (outcome.reason === "storage-unavailable") return "connect.storageUnavailable";
  return "connect.failed";
};

type ProblemKey = NonNullable<ReturnType<typeof problemKey>>;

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

const GmailLogo = () => (
  <span aria-hidden="true" className="flex size-6.5 shrink-0 items-center justify-center">
    <img src={gmailLogo} alt="" width={20} height={20} className="block size-5" />
  </span>
);

const GmailRow = ({ onStart, children }: { onStart: () => void; children: ReactNode }) => (
  <Button variant="secondary" size="lg" className={providerRow} onClick={onStart}>
    <GmailLogo />
    <span className="min-w-0 flex-1 text-left">{children}</span>
    <ChevronRightIcon className="size-4 shrink-0 text-foreground-tertiary" aria-hidden="true" />
  </Button>
);

const WaitingState = ({ onCancel, disabled }: { onCancel: () => void; disabled: boolean }) => {
  const t = useT();
  return (
    <div className="flex w-full flex-col items-center gap-4">
      <div className="flex min-h-13 w-full items-center gap-3 rounded-xl bg-card px-4.5 text-body font-medium outline-2 outline-primary">
        <GmailLogo />
        <span className="min-w-0 flex-1 animate-pulse text-left motion-reduce:animate-none">
          {t("connect.waiting")}
        </span>
        <Button variant="ghost" size="sm" disabled={disabled} onClick={onCancel}>
          {t("connect.cancel")}
        </Button>
      </div>
      <p className="m-0 text-ui text-muted-foreground">{t("connect.waiting.detail")}</p>
    </div>
  );
};

const ProblemState = ({ onRetry, onBack }: { onRetry: () => void; onBack: () => void }) => {
  const t = useT();
  return (
    <div className="flex w-full flex-col items-center gap-3">
      <GmailRow onStart={onRetry}>{t("connect.retry")}</GmailRow>
      <Button variant="ghost" size="sm" onClick={onBack}>
        <ArrowLeftIcon aria-hidden="true" />
        {t("connect.back")}
      </Button>
    </div>
  );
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
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const router = useRouter();
  const deviceName = useQuery({
    queryKey: queryKeys.deviceName(),
    queryFn: () => client.call("device.name"),
  });
  const device = deviceLabel(deviceName.data ?? "device", locale);

  const connect = useMutation({
    mutationFn: async () => {
      const listing = client.call("accounts.list");
      const connecting = client.call("accounts.connect", { provider: "google" });
      const [existing, outcome] = await Promise.allSettled([listing, connecting]);
      if (outcome.status === "rejected") throw outcome.reason;
      return {
        outcome: outcome.value,
        firstAccount: existing.status === "rejected" || existing.value.length === 0,
      };
    },
    onSuccess: async ({ outcome, firstAccount }) => {
      if (outcome.status !== "connected") return;
      await queryClient.invalidateQueries({ queryKey: queryKeys.accounts() });
      await queryClient.invalidateQueries({ queryKey: queryKeys.appState() });
      await navigate({ to: firstAccount ? "/setup" : "/overview" });
    },
  });

  const cancel = useMutation({ mutationFn: () => client.call("accounts.cancelConnect") });
  const waiting = connect.isPending;
  const key = waiting
    ? undefined
    : problemKey(connect.isError ? undefined : connect.data?.outcome, connect.isError);
  const connected = connect.isSuccess && connect.data?.outcome.status === "connected";
  const retry = () => {
    connect.reset();
    connect.mutate();
  };
  const back = () => {
    connect.reset();
    cancel.reset();
  };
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
            <WaitingState
              onCancel={() => cancel.mutate()}
              disabled={cancel.isPending || cancel.isSuccess}
            />
          ) : (
            <>
              {key === undefined ? (
                <GmailRow onStart={retry}>{t("connect.gmail")}</GmailRow>
              ) : (
                <ProblemState onRetry={retry} onBack={back} />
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
