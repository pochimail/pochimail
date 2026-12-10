import { Dialog, DialogContent } from "@pochimail/ui/components/dialog";
import { useEffect, useState } from "react";
import type { StorageStatus } from "#shared/storage-calls.ts";
import { BlockedStep } from "./blocked-step.tsx";
import { PassphraseStep } from "./passphrase-step.tsx";
import type { StorageApi } from "./storage-api.ts";
import { UnlockStep } from "./unlock-step.tsx";
import { UnprotectedStep } from "./unprotected-step.tsx";

type Step = "loading" | "ready" | "passphrase" | "unprotected" | "unlock" | "blocked";
const STEP_FOR_STATUS: Record<StorageStatus, Step> = {
  ready: "ready",
  choose: "passphrase",
  locked: "unlock",
  blocked: "blocked",
};

export function StoragePrompt({ storage }: { storage: StorageApi }) {
  const [attempt, setAttempt] = useState(0);
  return <PromptSteps key={attempt} storage={storage} onRetry={() => setAttempt((n) => n + 1)} />;
}

function PromptSteps({ storage, onRetry }: { storage: StorageApi; onRetry: () => void }) {
  const [step, setStep] = useState<Step>("loading");

  useEffect(() => {
    let current = true;
    storage
      .status()
      .then((status) => {
        if (current) setStep(STEP_FOR_STATUS[status]);
      })
      .catch(() => current && setStep("blocked"));
    return () => {
      current = false;
    };
  }, [storage]);

  if (step === "loading" || step === "ready") return null;
  if (step === "blocked") {
    return <BlockedStep onRetry={onRetry} />;
  }
  const ready = () => setStep("ready");
  return (
    <Dialog open>
      <DialogContent
        onEscapeKeyDown={(event) => event.preventDefault()}
        onInteractOutside={(event) => event.preventDefault()}
        className="top-16 flex translate-y-0 flex-col gap-5 px-8 pt-7 pb-6 shadow-lg sm:max-w-120"
      >
        {step === "passphrase" ? (
          <PassphraseStep
            storage={storage}
            onReady={ready}
            onDeclineProtection={() => setStep("unprotected")}
          />
        ) : null}
        {step === "unprotected" ? (
          <UnprotectedStep
            storage={storage}
            onReady={ready}
            onUsePassphrase={() => setStep("passphrase")}
          />
        ) : null}
        {step === "unlock" ? <UnlockStep storage={storage} onReady={ready} /> : null}
      </DialogContent>
    </Dialog>
  );
}
