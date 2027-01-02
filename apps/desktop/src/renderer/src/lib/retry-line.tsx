import { Button } from "@pochimail/ui/components/button";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import type { ComponentProps } from "react";

/** A failed read said in one line: the words, then a `RetryButton`. */
function RetryLine(props: Omit<ComponentProps<"p">, "className" | "role">) {
  return <p role="alert" className="m-0 flex flex-wrap items-center gap-3 text-ui" {...props} />;
}

function RetryButton(props: Omit<ComponentProps<typeof Button>, "variant" | "size" | "children">) {
  const t = useT();
  return (
    <Button variant="secondary" size="sm" {...props}>
      {t("overview.retry")}
    </Button>
  );
}

export { RetryButton, RetryLine };
