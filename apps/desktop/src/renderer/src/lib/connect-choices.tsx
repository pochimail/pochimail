import { offered, REGISTRATIONS, registrationOf } from "@pochimail/providers/registry";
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
import { brandOf } from "#providers/brands.ts";
import type { PasswordChoice } from "#renderer/lib/password-form.tsx";
import { providersQuery } from "#renderer/lib/query/account-queries.ts";
import type { Provider } from "#renderer/lib/use-connect-account.ts";
import { useWorkerClient } from "#renderer/lib/worker-context.tsx";

/** A provider's mark, or an envelope for one without. */
const ProviderLogo = ({ id }: { id: string }) => {
  const { logo } = brandOf(id);
  return logo === undefined ? (
    <Icon name="mail" />
  ) : (
    <img src={logo} alt="" width={20} height={20} className="size-5 shrink-0" />
  );
};

const half = "h-12 focus-visible:relative focus-visible:z-10";
const option = "h-9 gap-3 rounded-lg px-3";
const [first] = REGISTRATIONS;

/** A logo's or a drawing's place in a row. */
const Mark = ({ children }: { children: ReactNode }) => (
  <span className="grid size-6 shrink-0 place-items-center">{children}</span>
);

/** The first provider's button, and every offered one in one list behind its arrow. */
export const ConnectChoices = ({
  retry,
  onStart,
  onPassword,
}: {
  /** The sign-in that did not finish, which the button then starts again. */
  retry?: Provider | undefined;
  onStart: (provider: Provider) => void;
  onPassword: (choice: PasswordChoice) => void;
}) => {
  const t = useT();
  const providers = useQuery(providersQuery(useWorkerClient()));
  const listed = (providers.data?.available ?? offered(() => false)).map(registrationOf);
  const main = retry ?? first?.id ?? "";
  // A dialog opens once the list has closed, so that closing it returns to the arrow.
  const picked = useRef<PasswordChoice>(undefined);
  const openPicked = () => {
    if (picked.current !== undefined) onPassword(picked.current);
    picked.current = undefined;
  };
  return (
    <div className="flex justify-center">
      <Button
        size="lg"
        className={cn(half, "min-w-50 gap-2.5 rounded-r-none")}
        onClick={() => onStart(main)}
      >
        <ProviderLogo id={main} />
        {retry === undefined
          ? t("connect.provider", { provider: registrationOf(main).name })
          : t("connect.retry")}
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
          {listed.map((entry) => (
            <DropdownMenuItem
              key={entry.id}
              className={cn(option, entry.id === first?.id && "bg-muted")}
              onSelect={() => {
                if (entry.oauth !== undefined) onStart(entry.id);
                else picked.current = entry.id;
              }}
            >
              <Mark>
                <ProviderLogo id={entry.id} />
              </Mark>
              {entry.menuName}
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
        <ProviderLogo id={provider} />
        <span className="min-w-0 flex-1 text-left">{t("connect.waiting")}</span>
        <Button variant="ghost" size="sm" disabled={disabled} onClick={onCancel}>
          {t("connect.cancel")}
        </Button>
      </div>
    </div>
  );
};
