import { Button } from "@pochimail/ui/components/button";
import { CheckboxCard } from "@pochimail/ui/components/checkbox-card";
import { EmptyState } from "@pochimail/ui/components/empty-state";
import type { PochiState } from "@pochimail/ui/components/pochi-presence";
import { Skeleton } from "@pochimail/ui/components/skeleton";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { ArchiveIcon, type LucideIcon, PaperclipIcon, TagsIcon, UsersIcon } from "lucide-react";
import { useRef, useState } from "react";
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
import { type AppSettings, CAPABILITIES, type Capability } from "#shared/settings.ts";
import { ModelsProgress } from "./models-progress.tsx";

type Phase = "saving" | "reading";
const phasePose = { saving: "docs", reading: "thinking" } as const satisfies Record<
  Phase,
  PochiState
>;

const CAPABILITY_ICON = {
  "catch-what-matters": UsersIcon,
  declutter: ArchiveIcon,
  organize: TagsIcon,
  "save-documents": PaperclipIcon,
} as const satisfies Record<Capability, LucideIcon>;

const CARD_GRID =
  "m-0 grid min-w-0 grid-cols-[repeat(auto-fit,minmax(min(100%,320px),1fr))] gap-2.5 border-0 p-0";

export function SetupPage() {
  const t = useT();
  const client = useWorkerClient();
  const settings = useQuery({
    queryKey: queryKeys.settings(),
    queryFn: () => client.call("settings.get"),
  });
  const accounts = useQuery({
    queryKey: queryKeys.accounts(),
    queryFn: () => client.call("accounts.list"),
  });
  const address = accounts.data?.[0]?.displayName;
  const [phase, setPhase] = useState(null as Phase | null);
  const restPose = accounts.isSuccess ? "celebrate" : "idle";
  return (
    <>
      <GateMasthead
        title={address === undefined ? t("setup.title") : t("setup.connected")}
        step={<GateSteps current={2} t={t} />}
        pose={phase ? phasePose[phase] : restPose}
        says={
          address === undefined ? (
            t("setup.capabilities.heading")
          ) : (
            <span title={address} className="line-clamp-3 wrap-anywhere">
              {t("setup.ready", { address })}
            </span>
          )
        }
      />
      <GateStage>
        {settings.data ? (
          <SetupForm initial={settings.data.capabilities} onPhase={setPhase} />
        ) : null}
        {settings.isPending ? (
          <div aria-hidden="true" className={`w-full ${CARD_GRID}`}>
            {CAPABILITIES.map((capability) => (
              <Skeleton key={capability} className="h-16 rounded-xl" />
            ))}
          </div>
        ) : null}
        {settings.isError ? (
          <EmptyState
            role="alert"
            object="envelope"
            title={t("setup.settingsError")}
            action={{ label: t("setup.retry"), onClick: () => void settings.refetch() }}
          />
        ) : null}
        <GateNext t={t}>
          <ConnectStep state="done" t={t} />
          <QuestionStep state="now" t={t} />
          <ReadStep state={phase === "reading" ? "now" : undefined} t={t} />
        </GateNext>
      </GateStage>
    </>
  );
}

function SetupForm({
  initial,
  onPhase: setPhase,
}: {
  initial: AppSettings["capabilities"];
  onPhase: (phase: Phase | null) => void;
}) {
  const t = useT();
  const client = useWorkerClient();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [capabilities, setCapabilities] = useState(initial);

  const started = useRef(new Set<string>());
  const inFlight = useRef(false);
  const noneChosen = !CAPABILITIES.some((capability) => capabilities[capability]);

  const start = useMutation({
    mutationFn: async () => {
      setPhase("saving");
      await client.call("settings.update", { capabilities });
      const accounts = await client.call("accounts.list");
      setPhase("reading");
      const pending = accounts.filter(({ id }) => !started.current.has(id));
      const results = await Promise.allSettled(
        pending.map(async ({ id }) => {
          await client.call("scan.start", { accountId: id });
          started.current.add(id);
        }),
      );
      if (results.some((result) => result.status === "rejected")) throw new Error("scan.start");
    },
    onSettled: () => {
      inFlight.current = false;
      setPhase(null);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.settings() });
      await navigate({ to: "/overview" });
    },
  });

  const toggle = (capability: Capability, checked: boolean) =>
    setCapabilities((current) => ({ ...current, [capability]: checked }));

  return (
    <form
      className="flex w-full flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (inFlight.current || noneChosen) return;
        inFlight.current = true;
        start.mutate();
      }}
    >
      <ModelsProgress />
      <fieldset aria-label={t("setup.capabilities.heading")} className={CARD_GRID}>
        {CAPABILITIES.map((capability) => {
          const Icon = CAPABILITY_ICON[capability];
          return (
            <CheckboxCard
              key={capability}
              icon={<Icon />}
              checked={capabilities[capability]}
              onCheckedChange={(checked) => toggle(capability, checked === true)}
              title={t(`setup.capability.${capability}.title`)}
              description={t(`setup.capability.${capability}.description`)}
            />
          );
        })}
      </fieldset>
      <div className="mx-auto flex w-full max-w-140 flex-col items-center gap-3">
        <p className="m-0 w-full text-ui text-muted-foreground">{t("setup.rules")}</p>
        <Button
          type="submit"
          size="lg"
          className="w-full"
          disabled={start.isPending || noneChosen}
          aria-describedby="setup-estimate"
        >
          {t("setup.start")}
        </Button>
        <p id="setup-estimate" className="m-0 text-ui text-muted-foreground">
          {noneChosen ? t("setup.capabilities.none") : t("setup.estimate")}
        </p>
        {start.isError ? (
          <p role="alert" className="text-ui text-destructive">
            {t("setup.error")}
          </p>
        ) : null}
      </div>
    </form>
  );
}
