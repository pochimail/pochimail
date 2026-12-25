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
import gmailLogo from "./gmail.svg";
import outlookLogo from "./outlook.svg";

const ProviderLogo = ({ src, className }: { src: string; className?: string }) => (
  <img src={src} alt="" width={20} height={20} className={cn("size-5 shrink-0", className)} />
);

const BRAND = { gmail: "Gmail", outlook: "Outlook" } as const;
const half = "h-12 focus-visible:relative focus-visible:z-10";
const option = "h-11 gap-3 rounded-lg px-3";

export const ConnectGmailButton = ({ onStart }: { onStart: () => void }) => {
  const t = useT();
  return (
    <div className="flex justify-center">
      <Button size="lg" className={cn(half, "min-w-50 gap-2.5 rounded-r-none")} onClick={onStart}>
        <ProviderLogo src={gmailLogo} />
        {t("connect.gmail")}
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
        <DropdownMenuContent align="end" sideOffset={6} className="min-w-62 rounded-xl p-1.5">
          <DropdownMenuItem role="menuitemradio" aria-checked className={cn(option, "bg-muted")}>
            <ProviderLogo src={gmailLogo} />
            <span className="flex-1">{BRAND.gmail}</span>
            <Icon name="check" className="text-foreground" />
          </DropdownMenuItem>
          <DropdownMenuItem
            role="menuitemradio"
            aria-checked={false}
            disabled
            className={cn(
              option,
              "text-muted-foreground data-[disabled]:opacity-100 forced-colors:text-[GrayText]",
            )}
          >
            <ProviderLogo src={outlookLogo} className="opacity-50 grayscale" />
            <span className="flex-1">{BRAND.outlook}</span>
            {t("connect.later")}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
};

export const RetryButton = ({ onRetry }: { onRetry: () => void }) => {
  const t = useT();
  return (
    <Button size="lg" className="min-w-56 justify-self-center gap-2.5" onClick={onRetry}>
      <ProviderLogo src={gmailLogo} />
      {t("connect.retry")}
    </Button>
  );
};

export const WaitingState = ({
  onCancel,
  disabled,
}: {
  onCancel: () => void;
  disabled: boolean;
}) => {
  const t = useT();
  return (
    <div className="flex w-full flex-col items-center gap-4">
      <div className="flex min-h-13 w-full items-center gap-3 rounded-xl bg-card px-4.5 text-body font-medium outline-2 outline-primary">
        <ProviderLogo src={gmailLogo} />
        <span className="min-w-0 flex-1 text-left">{t("connect.waiting")}</span>
        <Button variant="ghost" size="sm" disabled={disabled} onClick={onCancel}>
          {t("connect.cancel")}
        </Button>
      </div>
    </div>
  );
};
