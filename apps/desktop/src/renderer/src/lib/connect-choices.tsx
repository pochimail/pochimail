import { Button } from "@pochimail/ui/components/button";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { ArrowLeftIcon, ChevronRightIcon } from "lucide-react";
import type { ReactNode } from "react";
import gmailLogo from "./gmail.svg";

const providerRow =
  "h-13 w-full justify-start gap-3 rounded-xl border-0 bg-card px-4.5 text-body font-medium shadow-(--lift) inset-ring inset-ring-border hover:bg-muted active:translate-y-(--press-shift) active:shadow-none";

const GmailLogo = () => (
  <span aria-hidden="true" className="flex size-6.5 shrink-0 items-center justify-center">
    <img src={gmailLogo} alt="" width={20} height={20} className="block size-5" />
  </span>
);

export const GmailRow = ({ onStart, children }: { onStart: () => void; children: ReactNode }) => (
  <Button variant="secondary" size="lg" className={providerRow} onClick={onStart}>
    <GmailLogo />
    <span className="min-w-0 flex-1 text-left">{children}</span>
    <ChevronRightIcon className="size-4 shrink-0 text-foreground-tertiary" aria-hidden="true" />
  </Button>
);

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
        <GmailLogo />
        <span className="min-w-0 flex-1 animate-pulse text-left motion-reduce:animate-none">
          {t("connect.waiting")}
        </span>
        <Button variant="ghost" size="sm" disabled={disabled} onClick={onCancel}>
          {t("connect.cancel")}
        </Button>
      </div>
      <p className="m-0 text-ui text-muted-foreground">{t("connect.waiting.detail")}</p>
    </div>
  );
};

export const ProblemState = ({ onRetry, onBack }: { onRetry: () => void; onBack: () => void }) => {
  const t = useT();
  return (
    <div className="flex w-full flex-col items-center gap-3">
      <GmailRow onStart={onRetry}>{t("connect.retry")}</GmailRow>
      <Button variant="ghost" size="sm" onClick={onBack}>
        <ArrowLeftIcon aria-hidden="true" />
        {t("connect.back")}
      </Button>
    </div>
  );
};
