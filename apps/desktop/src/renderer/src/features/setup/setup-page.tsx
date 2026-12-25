import { Button } from "@pochimail/ui/components/button";
import { CheckboxCard } from "@pochimail/ui/components/checkbox-card";
import { EmptyState } from "@pochimail/ui/components/empty-state";
import { Icon, type IconName } from "@pochimail/ui/components/icon";
import type { PochiState } from "@pochimail/ui/components/pochi-presence";
import { Skeleton } from "@pochimail/ui/components/skeleton";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import {
  ConnectStep,
  GateMasthead,
  GateNext,
  GateStage,
  GateSteps,
  QuestionStep,
  ReadStep,
} from "#renderer/lib/onboarding-gate.tsx";
import { accountsQuery } from "#renderer/lib/query/account-queries.ts";
import { settingsQuery } from "#renderer/lib/query/settings-queries.ts";
import { useWorkerClient } from "#renderer/lib/worker-context.tsx";
import { type AppSettings, CAPABILITIES, type Capability } from "#shared/settings.ts";
import { ModelsProgress } from "./models-progress.tsx";
import { type Phase, useStartReading } from "./use-start-reading.ts";

const phasePose = { saving: "docs", reading: "thinking" } as const satisfies Record<
  Phase,
  PochiState
>;

const CAPABILITY_ICON = {
  "catch-what-matters": "people",
  declutter: "archive",
  organize: "promo",
  "save-documents": "clip",
} as const satisfies Record<Capability, IconName>;

const CARD_GRID =
  "m-0 grid min-w-0 grid-cols-[repeat(auto-fit,minmax(min(100%,320px),1fr))] gap-2.5 border-0 p-0";

export function SetupPage() {
  const t = useT();
  const client = useWorkerClient();
  const settings = useQuery(settingsQuery(client));
  const accounts = useQuery(accountsQuery(client));
  const connected = accounts.data?.[0] !== undefined;
  const [phase, setPhase] = useState(null as Phase | null);
  const restPose = accounts.isSuccess ? "celebrate" : "idle";
  return (
    <>
      <GateMasthead
        title={connected ? t("setup.connected") : t("setup.title")}
        step={<GateSteps current={2} t={t} />}
        pose={phase ? phasePose[phase] : restPose}
        says={t("setup.capabilities.heading")}
      />
      <GateStage
        next={
          <GateNext t={t}>
            <ConnectStep state="done" t={t} />
            <QuestionStep state="now" t={t} />
            <ReadStep state={phase === "reading" ? "now" : undefined} t={t} />
          </GateNext>
        }
      >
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
      </GateStage>
    </>
  );
}

function SetupForm({
  initial,
  onPhase,
}: {
  initial: AppSettings["capabilities"];
  onPhase: (phase: Phase | null) => void;
}) {
  const t = useT();
  const [capabilities, setCapabilities] = useState(initial);

  const noneChosen = !CAPABILITIES.some((capability) => capabilities[capability]);
  const start = useStartReading(capabilities, onPhase);

  const toggle = (capability: Capability, checked: boolean) =>
    setCapabilities((current) => ({ ...current, [capability]: checked }));

  return (
    <form
      className="flex w-full flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (!noneChosen) start.run();
      }}
    >
      <ModelsProgress />
      <fieldset aria-label={t("setup.capabilities.heading")} className={CARD_GRID}>
        {CAPABILITIES.map((capability) => {
          return (
            <CheckboxCard
              key={capability}
              icon={<Icon name={CAPABILITY_ICON[capability]} />}
              checked={capabilities[capability]}
              onCheckedChange={(checked) => toggle(capability, checked === true)}
              title={t(`setup.capability.${capability}.title`)}
              description={t(`setup.capability.${capability}.description`)}
            />
          );
        })}
      </fieldset>
      <div className="mx-auto flex w-full max-w-140 flex-col items-center gap-3">
        <Button
          type="submit"
          size="lg"
          className="w-full"
          disabled={start.isPending || noneChosen}
          aria-describedby={noneChosen ? "setup-none" : undefined}
        >
          {t("setup.start")}
        </Button>
        {noneChosen ? (
          <p id="setup-none" className="m-0 text-ui text-muted-foreground">
            {t("setup.capabilities.none")}
          </p>
        ) : null}
        {start.isError ? (
          <p role="alert" className="text-ui text-destructive">
            {t("setup.error")}
          </p>
        ) : null}
      </div>
    </form>
  );
}
