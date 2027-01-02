import type { ReadDepth } from "@pochimail/mailbox/policies/read-depth";
import { Button } from "@pochimail/ui/components/button";
import { Dialog, DialogContent, DialogFooter, DialogTitle } from "@pochimail/ui/components/dialog";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { type ReactNode, useState } from "react";
import { logFailure } from "#renderer/lib/log-failure.ts";
import { accountsQuery } from "#renderer/lib/query/account-queries.ts";
import { queryRoots } from "#renderer/lib/query/keys.ts";
import { readingCountQuery } from "#renderer/lib/query/reading-queries.ts";
import { useWorkerClient } from "#renderer/lib/worker-context.tsx";
import { depthOptions, selectedOption } from "./depth-choice.ts";
import { DepthFigures } from "./depth-figures.tsx";
import { DepthPicker } from "./depth-picker.tsx";

/** Asks how far back to read one account, and starts the read. */
export function ReadDepthDialog({
  accountId,
  title,
  description,
  action,
  onClose,
  onStarted,
}: {
  readonly accountId: string;
  readonly title: ReactNode;
  /** What is read already, when something is. */
  readonly description?: (since: string) => ReactNode;
  readonly action: ReactNode;
  readonly onClose: () => void;
  readonly onStarted: () => void;
}) {
  const t = useT();
  const client = useWorkerClient();
  const queryClient = useQueryClient();
  const accounts = useQuery(accountsQuery(client)).data ?? [];
  const counted = useQuery(readingCountQuery(client, accountId));
  const [picked, setPicked] = useState<ReadDepth>();
  const options = depthOptions(counted.data);
  const selected = selectedOption(options, picked);
  const read = counted.data?.read?.since;
  const start = useMutation({
    mutationFn: (depth: ReadDepth) => client.call("reading.start", { accountId, depth }),
    onError: (error) => logFailure("reading.start", error),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["reading", "accounts"] }),
        queryClient.invalidateQueries({ queryKey: queryRoots.scanStatus }),
      ]);
      onStarted();
    },
  });
  return (
    <Dialog open onOpenChange={(open) => (open ? undefined : onClose())}>
      <DialogContent aria-describedby={undefined}>
        <div className="flex flex-col gap-1">
          <DialogTitle className="font-display text-title-sm font-normal">{title}</DialogTitle>
          {accounts.length > 1 ? (
            <p className="m-0 truncate text-ui text-muted-foreground">
              {accounts.find((account) => account.id === accountId)?.displayName}
            </p>
          ) : null}
          {read == null || description === undefined ? null : (
            <p className="m-0 text-ui text-muted-foreground">{description(read)}</p>
          )}
        </div>
        <DepthPicker options={options} selected={selected} onPick={setPicked} />
        <DepthFigures
          status={counted.isError ? "unavailable" : (counted.data?.status ?? "counting")}
          selected={selected}
        />
        <p className="m-0 text-ui leading-copy text-muted-foreground">{t("readDepth.note")}</p>
        {start.isError ? (
          <p role="alert" className="m-0 text-ui text-destructive">
            {t("scan.line.actionFailed")}
          </p>
        ) : null}
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            {t("connect.cancel")}
          </Button>
          <Button
            // Before the first answer the choice is still open: the usual depth.
            disabled={start.isPending || selected === undefined}
            onClick={() => selected && start.mutate(selected.depth)}
          >
            {action}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
