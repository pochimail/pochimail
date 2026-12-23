import { cn } from "@pochimail/ui/lib/utils";
import type { ComponentProps, ReactNode } from "react";

export function SettingsColumns({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      className={cn(
        "group/settings grid grid-cols-[minmax(0,1fr)] gap-10 @tablet:grid-cols-[12.5rem_minmax(0,1fr)]",
        className,
      )}
      {...props}
    />
  );
}

export function SettingsNav({ className, children, ...props }: ComponentProps<"nav">) {
  return (
    <nav className={cn("sticky top-6 hidden self-start @tablet:block", className)} {...props}>
      <ul className="m-0 flex list-none flex-col gap-0.5 p-0">{children}</ul>
    </nav>
  );
}

export function SettingsNavItem({
  target,
  className,
  children,
}: {
  target: string;
  className?: string;
  children: ReactNode;
}) {
  const go = () => {
    const heading = document.getElementById(target);
    heading?.scrollIntoView({ block: "start" });
    heading?.focus({ preventScroll: true });
  };
  return (
    <li className={className}>
      <button
        type="button"
        onClick={go}
        className="flex h-8 w-full cursor-pointer items-center gap-2.5 rounded-lg px-2.5 text-left text-ui text-foreground transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-muted-foreground"
      >
        {children}
      </button>
    </li>
  );
}
