import { Button } from "@pochimail/ui/components/button";
import {
  EmptyState,
  EmptyStateActions,
  EmptyStateDescription,
  EmptyStateTitle,
} from "@pochimail/ui/components/empty-state";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { type ReactNode, useState } from "react";

export function ErrorScreen({
  title,
  description,
  details,
  onRetry,
  className = "min-h-full",
}: {
  title: ReactNode;
  description: ReactNode;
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
      <EmptyState object="envelope" className="w-full">
        <EmptyStateTitle>{title}</EmptyStateTitle>
        <EmptyStateDescription>{description}</EmptyStateDescription>
        <EmptyStateActions>
          <Button onClick={onRetry}>{t("error.tryAgain")}</Button>
          {details === undefined ? null : (
            <Button
              variant="ghost"
              className="text-muted-foreground"
              onClick={() => setShown((value) => !value)}
            >
              {shown ? t("error.hideDetails") : t("error.showDetails")}
            </Button>
          )}
        </EmptyStateActions>
      </EmptyState>
      {shown && details !== undefined ? (
        <pre className="m-0 max-h-48 w-full overflow-auto rounded-lg bg-muted p-3 text-left text-ui break-words whitespace-pre-wrap text-muted-foreground">
          {details}
        </pre>
      ) : null}
    </main>
  );
}
