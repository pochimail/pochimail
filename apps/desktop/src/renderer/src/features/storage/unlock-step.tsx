import { Button } from "@pochimail/ui/components/button";
import { DialogDescription, DialogHeader, DialogTitle } from "@pochimail/ui/components/dialog";
import { Icon } from "@pochimail/ui/components/icon";
import { TextField } from "@pochimail/ui/components/text-field";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { useEffect, useRef, useState } from "react";
import { logFailure } from "#renderer/lib/log-failure.ts";
import { type FormSubmit, TITLE_CLASS } from "./prompt-parts.tsx";
import type { StorageApi } from "./storage-api.ts";

export function UnlockStep({ storage, onReady }: { storage: StorageApi; onReady: () => void }) {
  const t = useT();
  const [problem, setProblem] = useState<"storage.unlock.wrong" | "storage.failed">();
  const [pending, setPending] = useState(false);
  const field = useRef(null as HTMLInputElement | null);
  useEffect(() => field.current?.focus(), []);

  const submit = async (event: FormSubmit) => {
    event.preventDefault();
    if (pending) return;
    const form = event.currentTarget;
    const passphrase = String(new FormData(form).get("passphrase"));
    setProblem(undefined);
    setPending(true);
    const answer = storage.unlock(passphrase).catch((error: unknown) => {
      logFailure("storage.unlock", error);
      return "failed" as const;
    });
    form.reset();
    const outcome = await answer;
    setPending(false);
    if (outcome === "ready") onReady();
    else {
      setProblem(outcome === "wrong-passphrase" ? "storage.unlock.wrong" : "storage.failed");
      field.current?.focus();
    }
  };

  return (
    <form onSubmit={submit} aria-busy={pending} className="contents">
      <DialogHeader>
        <DialogTitle className={TITLE_CLASS}>{t("storage.unlock.title")}</DialogTitle>
        <DialogDescription className="text-body leading-normal">
          {t("storage.unlock.description")}
        </DialogDescription>
      </DialogHeader>
      <TextField
        label={t("storage.passphrase.label")}
        ref={field}
        name="passphrase"
        type="password"
        autoComplete="current-password"
        error={problem === undefined ? undefined : t(problem)}
        hint={
          <>
            <Icon name="lock" />
            {t("storage.unlock.hint")}
          </>
        }
      />
      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" size="lg" aria-disabled={pending}>
          {t(pending ? "storage.unlock.pending" : "storage.unlock.submit")}
        </Button>
      </div>
    </form>
  );
}
