import { EMAIL_TYPES, type EmailType } from "@pochimail/classification/model/email-type";
import { Button } from "@pochimail/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@pochimail/ui/components/dropdown-menu";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { useMoving } from "#renderer/lib/query/review-queries.ts";
import { TYPE_LABELS } from "#renderer/lib/type-labels.ts";
import { useLabelFolders } from "#renderer/lib/use-label-folders.ts";
import { useSelectedAccounts } from "#renderer/lib/use-selected-accounts.ts";
import { useTopics } from "#renderer/lib/use-topics.ts";
import { LabelFoldersDialog } from "./label-folders-dialog.tsx";
import type { SectionRow } from "./section-plan.ts";
import { useSenderActions } from "./use-sender-actions.ts";

export function SenderMore({
  row,
  type,
  onLeft,
}: {
  readonly row: SectionRow;
  readonly type: EmailType;
  readonly onLeft: (row: SectionRow) => void;
}) {
  const t = useT();
  const { accountIds } = useSelectedAccounts();
  const topics = useTopics(accountIds, accountIds.length > 0).data ?? [];
  const { move, label } = useSenderActions(type, onLeft);
  const busy = useMoving();
  const { answer } = useLabelFolders();
  const asked = label.data?.folders === "ask" ? label.variables : undefined;
  const choose = async (allowed: boolean) => {
    if (asked === undefined || !(await answer(asked.row.accountId, allowed))) return;
    label.reset();
    if (allowed) label.mutate(asked);
  };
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
      {topics.length > 0 && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="sm" disabled={busy}>
              {t("review.action.label")}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start">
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
      )}
      {asked !== undefined && (
        <LabelFoldersDialog
          onAnswer={(allowed) => void choose(allowed)}
          onClose={() => label.reset()}
        />
      )}
    </div>
  );
}
