import { buttonVariants } from "@pochimail/ui/components/button";
import { ActSwatch, type SpaceSegment } from "@pochimail/ui/components/space-bar";
import { cn } from "@pochimail/ui/lib/utils";
import type { LucideIcon } from "lucide-react";
import type * as React from "react";

export function MoveRow({
  edge,
  icon: Icon,
  title,
  detail,
  dashed = false,
  children,
}: {
  readonly edge: SpaceSegment["pattern"];
  readonly icon: LucideIcon;
  readonly title: string;
  readonly detail: string;
  readonly dashed?: boolean;
  readonly children: React.ReactNode;
}) {
  return (
    <li
      data-slot="move-row"
      className={cn(
        "relative grid cursor-pointer grid-cols-[34px_minmax(0,1fr)_auto] items-center gap-x-3.5 overflow-hidden rounded-xl border py-3.5 pr-4 pl-5 transition-colors duration-(--duration-press) focus-within:ring-2 focus-within:ring-ring hover:bg-accent @tablet:grid-cols-[34px_minmax(0,1fr)_auto_auto]",
        dashed && "border-dashed border-ink-3",
      )}
    >
      <ActSwatch pattern={edge} className="absolute inset-y-0 left-0 h-full w-1.5" />
      <span className="grid size-8.5 place-items-center rounded-md bg-ink-5 text-foreground [&_svg]:size-4">
        <Icon aria-hidden />
      </span>
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className="text-body break-words">{title}</span>
        <span className="text-caption break-words text-muted-foreground">{detail}</span>
      </span>
      {children}
    </li>
  );
}

export function MoveFigure({ value, unit }: { readonly value: string; readonly unit: string }) {
  return (
    <span className="hidden flex-col items-end @tablet:flex">
      <span className="font-display text-title-sm leading-none tabular-nums">{value}</span>
      <span className="text-caption text-muted-foreground">{unit}</span>
    </span>
  );
}

export const moveActionClass = (suggested: boolean) =>
  cn(
    buttonVariants({ variant: suggested ? "pick" : "secondary", size: "sm" }),
    !suggested && "bg-card",
    "focus-visible:ring-0 focus-visible:ring-offset-0 after:absolute after:inset-0 after:content-['']",
  );
