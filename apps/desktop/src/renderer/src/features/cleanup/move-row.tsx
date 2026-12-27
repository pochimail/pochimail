import { Icon, type IconName } from "@pochimail/ui/components/icon";
import { Skeleton } from "@pochimail/ui/components/skeleton";
import { type ActPattern, ActSwatch } from "@pochimail/ui/components/space-bar";
import { cn, ROW_ACTION } from "@pochimail/ui/lib/utils";
import type * as React from "react";

export function MoveRow({
  swatch,
  icon,
  className,
  children,
}: {
  readonly swatch?: ActPattern;
  readonly icon: IconName;
  readonly className?: string | undefined;
  readonly children: React.ReactNode;
}) {
  return (
    <li
      data-slot="move-row"
      className={cn(
        "relative grid grid-cols-[34px_minmax(0,1fr)_auto] items-center gap-x-3.5 gap-y-0.5 rounded-xl border px-4 py-3.5 has-[a,button:enabled]:shadow-(--lift) has-[a,button:enabled]:hover:bg-accent @tablet:grid-cols-[34px_minmax(0,1fr)_auto_auto]",
        className,
      )}
    >
      <span className="col-start-1 row-span-2 row-start-1 flex flex-col items-center gap-1.5">
        <span className="grid size-8.5 place-items-center rounded-md bg-ink-5 text-foreground [&_svg]:size-4">
          <Icon name={icon} />
        </span>
        {swatch !== undefined && <ActSwatch pattern={swatch} className="h-2.5 w-3.5 rounded-bar" />}
      </span>
      {children}
    </li>
  );
}

export function MoveSkeleton() {
  return (
    <li
      aria-hidden
      className="relative grid grid-cols-[34px_minmax(0,1fr)_auto] items-center gap-x-3.5 gap-y-2 rounded-xl border px-4 py-3.5 @tablet:grid-cols-[34px_minmax(0,1fr)_auto_auto]"
    >
      <Skeleton className="col-start-1 row-span-2 row-start-1 size-8.5" />
      <Skeleton className="col-start-2 row-start-1 h-3.5 w-3/5" />
      <Skeleton className="col-start-2 row-start-2 h-3 w-2/5" />
      <Skeleton className="col-start-3 row-span-2 row-start-1 hidden h-6 w-16 @tablet:block" />
      <Skeleton className="col-start-3 row-span-2 row-start-1 h-7.5 w-24 rounded-md @tablet:col-start-4" />
    </li>
  );
}

export function MoveTitle({ children }: { readonly children: React.ReactNode }) {
  return (
    <span data-slot="move-title" className="col-start-2 row-start-1 self-end text-body break-words">
      {children}
    </span>
  );
}

export function MoveDetail({ children }: { readonly children: React.ReactNode }) {
  return (
    <span className="col-start-2 row-start-2 self-start text-caption break-words text-muted-foreground">
      {children}
    </span>
  );
}

export function MoveFigure({
  value,
  children,
}: {
  readonly value: string;
  readonly children: React.ReactNode;
}) {
  return (
    <span className="col-start-3 row-span-2 row-start-1 hidden flex-col items-end @tablet:flex">
      <span className="font-display text-title-sm leading-none tabular-nums">{value}</span>
      <span className="text-caption text-muted-foreground">{children}</span>
    </span>
  );
}

export const waitingMoveClass = "border-dashed border-ink-3 has-[a,button:enabled]:shadow-none";

export const moveActionClass = (suggested: boolean) =>
  cn(
    "col-start-3 row-span-2 row-start-1 flex items-center gap-1 justify-self-end text-ui font-semibold after:rounded-xl disabled:font-medium disabled:text-muted-foreground @tablet:col-start-4",
    suggested && "text-pick-ink",
    ROW_ACTION,
  );
