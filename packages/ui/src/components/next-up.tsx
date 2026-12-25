import { Icon } from "@pochimail/ui/components/icon";
import { ObjectIcon, type ObjectName } from "@pochimail/ui/illustrations/object-icon";
import { cn } from "@pochimail/ui/lib/utils";
import * as React from "react";

type NextUpProps = Omit<React.ComponentProps<"section">, "title"> & { title: React.ReactNode };

function NextUp({ title, className, children, ...props }: NextUpProps) {
  const titleId = React.useId();
  return (
    <section
      data-slot="next-up"
      aria-labelledby={titleId}
      className={cn("hidden border-t pt-3.5 has-[li]:block", className)}
      {...props}
    >
      <h2
        id={titleId}
        className="m-0 text-overline font-semibold tracking-overline text-muted-foreground uppercase"
      >
        {title}
      </h2>
      <ol className="m-0 mt-2.5 grid list-none grid-cols-[repeat(auto-fit,minmax(min(100%,200px),1fr))] gap-x-5.5 gap-y-3.5 p-0">
        {children}
      </ol>
    </section>
  );
}

type NextUpStepProps = Omit<React.ComponentProps<"li">, "title"> & {
  object: ObjectName;
  state?: "done" | "now" | undefined;
  title: React.ReactNode;
  description?: React.ReactNode;
};

function NextUpStep({ object, state, title, description, className, ...props }: NextUpStepProps) {
  return (
    <li
      data-slot="next-up-step"
      data-state={state}
      aria-current={state === "now" ? "step" : undefined}
      className={cn("group grid grid-cols-[52px_minmax(0,1fr)] items-center gap-3", className)}
      {...props}
    >
      <ObjectIcon
        name={object}
        className="w-13 opacity-72 group-data-[state]:opacity-100 forced-colors:hidden"
      />
      <div className="min-w-0 break-words">
        <p className="m-0 flex flex-wrap items-center gap-1 text-ui font-semibold">
          {state === "done" ? (
            <span className="flex min-w-0 items-center gap-1">
              <Icon name="check" className="text-pick-ink" />
              {title}
            </span>
          ) : (
            title
          )}
        </p>
        {description === undefined ? null : (
          <p className="m-0 text-caption text-muted-foreground">{description}</p>
        )}
      </div>
    </li>
  );
}

function NextUpNow({ className, ...props }: React.ComponentProps<"span">) {
  return (
    <span
      data-slot="next-up-now"
      className={cn(
        "ml-1 rounded-full bg-pick-soft px-1.75 text-overline font-semibold text-pick-ink",
        className,
      )}
      {...props}
    />
  );
}

export { NextUp, NextUpNow, type NextUpProps, NextUpStep, type NextUpStepProps };
