import { Mascot } from "@pochimail/ui/components/mascot";
import * as mascotStories from "@pochimail/ui/components/mascot.stories";
import * as motionStories from "@pochimail/ui/components/motion.stories";
import { PochiPresence } from "@pochimail/ui/components/pochi-presence";
import { ScanProgress } from "@pochimail/ui/components/scan-progress";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { type ComponentType, createElement, type ReactElement } from "react";
import * as scanDockStories from "../shell/scan-dock.stories.tsx";
import * as stateStories from "../states/required-states.stories.tsx";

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

export const stateEntries: GalleryEntry[] = [
  ...fromStories(stateStories),
  ...fromStories(scanDockStories),
];

// Pochi's two moments (docs/design.md › Motion catalog) live in the mascot stories as args-only stories, so they render the same Mascot with those stories' args.
const mascotArgs = mascotStories.default.args;
function ScanProgressUnknown() {
  const t = useT();
  return <ScanProgress>{t("scan.dock.running")}</ScanProgress>;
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
];
