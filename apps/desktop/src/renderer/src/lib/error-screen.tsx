import { EmptyState } from "@pochimail/ui/components/empty-state";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { type ReactNode, useState } from "react";

/**
 * The one full-page error: centred like the other full-page states, Pochi, plain words, one primary action.
 * Technical details stay behind a toggle so nobody is asked to act on them (docs/design.md).
 */
export function ErrorScreen({
  title,
  description,
  details,
  onRetry,
  className = "min-h-full",
}: {
  title: ReactNode;
  description: ReactNode;
  /** Shown only after "Show details". */
  details?: string | undefined;
  onRetry: () => void;
  className?: string;
}) {
  const t = useT();
  const [shown, setShown] = useState(false);
  return (
    <main
      className={`mx-auto flex w-full max-w-xl flex-col items-center justify-center gap-3 p-8 ${className}`}
    >
      <EmptyState
        title={title}
        description={description}
        action={{ label: t("error.tryAgain"), onClick: onRetry }}
        {...(details === undefined
          ? {}
          : {
              secondaryAction: {
                label: shown ? t("error.hideDetails") : t("error.showDetails"),
                onClick: () => setShown((value) => !value),
              },
            })}
        className="w-full"
      />
      {shown && details !== undefined ? (
        <pre className="m-0 max-h-48 w-full overflow-auto rounded-lg bg-muted p-3 text-left text-ui break-words whitespace-pre-wrap text-muted-foreground">
          {details}
        </pre>
      ) : null}
    </main>
  );
}
