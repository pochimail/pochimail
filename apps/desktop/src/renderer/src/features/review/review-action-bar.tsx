import { Button } from "@pochimail/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@pochimail/ui/components/dropdown-menu";
import type { T } from "@pochimail/ui/i18n/i18n-provider.tsx";
import type { ReviewAction } from "./use-review-list.ts";

/** The picks and what to do with them: the same card as the Documents save bar. Archive and labels act at once (Undo follows); Trash asks first. */
export function ReviewActionBar({
  pickedCount,
  busy,
  topics,
  onAll,
  onClear,
  onTrash,
  onAct,
  onUnsubscribe,
  onKeep,
  canUnsubscribe,
  t,
}: {
  readonly pickedCount: number;
  readonly busy: boolean;
  readonly topics: readonly { readonly id: string; readonly name: string }[];
  readonly onAll: () => void;
  readonly onClear: () => void;
  readonly onTrash: () => void;
  readonly onAct: (action: ReviewAction) => void;
  /** Opens the confirmation: an unsubscribe cannot be undone. */
  readonly onUnsubscribe: () => void;
  readonly onKeep: () => void;
  /** Only newsletters and promotions have a sender to unsubscribe from. */
  readonly canUnsubscribe: boolean;
  readonly t: T;
}) {
  const none = pickedCount === 0 || busy;
  return (
    <section className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-xl bg-card p-5 shadow-sm">
      <p className="m-0 min-w-0 flex-1 text-ui" role="status" aria-live="polite">
        {t("review.list.picked", { count: pickedCount })}
      </p>
      <Button variant="ghost" onClick={pickedCount === 0 ? onAll : onClear}>
        {t(pickedCount === 0 ? "review.list.selectAll" : "review.list.clear")}
      </Button>
      <Button variant="secondary" disabled={none} onClick={() => onAct({ kind: "archive" })}>
        {t("review.action.archive")}
      </Button>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="secondary" disabled={none}>
            {t("review.action.label")}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {topics.length === 0 && (
            <DropdownMenuItem disabled>{t("review.label.none")}</DropdownMenuItem>
          )}
          {topics.map((topic) => (
            <DropdownMenuItem
              key={topic.id}
              onSelect={() => onAct({ kind: "label", label: topic.name })}
            >
              {topic.name}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
      {canUnsubscribe && (
        <>
          <Button variant="secondary" disabled={none} onClick={onUnsubscribe}>
            {t("review.action.unsubscribe")}
          </Button>
          <Button variant="secondary" disabled={none} onClick={onKeep}>
            {t("review.action.keep")}
          </Button>
        </>
      )}
      <Button variant="destructive" disabled={none} onClick={onTrash}>
        {t("review.action.trash")}
      </Button>
    </section>
  );
}
