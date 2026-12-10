import { Button } from "@pochimail/ui/components/button";
import { Mascot, type MascotPose } from "@pochimail/ui/components/mascot";
import { useLocale, useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { deviceLabel } from "@pochimail/ui/i18n/locale.ts";
import { cn } from "@pochimail/ui/lib/utils";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate, useRouter } from "@tanstack/react-router";
import { ArrowLeftIcon, ChevronRightIcon } from "lucide-react";
import { queryKeys } from "#renderer/lib/query/keys.ts";
import { useWorkerClient } from "#renderer/lib/worker-context.tsx";
import type { OutputOf } from "#shared/ipc/contract.ts";
import { ConnectPromises } from "./connect-promises.tsx";
import gmailLogo from "./gmail.svg";

const providerButton =
  "h-13 w-full justify-start gap-3.5 rounded-lg border-0 bg-card px-4 text-body text-foreground shadow-[inset_0_0_0_1px_var(--color-border)] transition-[color,background-color,box-shadow,transform] duration-(--duration-press) ease-(--ease-out) hover:bg-accent active:bg-secondary";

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

const SignInState = ({ onStart }: { onStart: () => void }) => {
  const t = useT();
  return (
    <div className="flex flex-col gap-2.5">
      <Button variant="secondary" size="lg" className={providerButton} onClick={onStart}>
        <span aria-hidden="true" className="flex size-6.5 shrink-0 items-center justify-center">
          <img src={gmailLogo} alt="" width={20} height={20} className="block size-5" />
        </span>
        <span className="min-w-0 flex-1 text-left">{t("connect.gmail")}</span>
        <ChevronRightIcon className="size-4 shrink-0 text-foreground-tertiary" aria-hidden="true" />
      </Button>
    </div>
  );
};

const WaitingState = ({ onCancel, disabled }: { onCancel: () => void; disabled: boolean }) => {
  const t = useT();
  return (
    <div className="flex min-h-13 flex-col items-center gap-3">
      <p role="status" aria-live="polite" className="text-body text-muted-foreground">
        {t("connect.waiting")}
      </p>
      <Button variant="secondary" size="sm" disabled={disabled} onClick={onCancel}>
        {t("connect.cancel")}
      </Button>
    </div>
  );
};

const ProblemState = ({
  problem,
  onRetry,
  onBack,
}: {
  problem: ProblemKey;
  onRetry: () => void;
  onBack: () => void;
}) => {
  const t = useT();
  return (
    <div className="flex flex-col items-center gap-4">
      <p
        role={problem === "connect.cancelled" ? "status" : "alert"}
        aria-live="polite"
        className="text-body"
      >
        {t(problem)}
      </p>
      <div className="flex flex-wrap justify-center gap-3">
        <Button size="lg" onClick={onRetry}>
          {t("connect.retry")}
        </Button>
        <Button variant="secondary" size="lg" onClick={onBack}>
          {t("connect.back")}
        </Button>
      </div>
    </div>
  );
};

export function ConnectPage({ pose, adding }: { pose: MascotPose; adding: boolean }) {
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
  const mascotPose =
    connect.isSuccess && connect.data?.outcome.status === "connected" ? "happy" : pose;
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
  return (
    <div className="flex w-full flex-col items-center gap-4">
      {adding && !waiting && key === undefined ? (
        <Button variant="ghost" size="sm" className="self-start" onClick={leave}>
          <ArrowLeftIcon aria-hidden="true" />
          {t("connect.back")}
        </Button>
      ) : null}
      <Mascot size="md" pose={mascotPose} />
      <h1 className="text-balance text-display leading-heading">
        {t(adding ? "connect.title" : "welcome.headline")}
      </h1>
      <p
        className={cn(
          "max-w-narrow text-pretty text-base leading-copy text-muted-foreground",
          !adding && deviceName.isPending && "invisible",
        )}
      >
        {adding ? t("connect.description") : t("welcome.description", { device })}
      </p>
      <div className="mt-2 flex w-full flex-col gap-6">
        {waiting && (
          <WaitingState
            onCancel={() => cancel.mutate()}
            disabled={cancel.isPending || cancel.isSuccess}
          />
        )}
        {key !== undefined && <ProblemState problem={key} onRetry={retry} onBack={back} />}
        {!waiting && key === undefined && <SignInState onStart={retry} />}
        <ConnectPromises device={device} />
      </div>
    </div>
  );
}
