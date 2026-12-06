import { EMAIL_TYPES, type EmailType } from "@pochimail/classification/model/email-type";
import { Button } from "@pochimail/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@pochimail/ui/components/dropdown-menu";
import type { T } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { TYPE_LABELS } from "#renderer/lib/type-labels.ts";
import { useSelectedAccounts } from "#renderer/lib/use-selected-accounts.ts";
import { useTopics } from "#renderer/lib/use-topics.ts";
import type { SectionRow } from "./section-plan.ts";
import { useSenderActions } from "./use-sender-actions.ts";

/** The open sender's quiet actions, beside Open in Gmail: move its mail to another type, or add it to a topic. */
export function SenderMore({
  row,
  type,
  onLeft,
  t,
}: {
  readonly row: SectionRow;
  readonly type: EmailType;
  /** The sender's mail moved out of the section, or came back. */
  readonly onLeft: (row: SectionRow) => void;
  readonly t: T;
}) {
  const { accountIds } = useSelectedAccounts();
  const topics = useTopics(accountIds, accountIds.length > 0).data ?? [];
  const { move, label } = useSenderActions(type, onLeft);
  const busy = move.isPending || label.isPending;
  return (
    <div className="flex flex-wrap gap-1">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="sm" disabled={busy}>
            {t("review.action.move")}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start">
          {EMAIL_TYPES.filter((other) => other !== type).map((other) => (
            <DropdownMenuItem key={other} onSelect={() => move.mutate({ row, to: other })}>
              {t(TYPE_LABELS[other])}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="sm" disabled={busy}>
            {t("review.action.label")}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start">
          {topics.length === 0 && (
            <DropdownMenuItem disabled>{t("review.label.none")}</DropdownMenuItem>
          )}
          {topics.map((topic) => (
            <DropdownMenuItem
              key={topic.id}
              onSelect={() => label.mutate({ row, name: topic.name })}
            >
              {topic.name}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
