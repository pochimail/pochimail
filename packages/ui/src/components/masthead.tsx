import { SCENES } from "@pochimail/ui/illustrations/scenes";
import type { Universe } from "@pochimail/ui/illustrations/tones";
import { cn } from "@pochimail/ui/lib/utils";
import * as React from "react";

const ScenesContext = React.createContext(true);

function ScenesProvider({ scenes, children }: { scenes: boolean; children: React.ReactNode }) {
  return <ScenesContext value={scenes}>{children}</ScenesContext>;
}

const DECKLE = Array.from(
  { length: 1200 / 14 + 1 },
  (_, i) => `L${i * 14},${(5 + ((i * 37) % 7) * 0.8).toFixed(1)}`,
).join(" ");

function Scene({ u }: { u: Universe }) {
  const Drawing = SCENES[u];
  return (
    <div aria-hidden className="forced-colors:hidden">
      <div className="absolute inset-x-0 bottom-0 -z-10 h-3.25 bg-(--u-far) group-has-[[data-slot=masthead-say]]/masthead:h-5 @max-strip/masthead:hidden" />
      <div className="absolute right-0 bottom-0 -z-10 h-32 w-135 max-w-[62%] group-has-[[data-slot=masthead-say]]/masthead:h-49 @max-scene/masthead:max-w-[46%] @max-strip/masthead:top-0 @max-strip/masthead:bottom-auto @max-strip/masthead:left-0 @max-strip/masthead:h-18 @max-strip/masthead:w-full @max-strip/masthead:max-w-none group-has-[[data-slot=masthead-say]]/masthead:@max-strip/masthead:h-26">
        <Drawing className="absolute right-0 bottom-0 h-full w-auto max-w-none @max-scene/masthead:[&_[data-far]]:hidden @max-strip/masthead:[&_[data-far]]:inline" />
        <div className="absolute inset-x-0 bottom-0 -z-10 hidden h-2.75 bg-(--u-far) @max-strip/masthead:block" />
      </div>
      <svg
        aria-hidden="true"
        viewBox="0 0 1200 14"
        preserveAspectRatio="none"
        className="absolute inset-x-0 -bottom-px block h-3.5 w-full text-card drop-shadow-[0_-2px_2px_color-mix(in_srgb,var(--foreground)_8%,transparent)]"
      >
        <path d={`M0,14 L0,7 ${DECKLE} L1200,14 Z`} fill="currentColor" />
      </svg>
    </div>
  );
}

type MastheadProps = React.ComponentProps<"header"> & { u: Universe };

function Masthead({ u, className, children, ...props }: MastheadProps) {
  const scenes = React.useContext(ScenesContext);
  return (
    <header
      data-slot="masthead"
      data-u={u}
      data-scene={scenes ? "" : undefined}
      className={cn(
        "group/masthead @container/masthead relative isolate overflow-hidden bg-card text-foreground data-scene:bg-(--u-wall) forced-colors:bg-[Canvas]",
        className,
      )}
      {...props}
    >
      {scenes ? <Scene u={u} /> : null}
      <div
        className={cn(
          "relative flex max-w-160 flex-col px-10 pt-7 pb-8.5 @max-strip/masthead:max-w-none @max-strip/masthead:px-5 @max-strip/masthead:pb-7",
          scenes &&
            "min-h-32 max-w-[min(640px,calc(100%-400px))] group-has-[[data-slot=masthead-say]]/masthead:min-h-49 @max-scene/masthead:max-w-[calc(100%-200px)] @max-strip/masthead:min-h-0 @max-strip/masthead:pt-21 group-has-[[data-slot=masthead-say]]/masthead:@max-strip/masthead:pt-29",
        )}
      >
        {children}
      </div>
    </header>
  );
}

function MastheadTitle({ className, ...props }: React.ComponentProps<"h1">) {
  return (
    <h1
      data-slot="masthead-title"
      className={cn("m-0 text-title leading-heading text-balance break-words", className)}
      {...props}
    />
  );
}

type MastheadSayProps = React.ComponentProps<"div"> & { pochi: React.ReactNode };

function MastheadSay({ pochi, className, children, ...props }: MastheadSayProps) {
  return (
    <div
      data-slot="masthead-say"
      className={cn("mt-4.5 flex items-end gap-4.5", className)}
      {...props}
    >
      <div className="-mb-1.5 shrink-0">{pochi}</div>
      <p className="m-0 min-w-0 pb-1 font-display text-say leading-tight font-title tracking-tight text-pretty break-words">
        {children}
      </p>
    </div>
  );
}

export {
  Masthead,
  type MastheadProps,
  MastheadSay,
  type MastheadSayProps,
  MastheadTitle,
  ScenesProvider,
};
