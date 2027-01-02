import { cn } from "@pochimail/ui/lib/utils";
import type { ComponentProps, ReactNode } from "react";
import { SectionHeader, SectionTitle } from "./screen-heading.tsx";
import { SETTINGS_ROW } from "./settings-row.ts";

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
      <SectionHeader className="items-center gap-y-2">
        <SectionTitle id={id} tabIndex={-1} className="scroll-mt-4 outline-none">
          {title}
        </SectionTitle>
        {action}
      </SectionHeader>
      <ul className="m-0 mt-1.5 list-none p-0">{children}</ul>
    </section>
  );
}

export function SettingsRow({ className, ...props }: ComponentProps<"li">) {
  return <li className={cn(SETTINGS_ROW, className)} {...props} />;
}

export function SettingsLabel({ className, ...props }: ComponentProps<"span">) {
  return <span className={cn("min-w-48 flex-1 text-body font-medium", className)} {...props} />;
}
