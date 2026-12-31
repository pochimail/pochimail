import { Icon } from "@pochimail/ui/components/icon";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { cn, ROW_ACTION } from "@pochimail/ui/lib/utils";

/** A ref that moves focus to an element when it appears, or when it is first asked to. */
export const takeFocus = (element: HTMLElement | null) => element?.focus();

/** A row of a company's panel that opens its email in Gmail, when there is a web page for it. */
export function LinkRow({
  title,
  line,
  onOpen,
  focused,
}: {
  readonly title: string;
  readonly line: string;
  readonly onOpen: (() => void) | null;
  /** The first of the rows that "Show more" just added. */
  readonly focused: boolean;
}) {
  const t = useT();
  const text = (
    <span className="flex min-w-0 flex-col">
      <span className="text-ui font-medium">{title}</span>
      <span className="text-caption text-muted-foreground">{line}</span>
    </span>
  );
  return (
    <li
      ref={focused && onOpen === null ? takeFocus : undefined}
      tabIndex={focused && onOpen === null ? -1 : undefined}
      className={cn("flex min-h-13 items-center py-1.5", onOpen && "relative hover:bg-accent")}
    >
      {onOpen === null ? (
        text
      ) : (
        <button
          ref={focused ? takeFocus : undefined}
          type="button"
          className={cn("flex w-full items-center justify-between gap-3 text-left", ROW_ACTION)}
          onClick={onOpen}
        >
          {text}
          <Icon name="ext" className="size-4 shrink-0 text-ink-2" />
          <span className="sr-only">{t("connections.open")}</span>
        </button>
      )}
    </li>
  );
}
