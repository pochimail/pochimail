import { Button } from "@pochimail/ui/components/button";
import { DialogClose, DialogHeader, DialogTitle } from "@pochimail/ui/components/dialog";
import { Icon } from "@pochimail/ui/components/icon";
import { Monogram } from "@pochimail/ui/components/monogram";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import type { MessageKey } from "@pochimail/ui/i18n/messages.ts";
import { cn } from "@pochimail/ui/lib/utils";
import type { ReactNode } from "react";
import { type ImapChoice, ImapForm } from "#renderer/lib/imap-form.tsx";
import type { Connected } from "#renderer/lib/use-connect-account.ts";

type NamedProvider = Exclude<ImapChoice, "other">;

export const IMAP_NAMES: Record<NamedProvider, string> = {
  icloud: "iCloud",
  yahoo: "Yahoo",
  fastmail: "Fastmail",
  gmx: "GMX",
};

const STEPS: Record<NamedProvider, readonly MessageKey[]> = {
  icloud: ["connect.imap.steps.icloud", "connect.imap.steps.paste"],
  yahoo: ["connect.imap.steps.yahoo", "connect.imap.steps.paste"],
  fastmail: ["connect.imap.steps.fastmail", "connect.imap.steps.paste"],
  gmx: ["connect.imap.steps.gmx", "connect.imap.steps.gmxPassword"],
};

/** Monograms, so no provider's artwork ships with the app. */
export function ImapMark({
  choice,
  className,
}: {
  readonly choice: ImapChoice;
  readonly className?: string;
}) {
  const size = cn("size-6 rounded-md", className);
  return choice === "other" ? (
    <span aria-hidden="true" className={cn("grid shrink-0 place-items-center bg-ink-5", size)}>
      <Icon name="mail" />
    </span>
  ) : (
    <Monogram issuer={IMAP_NAMES[choice]} className={size} />
  );
}

/** The top of an account dialog: a mark, its title and Close. */
export function AccountDialogHead({
  mark,
  title,
}: {
  readonly mark: ReactNode;
  readonly title: string;
}) {
  const t = useT();
  return (
    <div className="flex items-center gap-3.5">
      {mark}
      <DialogHeader className="min-w-0 flex-1 text-left">
        <DialogTitle className="font-display text-heading leading-heading font-title">
          {title}
        </DialogTitle>
      </DialogHeader>
      <DialogClose asChild>
        <Button variant="ghost" size="icon" className="self-start" aria-label={t("action.close")}>
          <Icon name="x" />
        </Button>
      </DialogClose>
    </div>
  );
}

/** What a dialog holds to sign in to one provider: where to get the password, then the form. */
export function ImapSignIn({
  choice,
  address,
  onBack,
  onConnected,
}: {
  readonly choice: ImapChoice;
  readonly address?: string | undefined;
  readonly onBack: () => void;
  readonly onConnected: (connected: Connected) => Promise<void>;
}) {
  const t = useT();
  const title =
    choice === "other"
      ? t("connect.imap.title.other")
      : t("connect.imap.title", { provider: IMAP_NAMES[choice] });
  return (
    <>
      <AccountDialogHead
        mark={<ImapMark choice={choice} className="size-11 rounded-xl text-body" />}
        title={title}
      />
      {choice !== "other" && (
        <ol className="m-0 flex list-decimal flex-col gap-1 rounded-xl bg-muted py-3 pr-4 pl-9 text-ui">
          {STEPS[choice].map((step) => (
            <li key={step}>{t(step)}</li>
          ))}
        </ol>
      )}
      <ImapForm choice={choice} address={address} onBack={onBack} onConnected={onConnected} />
    </>
  );
}
