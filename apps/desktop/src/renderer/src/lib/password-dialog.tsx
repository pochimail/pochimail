import {
  ANY_SERVER,
  REGISTRATIONS,
  registrationOf,
  serviceNamed,
} from "@pochimail/providers/registry";
import { Button } from "@pochimail/ui/components/button";
import { DialogClose, DialogHeader, DialogTitle } from "@pochimail/ui/components/dialog";
import { Icon } from "@pochimail/ui/components/icon";
import { toast } from "@pochimail/ui/components/sonner";
import { useLocale, useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { keepPreviousData, useMutation, useQuery } from "@tanstack/react-query";
import { type ReactNode, useState } from "react";
import { z } from "zod";
import { brandOf } from "#providers/brands.ts";
import { logFailure } from "#renderer/lib/log-failure.ts";
import {
  type MailServer,
  type PasswordChoice,
  PasswordForm,
} from "#renderer/lib/password-form.tsx";
import { ProviderIcon } from "#renderer/lib/provider-icon.tsx";
import { passwordPresetQuery, providersQuery } from "#renderer/lib/query/account-queries.ts";
import type { Connected } from "#renderer/lib/use-connect-account.ts";
import { useWorkerClient } from "#renderer/lib/worker-context.tsx";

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

const isAddress = (address: string) => z.email().max(320).safeParse(address).success;

/** Under an address typed for "Another provider" that signs in on its own page: where to go. */
function SignInPointer({ address }: { readonly address: string }) {
  const t = useT();
  const available = useQuery(providersQuery(useWorkerClient())).data?.available;
  const owner = REGISTRATIONS.find((entry) => entry.addresses?.test(address));
  if (owner === undefined || available === undefined || !isAddress(address)) return null;
  const key = available.includes(owner.id)
    ? "connect.password.useProvider"
    : "connect.password.noProvider";
  return (
    <p role="status" className="m-0 rounded-xl bg-muted px-4 py-3 text-ui">
      {t(key, { provider: owner.name })}
    </p>
  );
}

/** The choice made, or for "Another provider" the one the typed address belongs to. */
function useKnownChoice(choice: PasswordChoice, address: string): PasswordChoice {
  const complete = choice === ANY_SERVER.id && isAddress(address);
  const preset = useQuery({
    ...passwordPresetQuery(useWorkerClient(), address),
    enabled: complete,
    // Keeps the fields still while the next keystroke is looked up.
    placeholderData: keepPreviousData,
  });
  return complete ? (preset.data?.provider ?? ANY_SERVER.id) : choice;
}

function PasswordPageButton({ provider }: { readonly provider: string }) {
  const t = useT();
  const client = useWorkerClient();
  const open = useMutation({
    mutationFn: () => client.call("accounts.openPasswordPage", { provider }),
    onError: (error) => {
      logFailure("accounts.openPasswordPage", error);
      toast.error(t("connect.password.openFailed"));
    },
  });
  const page = serviceNamed(provider)?.passwordPage;
  if (page === undefined) return null;
  return (
    <Button
      variant="secondary"
      size="sm"
      className="self-start"
      disabled={open.isPending}
      onClick={() => open.mutate()}
    >
      {t("connect.password.openPage", { site: new URL(page).hostname })}
      <Icon name="ext" className="size-4" />
    </Button>
  );
}

/** What a dialog holds to sign in to one provider: where to get the password, then the form. */
export function PasswordSignIn({
  choice,
  address,
  server,
  onBack,
  onConnected,
}: {
  readonly choice: PasswordChoice;
  /** The address of an account that signs in again. */
  readonly address?: string | undefined;
  /** The server that account uses, when it is no known provider's. */
  readonly server?: MailServer | undefined;
  readonly onBack: () => void;
  readonly onConnected: (connected: Connected) => Promise<void>;
}) {
  const t = useT();
  const [typed, setTyped] = useState(address ?? "");
  // An account that signs in again keeps its server, whatever its address suggests.
  const known = useKnownChoice(choice, address === undefined ? typed : "");
  const steps = brandOf(known).wording?.[useLocale()].steps;
  const guide = steps !== undefined && (
    <>
      <ol className="m-0 flex list-decimal flex-col gap-1 rounded-xl bg-muted py-3 pr-4 pl-9 text-ui">
        {steps.map((step) => (
          <li key={step}>{step}</li>
        ))}
        {!serviceNamed(known)?.ownPassword && <li>{t("connect.password.steps.paste")}</li>}
      </ol>
      <PasswordPageButton provider={known} />
    </>
  );
  const title = t("connect.provider", { provider: registrationOf(known).name });
  return (
    <>
      <AccountDialogHead
        mark={address === undefined ? undefined : <ProviderIcon provider={known} />}
        title={title}
      />
      {choice !== ANY_SERVER.id && guide}
      <PasswordForm
        choice={known}
        address={address}
        server={server}
        onAddressChange={setTyped}
        onBack={onBack}
        onConnected={onConnected}
      >
        {choice === ANY_SERVER.id && guide}
        {choice === ANY_SERVER.id && address === undefined && <SignInPointer address={typed} />}
      </PasswordForm>
    </>
  );
}
