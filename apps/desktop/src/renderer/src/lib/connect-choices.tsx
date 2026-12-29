import { Button } from "@pochimail/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@pochimail/ui/components/dropdown-menu";
import { Icon } from "@pochimail/ui/components/icon";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { cn } from "@pochimail/ui/lib/utils";
import { useQuery } from "@tanstack/react-query";
import { type ReactNode, useRef } from "react";
import { IMAP_NAMES } from "#renderer/lib/imap-dialog.tsx";
import type { ImapChoice } from "#renderer/lib/imap-form.tsx";
import { providersQuery } from "#renderer/lib/query/account-queries.ts";
import type { Provider } from "#renderer/lib/use-connect-account.ts";
import { useWorkerClient } from "#renderer/lib/worker-context.tsx";
import gmailLogo from "./gmail.svg";
import outlookLogo from "./outlook.svg";

const ProviderLogo = ({ src, className }: { src: string; className?: string }) => (
  <img src={src} alt="" width={20} height={20} className={cn("size-5 shrink-0", className)} />
);

const BRAND = { gmail: "Gmail", outlook: "Outlook" } as const;
const half = "h-12 focus-visible:relative focus-visible:z-10";
const option = "h-9 gap-3 rounded-lg px-3";
const LOGOS: Record<Provider, string> = { google: gmailLogo, microsoft: outlookLogo };
const CHOICES = ["icloud", "yahoo", "fastmail", "gmx", "other"] as const;

/** A logo's place, left empty for a provider whose logo the app may not show. */
const Mark = ({ children }: { children?: ReactNode }) => (
  <span className="grid size-6 shrink-0 place-items-center">{children}</span>
);

/** The Gmail button, and every other provider in one list behind its arrow. */
export const ConnectChoices = ({
  retry,
  onStart,
  onImap,
}: {
  /** The sign-in that did not finish, which the button then starts again. */
  retry?: Provider | undefined;
  onStart: (provider: Provider) => void;
  onImap: (choice: ImapChoice) => void;
}) => {
  const t = useT();
  const providers = useQuery(providersQuery(useWorkerClient()));
  const outlook = providers.data?.outlook === true;
  const main = retry ?? "google";
  // A dialog opens once the list has closed, so that closing it returns to the arrow.
  const picked = useRef<ImapChoice>(undefined);
  const openPicked = () => {
    if (picked.current !== undefined) onImap(picked.current);
    picked.current = undefined;
  };
  return (
    <div className="flex justify-center">
      <Button
        size="lg"
        className={cn(half, "min-w-50 gap-2.5 rounded-r-none")}
        onClick={() => onStart(main)}
      >
        <ProviderLogo src={LOGOS[main]} />
        {t(retry === undefined ? "connect.gmail" : "connect.retry")}
      </Button>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            size="lg"
            className={cn(half, "w-12 rounded-l-none border-l border-primary-foreground/30 px-0")}
            aria-label={t("connect.choose")}
          >
            <Icon name="down" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="end"
          sideOffset={6}
          className="min-w-62 rounded-xl p-1.5"
          onCloseAutoFocus={openPicked}
        >
          <DropdownMenuItem className={cn(option, "bg-muted")} onSelect={() => onStart("google")}>
            <Mark>
              <ProviderLogo src={gmailLogo} />
            </Mark>
            {BRAND.gmail}
          </DropdownMenuItem>
          <DropdownMenuItem
            disabled={!outlook}
            onSelect={() => onStart("microsoft")}
            className={cn(
              option,
              "data-[disabled]:text-muted-foreground data-[disabled]:opacity-100 forced-colors:data-[disabled]:text-[GrayText]",
            )}
          >
            <Mark>
              <ProviderLogo src={outlookLogo} className={cn(!outlook && "opacity-50 grayscale")} />
            </Mark>
            <span className="flex-1">{BRAND.outlook}</span>
            {outlook ? null : t("connect.later")}
          </DropdownMenuItem>
          {CHOICES.map((choice) => (
            <DropdownMenuItem
              key={choice}
              className={option}
              onSelect={() => {
                picked.current = choice;
              }}
            >
              <Mark />
              {choice === "other" ? t("connect.other") : IMAP_NAMES[choice]}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
};

export const WaitingState = ({
  provider,
  onCancel,
  disabled,
}: {
  provider: Provider;
  onCancel: () => void;
  disabled: boolean;
}) => {
  const t = useT();
  return (
    <div className="flex w-full flex-col items-center gap-4">
      <div className="flex min-h-13 w-full items-center gap-3 rounded-xl bg-card px-4.5 text-body font-medium outline-2 outline-primary">
        <ProviderLogo src={LOGOS[provider]} />
        <span className="min-w-0 flex-1 text-left">{t("connect.waiting")}</span>
        <Button variant="ghost" size="sm" disabled={disabled} onClick={onCancel}>
          {t("connect.cancel")}
        </Button>
      </div>
    </div>
  );
};
