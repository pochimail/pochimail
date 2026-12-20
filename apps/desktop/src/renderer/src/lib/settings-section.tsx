import { cn } from "@pochimail/ui/lib/utils";
import type { ReactNode } from "react";
import { SECTION_TITLE_CLASS } from "./screen-heading.tsx";

export function SettingsSection({
  id,
  title,
  action,
  children,
}: {
  id: string;
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section
      aria-labelledby={id}
      className="flex flex-col border-t border-border py-4.5 first:border-t-0 first:pt-0"
    >
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <h2 id={id} tabIndex={-1} className={cn("scroll-mt-4 outline-none", SECTION_TITLE_CLASS)}>
          {title}
        </h2>
        {action}
      </div>
      <ul className="m-0 mt-1.5 list-none p-0">{children}</ul>
    </section>
  );
}
