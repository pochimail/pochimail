import { Icon } from "@pochimail/ui/components/icon";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { cn, ROW_ACTION } from "@pochimail/ui/lib/utils";
import type { ReactNode } from "react";
import type { OpenEmail } from "./use-open-email.ts";

/** A ref that moves focus to an element when it appears, or when it is first asked to. */
export const takeFocus = (element: HTMLElement | null) => element?.focus();

/** A panel row for one email, which opens it when it can be opened. */
export function LinkRow({
  title,
  line,
  email,
  ref,
}: {
  readonly title: string;
  readonly line: ReactNode;
  readonly email: OpenEmail | null;
  /** Lands on what opens the email, or on the row when nothing does. */
  readonly ref?: typeof takeFocus | undefined;
}) {
  const t = useT();
  const text = (
    <span className="flex min-w-0 flex-col">
      <span className="line-clamp-2 text-ui font-medium wrap-anywhere">{title}</span>
      <span className="text-caption text-muted-foreground">{line}</span>
    </span>
  );
  return (
    <li
      ref={email === null ? ref : undefined}
      tabIndex={email === null && ref !== undefined ? -1 : undefined}
      className={cn("flex min-h-13 items-center py-1.5", email && "relative hover:bg-accent")}
    >
      {email === null ? (
        text
      ) : (
        <button
          ref={ref}
          type="button"
          className={cn("flex w-full items-center justify-between gap-3 text-left", ROW_ACTION)}
          onClick={email}
        >
          {text}
          <Icon name="ext" className="size-4 shrink-0 text-ink-2" />
          <span className="sr-only">{t("email.open")}</span>
        </button>
      )}
    </li>
  );
}
