import { Button } from "@pochimail/ui/components/button";
import { PochiPresence } from "@pochimail/ui/components/pochi-presence";
import { Skeleton } from "@pochimail/ui/components/skeleton";
import type { T } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { ChevronRightIcon, FolderIcon } from "lucide-react";
import { Fragment } from "react";
import { PageHeading } from "#renderer/lib/screen-heading.tsx";
import { folderTrail, saysText } from "./documents-copy.ts";
import type { Action, Kinds, Pochi, summaryOf } from "./documents-view.ts";

/** What the one action does, by name: the page decides, the header only places the button. */
export type ActionHandlers = Readonly<Record<Exclude<Action, "none">, () => void>>;

const actionText = (t: T, action: Exclude<Action, "none">, unsaved: number) => {
  if (action === "save") return t("documents.save", { count: unsaved });
  return t(action === "choose-folder" ? "documents.folder.choose" : "documents.retry");
};

/** Where files go: the folder's last two names as a path, the whole path on hover, and Choose folder…. */
function FolderControl({
  folder,
  busy,
  onChoose,
  t,
}: {
  readonly folder: string | null;
  readonly busy: boolean;
  readonly onChoose: () => void;
  readonly t: T;
}) {
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border px-3 py-2 text-ui">
      <span className="text-muted-foreground">
        {folder === null ? t("documents.default.none") : t("documents.default.to")}
      </span>
      {folder !== null && (
        <span title={folder} className="flex min-w-0 items-center gap-1.5">
          <FolderIcon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
          {folderTrail(folder).map((name, index) => (
            <Fragment key={`${index}-${name}`}>
              {index > 0 && (
                <ChevronRightIcon aria-hidden="true" className="size-3.5 shrink-0 text-ink-3" />
              )}
              <span className="max-w-40 truncate rounded-md bg-muted px-2 py-0.5">{name}</span>
            </Fragment>
          ))}
        </span>
      )}
      <Button variant="secondary" size="sm" disabled={busy} onClick={onChoose}>
        {t("documents.default.pick")}
      </Button>
    </div>
  );
}

/** The top of the screen: the title and what was found, where files go, and Pochi's one sentence with its one action. */
export function DocumentsHeader({
  found,
  summary,
  pochi,
  busy,
  on,
  onChangeDefault,
  t,
}: {
  readonly found: Kinds | undefined;
  readonly summary: ReturnType<typeof summaryOf> | undefined;
  readonly pochi: Pochi;
  readonly busy: boolean;
  readonly on: ActionHandlers;
  readonly onChangeDefault: () => void;
  readonly t: T;
}) {
  const notes =
    summary === undefined || summary.count === 0
      ? []
      : [
          t("documents.found", { count: summary.count }),
          ...(summary.unread > 0 ? [t("documents.unread", { count: summary.unread })] : []),
        ];
  const action = pochi.action === "none" ? undefined : pochi.action;
  return (
    <>
      <PageHeading
        title={t("documents.title")}
        note={notes.length === 0 ? undefined : notes.join(" · ")}
        actions={
          found === undefined ? undefined : (
            <FolderControl folder={found.fallback} busy={busy} onChoose={onChangeDefault} t={t} />
          )
        }
      />
      <section className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <PochiPresence state={pochi.state} size="sm" />
        {pochi.says.kind === "loading" ? (
          <Skeleton role="status" aria-label={t("documents.loading")} className="h-6 flex-1" />
        ) : (
          <p role="status" className="m-0 min-w-0 flex-1 text-body text-balance">
            {saysText(t, pochi.says)}
          </p>
        )}
        {action !== undefined && (
          <Button disabled={busy} onClick={on[action]}>
            {actionText(t, action, summary?.unsaved ?? 0)}
          </Button>
        )}
      </section>
    </>
  );
}
