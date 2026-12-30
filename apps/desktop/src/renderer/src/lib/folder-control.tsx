import { Button } from "@pochimail/ui/components/button";
import { Icon } from "@pochimail/ui/components/icon";
import { type T, useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { cn } from "@pochimail/ui/lib/utils";
import { Fragment, type ReactNode } from "react";

export function shortFolder(path: string): string {
  const names = path.split(/[\\/]/u);
  while (names.at(-1) === "") names.pop();
  const isShare = names[0] === "" && names[1] === "";
  const start = isShare
    ? 3
    : names.findIndex((name) => name !== "" && name !== "~" && !/^[a-z]:$/iu.test(name));
  if (start < 0 || names.length - start <= 2) return path;
  const separator = path.includes("\\") ? "\\" : "/";
  return [...names.slice(0, start + 1), "…", names.at(-1)].join(separator);
}

export function FolderText({
  path,
  say,
}: {
  readonly path: string;
  readonly say: (folder: string) => string;
}) {
  const short = shortFolder(path);
  if (short === path) return <span title={path}>{say(path)}</span>;
  return (
    <span title={path}>
      <span aria-hidden="true">{say(short)}</span>
      <span className="sr-only">{say(path)}</span>
    </span>
  );
}

export function FolderLine({ path }: { readonly path: string }) {
  const short = shortFolder(path);
  const trimmed = short.replace(/[\\/]+$/u, "");
  const cut = Math.max(trimmed.lastIndexOf("/"), trimmed.lastIndexOf("\\"), 0);
  return (
    <span title={path} className="flex min-w-0">
      <span aria-hidden="true" className="truncate">
        {short.slice(0, cut)}
      </span>
      <span aria-hidden="true" className="max-w-full shrink-0 truncate">
        {short.slice(cut)}
      </span>
      <span className="sr-only">{path}</span>
    </span>
  );
}

export const folderLabel = (folder: string | null, t: T): string =>
  folder === null ? t("documents.default.none") : t("documents.default.to");

export type FolderProps = {
  readonly folder: string | null;
  readonly failed: boolean;
  readonly busy: boolean;
  readonly onChoose: () => void;
};

export function FolderPath({ folder }: { readonly folder: string }) {
  const names = shortFolder(folder)
    .split(/[\\/]/u)
    .filter((name) => name !== "" && name !== "~");
  return (
    <span title={folder} className="flex min-w-0 items-center gap-1.5">
      <Icon name="folder" className="size-4 text-muted-foreground" />
      <span className="sr-only">{folder}</span>
      <span aria-hidden="true" className="flex min-w-0 items-center gap-1.5">
        {names.map((name, index) => (
          <Fragment key={`${index}-${name}`}>
            {index > 0 && <Icon name="chev" className="size-3.5 text-ink-3" />}
            <span className="min-w-0 max-w-56 truncate rounded-md bg-muted px-2 py-0.5">
              {name}
            </span>
          </Fragment>
        ))}
      </span>
    </span>
  );
}

export function FolderTrail({ folder, failed, busy, onChoose }: FolderProps) {
  const t = useT();
  return (
    <>
      {folder !== null && <FolderPath folder={folder} />}
      <Button variant="secondary" size="sm" disabled={busy} onClick={onChoose}>
        {failed ? t("documents.default.again") : t("documents.default.pick")}
      </Button>
    </>
  );
}

export function FolderControl({
  children,
  ...props
}: FolderProps & { readonly children?: ReactNode }) {
  const t = useT();
  return (
    <div
      className={cn(
        "flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2 self-end rounded-xl border px-3 py-2 text-ui @max-compact:self-stretch",
        (props.failed || props.folder === null) && "border-dashed border-ink-3",
      )}
    >
      <span className="text-muted-foreground">{children ?? folderLabel(props.folder, t)}</span>
      <FolderTrail {...props} />
    </div>
  );
}
