import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@pochimail/ui/components/tooltip";
import { cn } from "@pochimail/ui/lib/utils";
import { cva, type VariantProps } from "class-variance-authority";
import { Slot } from "radix-ui";
import * as React from "react";
import { PageLayer, PageLayerProvider } from "./page-layer";

const SIDEBAR_BREAKPOINTS = { full: 960, rail: 760, tabs: 560 } as const;

type SidebarLayoutMode = "full" | "rail" | "compact" | "tabs";

const sidebarLayoutFor = (width: number): SidebarLayoutMode =>
  width >= SIDEBAR_BREAKPOINTS.full
    ? "full"
    : width >= SIDEBAR_BREAKPOINTS.rail
      ? "rail"
      : width >= SIDEBAR_BREAKPOINTS.tabs
        ? "compact"
        : "tabs";

export const SidebarLayoutContext = React.createContext<SidebarLayoutMode>("full");

function SidebarProvider({ className, ...props }: React.ComponentProps<"div">) {
  const ref = React.useRef<HTMLDivElement>(null);
  const [mode, setMode] = React.useState<SidebarLayoutMode>("full");
  React.useEffect(() => {
    const node = ref.current;
    if (node === null || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry !== undefined) setMode(sidebarLayoutFor(entry.contentRect.width));
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return (
    <SidebarLayoutContext.Provider value={mode}>
      <TooltipProvider delayDuration={300}>
        <PageLayerProvider>
          <div
            ref={ref}
            data-slot="sidebar-provider"
            data-layout={mode}
            className={cn("@container h-full min-h-0 w-full", className)}
            {...props}
          />
        </PageLayerProvider>
      </TooltipProvider>
    </SidebarLayoutContext.Provider>
  );
}

function SidebarLayout({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="sidebar-layout"
      className={cn(
        "grid h-full min-h-0 grid-cols-[4rem_minmax(0,1fr)] bg-background text-foreground @min-desktop:grid-cols-[16rem_minmax(0,1fr)] @max-phone:grid-cols-[minmax(0,1fr)] @max-phone:grid-rows-[auto_minmax(0,1fr)_auto]",
        className,
      )}
      {...props}
    />
  );
}

function Sidebar({ className, ...props }: React.ComponentProps<"aside">) {
  return (
    <aside
      data-slot="sidebar"
      className={cn(
        "flex min-h-0 flex-col bg-sidebar text-sidebar-foreground @max-phone:contents",
        className,
      )}
      {...props}
    />
  );
}

function SidebarHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="sidebar-header"
      className={cn(
        "flex flex-col gap-3 p-3 @max-desktop:px-2.5 @max-phone:row-start-1 @max-phone:flex-row @max-phone:items-center @max-phone:justify-between @max-phone:border-b @max-phone:border-border @max-phone:bg-sidebar",
        className,
      )}
      {...props}
    />
  );
}

function SidebarBrand({ className, ...props }: React.ComponentProps<"span">) {
  return (
    <span
      data-slot="sidebar-brand"
      className={cn(
        "flex items-center gap-2.5 px-2 font-semibold text-body @max-desktop:justify-center @max-desktop:px-0",
        className,
      )}
      {...props}
    />
  );
}

function SidebarContent({ className, ...props }: React.ComponentProps<"nav">) {
  return (
    <nav
      data-slot="sidebar-content"
      className={cn(
        "flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-3 py-2 @max-desktop:px-2.5 @min-desktop:[@media(max-height:45rem)]:gap-2 @max-phone:row-start-3 @max-phone:flex-none @max-phone:flex-row @max-phone:items-stretch @max-phone:justify-around @max-phone:gap-0 @max-phone:overflow-visible @max-phone:border-t @max-phone:border-border @max-phone:bg-sidebar @max-phone:p-1",
        className,
      )}
      {...props}
    />
  );
}

function SidebarFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div data-slot="sidebar-footer" className={cn("p-3 @max-phone:hidden", className)} {...props} />
  );
}

function SidebarGroup({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="sidebar-group"
      className={cn("flex flex-col gap-1 @max-phone:contents", className)}
      {...props}
    />
  );
}

function SidebarGroupLabel({ className, ...props }: React.ComponentProps<"h2">) {
  return (
    <h2
      data-slot="sidebar-group-label"
      className={cn(
        "px-2 pt-1 pb-1 @min-desktop:[@media(max-height:45rem)]:pt-0 font-semibold text-overline text-muted-foreground uppercase tracking-overline @max-desktop:hidden",
        className,
      )}
      {...props}
    />
  );
}

function SidebarMenu({ className, ...props }: React.ComponentProps<"ul">) {
  return (
    <ul
      data-slot="sidebar-menu"
      className={cn("m-0 flex list-none flex-col gap-0.5 p-0 @max-phone:contents", className)}
      {...props}
    />
  );
}

const sidebarMenuItemVariants = cva("list-none @max-phone:flex-1", {
  variants: {
    reach: {
      always: "",
      wide: "@max-desktop:hidden",
    },
  },
  defaultVariants: { reach: "always" },
});

function SidebarMenuItem({
  className,
  reach,
  ...props
}: React.ComponentProps<"li"> & VariantProps<typeof sidebarMenuItemVariants>) {
  return (
    <li
      data-slot="sidebar-menu-item"
      className={cn(sidebarMenuItemVariants({ reach }), className)}
      {...props}
    />
  );
}

const sidebarMenuButtonVariants = cva(
  "flex min-h-9 @min-desktop:[@media(max-height:45rem)]:min-h-8 w-full items-center gap-2.5 rounded-md px-2.5 text-start text-ui outline-hidden transition-[background-color,box-shadow] duration-(--duration-press) hover:bg-card/60 focus-visible:ring-[3px] focus-visible:ring-ring/50 aria-[current=page]:bg-card aria-[current=page]:font-semibold aria-[current=page]:shadow-(--paper-shadow) aria-disabled:opacity-60 aria-disabled:hover:bg-transparent [&_svg]:size-4.5 [&_svg]:shrink-0 [&_svg]:text-muted-foreground aria-[current=page]:[&_svg]:text-foreground @max-desktop:justify-center @max-phone:min-h-12 @max-phone:flex-col @max-phone:justify-center @max-phone:gap-0.5 @max-phone:px-1 @max-phone:text-overline",
  {
    variants: {
      tone: {
        default: "text-sidebar-foreground",
        muted: "text-muted-foreground",
      },
    },
    defaultVariants: { tone: "default" },
  },
);

type SidebarMenuButtonProps = React.ComponentProps<"a"> &
  VariantProps<typeof sidebarMenuButtonVariants> & {
    asChild?: boolean;
    isActive?: boolean;
    tooltip?: string;
  };

function SidebarMenuButton({
  className,
  asChild = false,
  isActive = false,
  tone,
  tooltip,
  ...props
}: SidebarMenuButtonProps) {
  const mode = React.useContext(SidebarLayoutContext);
  const Comp = asChild ? Slot.Root : "a";
  const button = (
    <Comp
      data-slot="sidebar-menu-button"
      data-active={isActive}
      aria-current={isActive ? "page" : undefined}
      className={cn(sidebarMenuButtonVariants({ tone }), className)}
      {...props}
    />
  );
  if (tooltip === undefined) return button;
  return (
    <Tooltip {...(mode === "rail" || mode === "compact" ? {} : { open: false })}>
      <TooltipTrigger asChild>{button}</TooltipTrigger>
      <TooltipContent side="right">{tooltip}</TooltipContent>
    </Tooltip>
  );
}

function SidebarMenuLabel({ className, ...props }: React.ComponentProps<"span">) {
  return (
    <span
      data-slot="sidebar-menu-label"
      className={cn(
        "min-w-0 flex-1 truncate @min-phone:@max-desktop:sr-only @max-phone:flex-none",
        className,
      )}
      {...props}
    />
  );
}

function SidebarMenuBadge({ className, ...props }: React.ComponentProps<"span">) {
  return (
    <span
      data-slot="sidebar-menu-badge"
      className={cn(
        "shrink-0 text-caption text-muted-foreground tabular-nums @max-desktop:hidden",
        className,
      )}
      {...props}
    />
  );
}

function SidebarInset({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="page-sheet"
      className="relative min-h-0 min-w-0 overflow-hidden bg-card shadow-(--paper-shadow) @min-phone:me-2 @min-phone:mb-2 @min-phone:rounded-2xl @max-phone:row-start-2"
    >
      <div
        data-slot="sidebar-inset"
        // Keeps focused and scrolled-to rows clear of a bar pinned to the bottom (see useToastLift).
        className={cn("h-full min-h-0 min-w-0 scroll-pb-(--toast-lift) overflow-y-auto", className)}
        {...props}
      />
      <PageLayer />
    </div>
  );
}

export type { SidebarMenuButtonProps };
export {
  Sidebar,
  SidebarBrand,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarLayout,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuLabel,
  SidebarProvider,
  sidebarMenuButtonVariants,
  sidebarMenuItemVariants,
};
