import { BarChart } from "@pochimail/ui/components/bar-chart";
import * as barChartStories from "@pochimail/ui/components/bar-chart.stories";
import { DocGlyph } from "@pochimail/ui/components/doc-glyph";
import * as docGlyphStories from "@pochimail/ui/components/doc-glyph.stories";
import { GrowthLine } from "@pochimail/ui/components/growth-line";
import * as growthLineStories from "@pochimail/ui/components/growth-line.stories";
import { Mascot } from "@pochimail/ui/components/mascot";
import * as mascotStories from "@pochimail/ui/components/mascot.stories";
import * as motionStories from "@pochimail/ui/components/motion.stories";
import { PochiPresence } from "@pochimail/ui/components/pochi-presence";
import { ScanProgress } from "@pochimail/ui/components/scan-progress";
import { ScanStatusLine } from "@pochimail/ui/components/scan-status-line";
import * as scanStatusLineStories from "@pochimail/ui/components/scan-status-line.stories";
import { SenderMap } from "@pochimail/ui/components/sender-map";
import * as senderMapStories from "@pochimail/ui/components/sender-map.stories";
import { Skeleton } from "@pochimail/ui/components/skeleton";
import { SpaceBar } from "@pochimail/ui/components/space-bar";
import * as spaceBarStories from "@pochimail/ui/components/space-bar.stories";
import { Sparkline } from "@pochimail/ui/components/sparkline";
import * as sparklineStories from "@pochimail/ui/components/sparkline.stories";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { type ComponentType, createElement, type ReactElement } from "react";
import * as stateStories from "#renderer/features/states/required-states.stories.tsx";

export type GalleryEntry = { id: string; name: string; render: () => ReactElement };

type StoryModule = Record<string, unknown>;

// Entries are the stories themselves (no copies): every export except `default` and the `*Dark` twins, because the gallery has its own theme toggle.
const fromStories = (module: StoryModule): GalleryEntry[] =>
  Object.entries(module)
    .filter(([key]) => key !== "default" && !key.endsWith("Dark"))
    .flatMap(([key, story]) => {
      const render = (story as { render?: ComponentType }).render;
      return render === undefined
        ? []
        : [{ id: key, name: key, render: () => createElement(render) }];
    });

export const stateEntries: GalleryEntry[] = fromStories(stateStories);

// Pochi's two moments (docs/design.md › Motion catalog) live in the mascot stories as args-only stories, so they render the same Mascot with those stories' args.
const mascotArgs = mascotStories.default.args;
function ScanProgressUnknown() {
  const t = useT();
  return <ScanProgress>{t("scan.line.reading")}</ScanProgress>;
}

export const motionEntries: GalleryEntry[] = [
  ...fromStories(motionStories),
  {
    id: "PochiAtRest",
    name: "PochiAtRest",
    render: () => <Mascot {...mascotArgs} {...mascotStories.Default.args} />,
  },
  {
    id: "PochiPresent",
    name: "PochiPresent",
    render: () => <PochiPresence state="thinking" />,
  },
  {
    id: "ScanProgressUnknown",
    name: "ScanProgressUnknown",
    render: () => <ScanProgressUnknown />,
  },
  {
    id: "PochiIdleFlourish",
    name: "PochiIdleFlourish",
    render: () => <Mascot {...mascotArgs} {...mascotStories.Default.args} />,
  },
  {
    id: "PochiFindsSomething",
    name: "PochiFindsSomething",
    render: () => <Mascot {...mascotArgs} {...mascotStories.FoundReaction.args} />,
  },
  {
    id: "Loading",
    name: "Loading",
    render: () => <Skeleton className="h-4 w-64" />,
  },
];

// The data views and the status line, rendered with their stories' args so the E2E build can check them in forced colors (e2e/forced-colors.e2e.ts).
export const dataEntries: GalleryEntry[] = [
  { id: "SenderMap", render: () => <SenderMap {...senderMapStories.default.args} /> },
  { id: "BarChart", render: () => <BarChart {...barChartStories.default.args} /> },
  {
    id: "SpaceBar",
    render: () => <SpaceBar {...spaceBarStories.default.args} {...spaceBarStories.EveryAct.args} />,
  },
  { id: "Sparkline", render: () => <Sparkline {...sparklineStories.default.args} /> },
  { id: "GrowthLine", render: () => <GrowthLine {...growthLineStories.default.args} /> },
  { id: "DocGlyph", render: () => <DocGlyph {...docGlyphStories.default.args} /> },
  {
    id: "ScanStatusLine",
    render: () => <ScanStatusLine {...scanStatusLineStories.default.args} />,
  },
].map(({ id, render }) => ({ id, name: id, render }));
