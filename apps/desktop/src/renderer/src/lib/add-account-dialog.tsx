import { Button } from "@pochimail/ui/components/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@pochimail/ui/components/dialog";
import { type T, useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { ObjectIcon } from "@pochimail/ui/illustrations/object-icon";
import { useNavigate } from "@tanstack/react-router";
import { TriangleAlertIcon, XIcon } from "lucide-react";
import type { ReactNode } from "react";
import { AccountGlyph, AccountRow, AccountText } from "#renderer/lib/account-row.tsx";
import { accountStateWords, useAccountStates } from "#renderer/lib/account-states.ts";
import { GmailRow, ProblemState, WaitingState } from "#renderer/lib/connect-choices.tsx";
import { type ProblemKey, useConnectAccount } from "#renderer/lib/use-connect-account.ts";
import { useSelectedAccounts } from "#renderer/lib/use-selected-accounts.ts";

const problemSays = (problem: ProblemKey) =>
  problem === "connect.cancelled" ? "state.signInCancelled.body" : problem;

function Notice({ children }: { readonly children: ReactNode }) {
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl bg-muted px-4 py-3 text-ui"
    >
      <TriangleAlertIcon aria-hidden="true" className="size-4 shrink-0 text-warning-ink" />
      {children}
    </div>
  );
}

function ConnectedList({ t }: { readonly t: T }) {
  const { accounts, list } = useSelectedAccounts();
  const stateOf = useAccountStates();
  return (
    <section aria-labelledby="add-account-connected" className="min-w-0">
      <h3
        id="add-account-connected"
        className="m-0 text-overline font-semibold tracking-overline text-muted-foreground uppercase"
      >
        {t("connect.connected")}
      </h3>
      <ul className="m-0 mt-1 list-none p-0">
        {list.map((account) => (
          <AccountRow key={account.id}>
            <AccountGlyph provider={account.provider} />
            <AccountText address={account.displayName}>
              {accountStateWords(stateOf(account.id), t)}
            </AccountText>
          </AccountRow>
        ))}
        {accounts.isError && (
          <AccountRow role="alert">
            <span />
            <span className="text-body font-medium">{t("shell.error.title")}</span>
            <Button variant="secondary" size="sm" onClick={() => void accounts.refetch()}>
              {t("error.tryAgain")}
            </Button>
          </AccountRow>
        )}
      </ul>
    </section>
  );
}

export function AddAccountDialog({ onClose }: { readonly onClose: () => void }) {
  const t = useT();
  const navigate = useNavigate();
  const { list } = useSelectedAccounts();
  const connect = useConnectAccount(async ({ outcome }) => {
    if (outcome.status !== "connected") return;
    onClose();
    await navigate({ to: "/overview", search: { account: outcome.accountId } });
  });
  const outcome = connect.outcome;
  const already = outcome?.status === "already-connected" ? outcome.accountId : undefined;
  const address = list.find((account) => account.id === already)?.displayName;
  const close = () => {
    if (connect.waiting) connect.cancel();
    onClose();
  };
  const openExisting = (accountId: string) => {
    onClose();
    void navigate({ to: "/overview", search: { account: accountId } });
  };
  return (
    <Dialog open onOpenChange={(open) => (open ? undefined : close())}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-lg">
        <div className="flex items-center gap-3.5">
          <ObjectIcon name="mailbox" className="w-14 shrink-0 forced-colors:hidden" />
          <DialogHeader className="min-w-0 flex-1 text-left">
            <DialogTitle className="font-display text-heading leading-heading font-title">
              {t("connect.title")}
            </DialogTitle>
            <DialogDescription>{t("connect.description")}</DialogDescription>
          </DialogHeader>
          <DialogClose asChild>
            <Button
              variant="ghost"
              size="icon"
              className="self-start"
              aria-label={t("action.close")}
            >
              <XIcon aria-hidden="true" />
            </Button>
          </DialogClose>
        </div>
        {already !== undefined && (
          <Notice>
            <span title={address} className="min-w-0 flex-1 break-words">
              {t("connect.already", { address: address ?? "" })}
            </span>
            <Button size="sm" variant="secondary" onClick={() => openExisting(already)}>
              {t("connect.already.open")}
            </Button>
          </Notice>
        )}
        {connect.waiting && (
          <WaitingState onCancel={connect.cancel} disabled={connect.cancelling} />
        )}
        {connect.problem !== undefined && (
          <>
            <Notice>
              <span className="min-w-0 flex-1">{t(problemSays(connect.problem))}</span>
            </Notice>
            <ProblemState onRetry={connect.start} onBack={connect.back} />
          </>
        )}
        {!connect.waiting && connect.problem === undefined && (
          <GmailRow onStart={connect.start}>{t("connect.gmail")}</GmailRow>
        )}
        <ConnectedList t={t} />
      </DialogContent>
    </Dialog>
  );
}
