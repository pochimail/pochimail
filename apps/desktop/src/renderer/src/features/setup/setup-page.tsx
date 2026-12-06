import { Button } from "@pochimail/ui/components/button";
import { CheckboxCard } from "@pochimail/ui/components/checkbox-card";
import { Mascot, type MascotPose } from "@pochimail/ui/components/mascot";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { queryKeys } from "#renderer/lib/query/keys.ts";
import { useWorkerClient } from "#renderer/lib/worker-context.tsx";
import { type AppSettings, CAPABILITIES, type Capability } from "#shared/settings.ts";
import { ModelsProgress } from "./models-progress.tsx";

type Phase = "saving" | "reading";

/** Setup: one question and one button (ADR 0021). The answer is saved, then the first scan starts. */
export function SetupPage({ pose }: { pose: MascotPose }) {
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
  // The form starts from the saved answers, so it waits for them; the title stays put so focus is not lost.
  return (
    <div className="flex w-full flex-col gap-6 text-left">
      <header className="flex items-center gap-4">
        <Mascot size="sm" pose={phase ?? (accounts.isSuccess ? "happy" : pose)} />
        <div className="flex min-w-0 flex-col gap-1">
          <h1 className="text-title-sm leading-heading break-words">
            {address === undefined ? t("setup.title") : t("setup.connected", { address })}
          </h1>
          <p id="setup-capabilities" className="text-body text-muted-foreground">
            {t("setup.capabilities.heading")}
          </p>
        </div>
      </header>
      {settings.data ? <SetupForm initial={settings.data.capabilities} onPhase={setPhase} /> : null}
      {settings.isError ? (
        <div className="flex flex-col items-center gap-3">
          <p role="alert" className="text-ui text-destructive">
            {t("setup.settingsError")}
          </p>
          <Button variant="secondary" onClick={() => void settings.refetch()}>
            {t("setup.retry")}
          </Button>
        </div>
      ) : null}
    </div>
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

  // Accounts whose scan already runs: a retry after a partial failure must not start them twice.
  const started = useRef(new Set<string>());
  // Set synchronously: a second click can land before the pending state has rendered.
  const inFlight = useRef(false);
  const noneChosen = !CAPABILITIES.some((capability) => capabilities[capability]);

  const start = useMutation({
    mutationFn: async () => {
      setPhase("saving");
      await client.call("settings.update", { capabilities });
      const accounts = await client.call("accounts.list");
      setPhase("reading");
      // The scans run in the background; progress arrives on the Overview.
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
      <fieldset
        aria-labelledby="setup-capabilities"
        className="m-0 flex min-w-0 flex-col gap-2.5 border-0 p-0"
      >
        {CAPABILITIES.map((capability) => (
          <CheckboxCard
            key={capability}
            checked={capabilities[capability]}
            onCheckedChange={(checked) => toggle(capability, checked === true)}
            title={t(`setup.capability.${capability}.title`)}
            description={t(`setup.capability.${capability}.description`)}
          />
        ))}
      </fieldset>
      <p className="text-ui text-muted-foreground">{t("setup.rules")}</p>

      <div className="flex flex-col items-center gap-3">
        <Button
          type="submit"
          size="lg"
          className="w-full"
          disabled={start.isPending || noneChosen}
          aria-describedby="setup-estimate"
        >
          {t("setup.start")}
        </Button>
        <p id="setup-estimate" className="text-ui text-muted-foreground">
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
