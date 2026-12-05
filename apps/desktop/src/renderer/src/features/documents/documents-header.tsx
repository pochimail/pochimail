import { Button } from "@pochimail/ui/components/button";
import { PochiPresence } from "@pochimail/ui/components/pochi-presence";
import { Skeleton } from "@pochimail/ui/components/skeleton";
import type { T } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { PageHeading } from "../../lib/screen-heading.tsx";
import { saysText } from "./documents-copy.ts";
import type { Action, Kinds, Pochi, summaryOf } from "./documents-view.ts";

/** What the one action does, by name: the page decides, the header only places the button. */
export type ActionHandlers = Readonly<Record<Exclude<Action, "none">, () => void>>;

const actionText = (t: T, action: Exclude<Action, "none">, unsaved: number) => {
  if (action === "save") return t("documents.save", { count: unsaved });
  return t(action === "choose-folder" ? "documents.folder.choose" : "documents.retry");
};

/** The top of the screen: the title and what was found, the default folder with Change, and Pochi's one sentence with its one action. */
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
            <p className="m-0 flex flex-wrap items-baseline gap-x-2 text-ui text-muted-foreground">
              {found.fallback === null
                ? t("documents.default.none")
                : t("documents.default.to", { folder: found.fallback })}
              <Button
                variant="link"
                size="sm"
                className="h-auto min-h-0 p-0"
                disabled={busy}
                onClick={onChangeDefault}
              >
                {t("documents.change")}
              </Button>
            </p>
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
