import { Masthead, MastheadSay, MastheadTitle } from "@pochimail/ui/components/masthead";
import { NextUp, NextUpNow, NextUpStep } from "@pochimail/ui/components/next-up";
import { PochiPresence, type PochiState } from "@pochimail/ui/components/pochi-presence";
import type { T } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { cn } from "@pochimail/ui/lib/utils";
import { type ReactNode, useId } from "react";

type StepState = "done" | "now" | undefined;

export function GateMasthead({
  back,
  title,
  step,
  pose,
  says,
  children,
}: {
  readonly back?: ReactNode;
  readonly title: string;
  readonly step: ReactNode;
  readonly pose: Exclude<PochiState, "lookToward">;
  readonly says: ReactNode;
  readonly children?: ReactNode;
}) {
  return (
    <Masthead u="setup" size="gate">
      {back}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        <MastheadTitle>{title}</MastheadTitle>
        {step}
      </div>
      <div role="status" aria-live="polite">
        <MastheadSay
          size="sm"
          pochi={
            <PochiPresence
              state={pose}
              size="md"
              className="w-21 @min-tablet/masthead:[@media(min-height:820px)]:w-32 [&_[data-slot=pochi]]:w-full"
            />
          }
        >
          {says}
        </MastheadSay>
      </div>
      {children}
    </Masthead>
  );
}

const STEPS = [1, 2] as const;

export function GateSteps({ current, t }: { readonly current: 1 | 2; readonly t: T }) {
  const progressId = useId();
  return (
    <div className="flex items-center gap-2">
      <ol aria-labelledby={progressId} className="m-0 flex list-none items-center gap-2 p-0">
        {STEPS.map((position) => (
          <li
            key={position}
            aria-current={position === current ? "step" : undefined}
            className={cn(
              "h-1 w-6 rounded-full transition-colors duration-(--duration-panel) ease-(--ease-out) motion-reduce:transition-none",
              position <= current ? "bg-foreground" : "bg-border",
            )}
          />
        ))}
      </ol>
      <p id={progressId} className="m-0 text-ui text-muted-foreground">
        {t("onboarding.progress", { current, total: STEPS.length })}
      </p>
    </div>
  );
}

export function GateStage({
  next,
  children,
}: {
  readonly next: ReactNode;
  readonly children: ReactNode;
}) {
  return (
    <div className="mx-auto flex w-full max-w-223 flex-1 flex-col items-center justify-center gap-5 px-4 pt-4 pb-6 @phone:px-8">
      <div className="animate-screen-in fill-mode-backwards flex w-full flex-col items-center gap-5">
        {children}
      </div>
      {next}
    </div>
  );
}

export function GateNext({ t, children }: { readonly t: T; readonly children: ReactNode }) {
  return (
    <NextUp title={t("onboarding.next.title")} className="w-full text-left">
      {children}
    </NextUp>
  );
}

function stepTitle(title: string, state: StepState, t: T) {
  return state === "now" ? (
    <>
      {title}
      <NextUpNow>{t("overview.next.now")}</NextUpNow>
    </>
  ) : (
    title
  );
}

export function ConnectStep({ state, t }: { readonly state: StepState; readonly t: T }) {
  return (
    <NextUpStep
      object="mailbox"
      state={state}
      title={stepTitle(t("onboarding.next.connect"), state, t)}
      description={t("onboarding.next.connect.detail")}
    />
  );
}

export function QuestionStep({ state, t }: { readonly state: StepState; readonly t: T }) {
  return (
    <NextUpStep
      object="envelope"
      state={state}
      title={stepTitle(t("onboarding.next.question"), state, t)}
      description={t("onboarding.next.question.detail")}
    />
  );
}

export function ReadStep({ state, t }: { readonly state: StepState; readonly t: T }) {
  return (
    <NextUpStep
      object="pigeonholes"
      state={state}
      title={stepTitle(t("onboarding.next.read"), state, t)}
      description={t("onboarding.next.read.detail")}
    />
  );
}
