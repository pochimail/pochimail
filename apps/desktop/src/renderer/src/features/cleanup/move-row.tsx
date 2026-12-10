import { buttonVariants } from "@pochimail/ui/components/button";
import { ActSwatch, type SpaceSegment } from "@pochimail/ui/components/space-bar";
import { cn } from "@pochimail/ui/lib/utils";
import type { LucideIcon } from "lucide-react";
import type * as React from "react";

export function MoveRow({
  edge,
  icon: Icon,
  className,
  children,
}: {
  readonly edge: SpaceSegment["pattern"];
  readonly icon: LucideIcon;
  readonly className?: string;
  readonly children: React.ReactNode;
}) {
  return (
    <li
      data-slot="move-row"
      className={cn(
        "relative grid cursor-pointer grid-cols-[34px_minmax(0,1fr)_auto] items-center gap-x-3.5 gap-y-0.5 overflow-hidden rounded-xl border py-3.5 pr-4 pl-5 transition-colors duration-(--duration-press) focus-within:ring-2 focus-within:ring-ring hover:bg-accent @tablet:grid-cols-[34px_minmax(0,1fr)_auto_auto]",
        className,
      )}
    >
      <ActSwatch pattern={edge} className="absolute inset-y-0 left-0 h-full w-1.5" />
      <span className="col-start-1 row-span-2 row-start-1 grid size-8.5 place-items-center rounded-md bg-ink-5 text-foreground [&_svg]:size-4">
        <Icon aria-hidden />
      </span>
      {children}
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

export const moveActionClass = (suggested: boolean) =>
  cn(
    buttonVariants({ variant: suggested ? "pick" : "secondary", size: "sm" }),
    !suggested && "bg-card",
    "col-start-3 row-span-2 row-start-1 @tablet:col-start-4 active:scale-none motion-reduce:active:scale-none focus-visible:ring-0 focus-visible:ring-offset-0 after:absolute after:inset-0 after:content-['']",
  );
