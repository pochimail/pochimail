import { cn } from "@pochimail/ui/lib/utils";
import type { ComponentProps } from "react";

const TOP = {
  overview: "pt-5.5",
  cleanup: "pt-8",
  documents: "pt-4",
  connections: "pt-3.5",
  activity: "pt-8",
  settings: "pt-5",
} as const;

type PageBodyProps = ComponentProps<"div"> & { page: keyof typeof TOP };

export function PageBody({ page, className, ...props }: PageBodyProps) {
  return (
    <div
      className={cn(
        "mx-auto flex w-full min-w-0 max-w-page flex-col gap-6 px-5 pb-5.5 @tablet:px-10 @tablet:pb-7.5",
        TOP[page],
        className,
      )}
      {...props}
    />
  );
}
