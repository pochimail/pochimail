import { Button } from "@pochimail/ui/components/button";
import type { T } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { cn } from "@pochimail/ui/lib/utils";
import { ChevronRightIcon, FolderIcon } from "lucide-react";
import { Fragment, type ReactNode } from "react";

export const folderTrail = (path: string): string[] =>
  path
    .split(/[\\/]/u)
    .filter((name) => name !== "" && name !== "~")
    .slice(-2);

export function FolderTrail({ folder }: { readonly folder: string }) {
  return (
    <span title={folder} className="flex min-w-0 items-center gap-1.5">
      <FolderIcon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
      {folderTrail(folder).map((name, index) => (
        <Fragment key={`${index}-${name}`}>
          {index > 0 && (
            <ChevronRightIcon aria-hidden="true" className="size-3.5 shrink-0 text-ink-3" />
          )}
          <span className="min-w-0 max-w-40 truncate rounded-md bg-muted px-2 py-0.5">{name}</span>
        </Fragment>
      ))}
    </span>
  );
}

export function FolderControl({
  folder,
  failed,
  busy,
  onChoose,
  t,
  children,
}: {
  readonly folder: string | null;
  readonly failed: boolean;
  readonly busy: boolean;
  readonly onChoose: () => void;
  readonly t: T;
  readonly children?: ReactNode;
}) {
  return (
    <div
      className={cn(
        "flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2 self-end rounded-xl border px-3 py-2 text-ui @max-compact:self-stretch",
        (failed || folder === null) && "border-dashed border-ink-3",
      )}
    >
      <span className="text-muted-foreground">
        {children ?? (folder === null ? t("documents.default.none") : t("documents.default.to"))}
      </span>
      {folder !== null && <FolderTrail folder={folder} />}
      <Button variant="secondary" size="sm" disabled={busy} onClick={onChoose}>
        {failed ? t("documents.default.again") : t("documents.default.pick")}
      </Button>
    </div>
  );
}
