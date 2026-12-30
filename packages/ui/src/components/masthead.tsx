import { SCENES } from "@pochimail/ui/illustrations/scenes";
import type { Universe } from "@pochimail/ui/illustrations/tones";
import { cn } from "@pochimail/ui/lib/utils";
import type * as React from "react";

const DECKLE = Array.from(
  { length: 1200 / 14 + 1 },
  (_, i) => `L${i * 14},${(5 + ((i * 37) % 7) * 0.8).toFixed(1)}`,
).join(" ");

/* The torn paper edge where a coloured band meets the page under it. */
function Deckle({ className }: { className: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 1200 14"
      preserveAspectRatio="none"
      className={cn(
        "block h-3.5 w-full text-card drop-shadow-[0_-2px_2px_color-mix(in_srgb,var(--foreground)_8%,transparent)]",
        className,
      )}
    >
      <path d={`M0,14 L0,7 ${DECKLE} L1200,14 Z`} fill="currentColor" />
    </svg>
  );
}

const SIZES = {
  page: {
    ground:
      "absolute inset-x-0 bottom-0 -z-10 h-3.25 bg-(--u-far) group-has-[[data-slot=masthead-say]]/masthead:h-5 @max-strip/masthead:hidden",
    scene:
      "absolute right-0 bottom-0 -z-10 h-32 w-135 max-w-[62%] group-has-[[data-slot=masthead-say]]/masthead:h-49 @max-scene/masthead:max-w-[46%] @max-strip/masthead:top-0 @max-strip/masthead:bottom-auto @max-strip/masthead:left-0 @max-strip/masthead:h-18 @max-strip/masthead:w-full @max-strip/masthead:max-w-none group-has-[[data-slot=masthead-say]]/masthead:@max-strip/masthead:h-26 [@media(max-height:620px)]:@max-strip/masthead:hidden",
    drawing:
      "absolute right-0 bottom-0 h-full w-auto max-w-none @max-scene/masthead:[&_[data-far]]:hidden @max-strip/masthead:[&_[data-far]]:inline",
    strip: "absolute inset-x-0 bottom-0 -z-10 hidden h-2.75 bg-(--u-far) @max-strip/masthead:block",
    body: "min-h-32 max-w-[min(640px,calc(100%-400px))] group-has-[[data-slot=masthead-say]]/masthead:min-h-49 @max-scene/masthead:max-w-[calc(100%-200px)] @max-strip/masthead:min-h-0 @max-strip/masthead:pt-21 group-has-[[data-slot=masthead-say]]/masthead:@max-strip/masthead:pt-29 @max-strip/masthead:[@media(max-height:620px)]:pt-6 group-has-[[data-slot=masthead-say]]/masthead:@max-strip/masthead:[@media(max-height:620px)]:pt-6",
  },
  gate: {
    ground:
      "absolute inset-x-0 bottom-0 -z-10 h-5 bg-(--u-far) @max-tablet/masthead:hidden @min-tablet/masthead:[@media(min-height:820px)]:h-7.5",
    scene:
      "absolute right-0 bottom-0 -z-10 h-49 w-190 max-w-[62%] @max-scene/masthead:max-w-[46%] @max-tablet/masthead:top-0 @max-tablet/masthead:bottom-auto @max-tablet/masthead:left-0 @max-tablet/masthead:h-35 @max-tablet/masthead:w-full @max-tablet/masthead:max-w-none @min-tablet/masthead:[@media(min-height:820px)]:h-75",
    drawing:
      "absolute right-0 bottom-0 h-full w-auto max-w-none @max-scene/masthead:[&_[data-far]]:hidden @max-tablet/masthead:[&_[data-far]]:inline",
    strip:
      "absolute inset-x-0 bottom-0 -z-10 hidden h-2.75 bg-(--u-far) @max-tablet/masthead:block",
    body: "min-h-49 max-w-[min(720px,calc(100%-480px))] @max-scene/masthead:max-w-[52%] @max-tablet/masthead:min-h-0 @max-tablet/masthead:max-w-none @max-tablet/masthead:px-5 @max-tablet/masthead:pt-38 @min-tablet/masthead:[@media(min-height:820px)]:min-h-80 @min-tablet/masthead:[@media(min-height:820px)]:pt-11",
  },
} as const;

const SHORT_GATE = {
  ...SIZES.gate,
  scene: cn(SIZES.gate.scene, "[@media(max-height:620px)]:@max-tablet/masthead:hidden"),
  body: cn(SIZES.gate.body, "@max-tablet/masthead:[@media(max-height:620px)]:py-6"),
};

const LOOKS = { ...SIZES, gateShort: SHORT_GATE };

type MastheadSize = keyof typeof LOOKS;

function Scene({ universe, size }: { universe: Universe; size: MastheadSize }) {
  const Drawing = SCENES[universe];
  const look = LOOKS[size];
  return (
    <div aria-hidden className="forced-colors:hidden">
      <div className={look.ground} />
      <div className="absolute inset-0 -z-10 mx-auto max-w-page">
        <div className={look.scene}>
          <Drawing className={look.drawing} />
          <div className={look.strip} />
        </div>
      </div>
      <Deckle className="absolute inset-x-0 -bottom-px" />
    </div>
  );
}

type MastheadProps = React.ComponentProps<"header"> & {
  universe: Universe;
  size?: MastheadSize;
};

function Masthead({ universe, size = "page", className, children, ...props }: MastheadProps) {
  return (
    <header
      data-slot="masthead"
      data-u={universe}
      data-size={size}
      className={cn(
        "group/masthead @container/masthead relative isolate overflow-hidden bg-(--u-wall) text-foreground forced-colors:bg-[Canvas]",
        className,
      )}
      {...props}
    >
      <Scene universe={universe} size={size} />
      <div className="mx-auto w-full max-w-page">
        <div
          className={cn(
            "relative flex max-w-160 flex-col px-10 pt-7 pb-8.5 @max-strip/masthead:max-w-none @max-strip/masthead:px-5 @max-strip/masthead:pb-7",
            LOOKS[size].body,
          )}
        >
          {children}
        </div>
      </div>
    </header>
  );
}

type MastheadHeaderProps = React.ComponentProps<"div">;

/** The title's line, with what sits beside it. */
function MastheadHeader({ className, ...props }: MastheadHeaderProps) {
  return (
    <div className={cn("flex flex-wrap items-baseline gap-x-3.5 gap-y-1", className)} {...props} />
  );
}

type MastheadTitleProps = React.ComponentProps<"h1">;

function MastheadTitle({ className, ...props }: MastheadTitleProps) {
  return (
    <h1
      data-slot="masthead-title"
      className={cn("m-0 min-w-0 text-title leading-heading text-balance break-words", className)}
      {...props}
    />
  );
}

type MastheadDescriptionProps = React.ComponentProps<"span">;

function MastheadDescription({ className, ...props }: MastheadDescriptionProps) {
  return (
    <span
      className={cn("min-w-0 text-ui break-words text-muted-foreground", className)}
      {...props}
    />
  );
}

type MastheadAsideProps = React.ComponentProps<"div">;

function MastheadAside({ className, ...props }: MastheadAsideProps) {
  return <div className={cn("ms-auto", className)} {...props} />;
}

type MastheadSayProps = React.ComponentProps<"div"> & {
  pochi: React.ReactNode;
  size?: "md" | "sm";
  lead?: React.ReactNode;
};

function MastheadSay({
  pochi,
  size = "md",
  lead,
  className,
  children,
  ...props
}: MastheadSayProps) {
  return (
    <div
      data-slot="masthead-say"
      className={cn("mt-4.5 flex items-end gap-4.5", className)}
      {...props}
    >
      <div className="-mb-1.5 shrink-0">{pochi}</div>
      <div className="min-w-0 pb-1">
        <p
          data-slot="masthead-sentence"
          className={cn(
            "m-0 font-display font-title text-pretty break-words",
            size === "md" ? "text-say leading-tight tracking-tight" : "text-say-sm",
          )}
        >
          {children}
        </p>
        {lead !== undefined && (
          <p className="m-0 mt-1.5 text-body break-words text-muted-foreground">{lead}</p>
        )}
      </div>
    </div>
  );
}

function MastheadActs({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="masthead-acts"
      className={cn("mt-3.5 flex flex-wrap items-center gap-x-3 gap-y-2 pl-20.5", className)}
      {...props}
    />
  );
}

export {
  Deckle,
  Masthead,
  MastheadActs,
  MastheadAside,
  type MastheadAsideProps,
  MastheadDescription,
  type MastheadDescriptionProps,
  MastheadHeader,
  type MastheadHeaderProps,
  type MastheadProps,
  MastheadSay,
  type MastheadSayProps,
  MastheadTitle,
  type MastheadTitleProps,
};
