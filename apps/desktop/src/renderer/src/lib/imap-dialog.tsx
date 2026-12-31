import { Button } from "@pochimail/ui/components/button";
import { DialogClose, DialogHeader, DialogTitle } from "@pochimail/ui/components/dialog";
import { Icon } from "@pochimail/ui/components/icon";
import { toast } from "@pochimail/ui/components/sonner";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import type { MessageKey } from "@pochimail/ui/i18n/messages.ts";
import { keepPreviousData, useMutation, useQuery } from "@tanstack/react-query";
import { type ReactNode, useState } from "react";
import { z } from "zod";
import { type ImapChoice, ImapForm, type ImapServer } from "#renderer/lib/imap-form.tsx";
import { logFailure } from "#renderer/lib/log-failure.ts";
import { imapPresetQuery, providersQuery } from "#renderer/lib/query/account-queries.ts";
import type { Connected } from "#renderer/lib/use-connect-account.ts";
import { useWorkerClient } from "#renderer/lib/worker-context.tsx";
import { MAIL_SERVICES } from "#shared/mail-services.ts";

type NamedProvider = Exclude<ImapChoice, "other">;

export const imapName = (choice: NamedProvider): string => {
  if (choice === "fastmail") return "Fastmail";
  if (choice === "gmx") return "GMX";
  return MAIL_SERVICES[choice].name;
};

const STEPS: Record<NamedProvider, readonly MessageKey[]> = {
  icloud: ["connect.imap.steps.icloud", "connect.imap.steps.paste"],
  yahoo: ["connect.imap.steps.yahoo", "connect.imap.steps.paste"],
  fastmail: ["connect.imap.steps.fastmail", "connect.imap.steps.paste"],
  gmx: ["connect.imap.steps.gmx", "connect.imap.steps.gmxPassword"],
};

/** The top of an account dialog: its title and Close, after a drawing when it has one. */
export function AccountDialogHead({
  mark,
  title,
}: {
  readonly mark?: ReactNode;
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

// Google and Microsoft sign in on their own pages; their menu entry is the way in.
const GOOGLE_ADDRESS = /@(gmail|googlemail)\.com$/iu;
const MICROSOFT_ADDRESS = /@((outlook|hotmail|live)(\.[a-z]{2,3}){1,2}|msn\.com)$/iu;

const isAddress = (address: string) => z.email().max(320).safeParse(address).success;

/** Under a Gmail or Outlook address typed for "Another provider": where it connects instead. */
function SignInPointer({ address }: { readonly address: string }) {
  const t = useT();
  const outlook = useQuery(providersQuery(useWorkerClient())).data?.outlook;
  let message: MessageKey | undefined;
  if (GOOGLE_ADDRESS.test(address)) message = "connect.imap.useGmail";
  else if (MICROSOFT_ADDRESS.test(address) && outlook !== undefined)
    message = outlook ? "connect.imap.useOutlook" : "connect.imap.noOutlook";
  if (message === undefined || !isAddress(address)) return null;
  return (
    <p role="status" className="m-0 rounded-xl bg-muted px-4 py-3 text-ui">
      {t(message)}
    </p>
  );
}

/** The choice made, or for "Another provider" the one the typed address belongs to. */
function useKnownChoice(choice: ImapChoice, address: string): ImapChoice {
  const complete = choice === "other" && isAddress(address);
  const preset = useQuery({
    ...imapPresetQuery(useWorkerClient(), address),
    enabled: complete,
    // Keeps the fields still while the next keystroke is looked up.
    placeholderData: keepPreviousData,
  });
  return complete ? (preset.data?.provider ?? "other") : choice;
}

function PasswordPageButton({ provider }: { readonly provider: "icloud" | "yahoo" }) {
  const t = useT();
  const client = useWorkerClient();
  const open = useMutation({
    mutationFn: () => client.call("accounts.openPasswordPage", { provider }),
    onError: (error) => {
      logFailure("accounts.openPasswordPage", error);
      toast.error(t("connect.imap.openFailed"));
    },
  });
  const page = MAIL_SERVICES[provider].passwordPage;
  if (page === undefined) return null;
  return (
    <Button
      variant="secondary"
      size="sm"
      className="self-start"
      disabled={open.isPending}
      onClick={() => open.mutate()}
    >
      {t("connect.imap.openPage", { site: new URL(page).hostname })}
      <Icon name="ext" className="size-4" />
    </Button>
  );
}

/** What a dialog holds to sign in to one provider: where to get the password, then the form. */
export function ImapSignIn({
  choice,
  address,
  server,
  onBack,
  onConnected,
}: {
  readonly choice: ImapChoice;
  /** The address of an account that signs in again. */
  readonly address?: string | undefined;
  /** The server that account uses, when it is no known provider's. */
  readonly server?: ImapServer | undefined;
  readonly onBack: () => void;
  readonly onConnected: (connected: Connected) => Promise<void>;
}) {
  const t = useT();
  const [typed, setTyped] = useState(address ?? "");
  // An account that signs in again keeps its server, whatever its address suggests.
  const known = useKnownChoice(choice, address === undefined ? typed : "");
  const title =
    known === "other"
      ? t("connect.imap.title", { provider: "IMAP" })
      : t("connect.imap.title", { provider: imapName(known) });
  const guide = known !== "other" && (
    <>
      <ol className="m-0 flex list-decimal flex-col gap-1 rounded-xl bg-muted py-3 pr-4 pl-9 text-ui">
        {STEPS[known].map((step) => (
          <li key={step}>{t(step)}</li>
        ))}
      </ol>
      {(known === "icloud" || known === "yahoo") && <PasswordPageButton provider={known} />}
    </>
  );
  return (
    <>
      <AccountDialogHead title={title} />
      {choice !== "other" && guide}
      <ImapForm
        choice={known}
        address={address}
        server={server}
        onAddressChange={setTyped}
        onBack={onBack}
        onConnected={onConnected}
      >
        {choice === "other" && guide}
        {choice === "other" && address === undefined && <SignInPointer address={typed} />}
      </ImapForm>
    </>
  );
}
