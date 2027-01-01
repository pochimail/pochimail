import { Icon } from "@pochimail/ui/components/icon";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { cn, ROW_ACTION } from "@pochimail/ui/lib/utils";
import type { OpenEmail } from "./use-open-email.ts";

/** A ref that moves focus to an element when it appears, or when it is first asked to. */
export const takeFocus = (element: HTMLElement | null) => element?.focus();

/** A panel row for one email, which opens it when it can be opened. */
export function LinkRow({
  title,
  line,
  email,
  focused,
}: {
  readonly title: string;
  readonly line: string;
  readonly email: OpenEmail | null;
  /** The first of the rows that "Show more" just added. */
  readonly focused: boolean;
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
      ref={focused && email === null ? takeFocus : undefined}
      tabIndex={focused && email === null ? -1 : undefined}
      className={cn("flex min-h-13 items-center py-1.5", email && "relative hover:bg-accent")}
    >
      {email === null ? (
        text
      ) : (
        <button
          ref={focused ? takeFocus : undefined}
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
