import { Button } from "@pochimail/ui/components/button";
import { DialogDescription, DialogHeader, DialogTitle } from "@pochimail/ui/components/dialog";
import { Icon } from "@pochimail/ui/components/icon";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { useEffect, useRef, useState } from "react";
import { logFailure } from "#renderer/lib/log-failure.ts";
import { NOTE_LIST_CLASS, NoteRow, TITLE_CLASS } from "./prompt-parts.tsx";
import type { StorageApi } from "./storage-api.ts";

export function UnprotectedStep({
  storage,
  onReady,
  onUsePassphrase,
}: {
  storage: StorageApi;
  onReady: () => void;
  onUsePassphrase: () => void;
}) {
  const t = useT();
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);
  const firstButton = useRef(null as HTMLButtonElement | null);
  useEffect(() => firstButton.current?.focus(), []);

  const store = async () => {
    if (pending) return;
    setPending(true);
    const outcome = await storage.storeUnprotected().catch((error: unknown) => {
      logFailure("storage.unprotected", error);
      return "failed" as const;
    });
    setPending(false);
    if (outcome === "ready") onReady();
    else setFailed(true);
  };

  return (
    <>
      <DialogHeader>
        <DialogTitle className={TITLE_CLASS}>{t("storage.unprotected.title")}</DialogTitle>
        <DialogDescription className="text-body leading-normal">
          {t("storage.unprotected.description")}
        </DialogDescription>
      </DialogHeader>
      <ul className={NOTE_LIST_CLASS}>
        <NoteRow
          icon={<Icon name="key" />}
          title={t("storage.unprotected.open.title")}
          body={t("storage.unprotected.open.body")}
        />
        <NoteRow
          icon={<Icon name="mail" />}
          title={t("storage.unprotected.safe.title")}
          body={t("storage.unprotected.safe.body")}
        />
      </ul>
      {failed ? (
        <p role="alert" className="text-caption font-medium">
          {t("storage.failed")}
        </p>
      ) : null}
      <div className="flex flex-wrap items-center gap-2">
        <Button
          ref={firstButton}
          size="lg"
          aria-disabled={pending}
          onClick={() => !pending && onUsePassphrase()}
        >
          {t("storage.unprotected.usePassphrase")}
        </Button>
        <Button variant="secondary" size="lg" aria-disabled={pending} onClick={store}>
          {t("storage.unprotected.choose")}
        </Button>
      </div>
    </>
  );
}
