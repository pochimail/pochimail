import { Button } from "@pochimail/ui/components/button";
import { ScenesProvider } from "@pochimail/ui/components/masthead";
import { darkDecorator } from "@pochimail/ui/components/story-utils";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { ArrowLeftIcon } from "lucide-react";
import type * as React from "react";
import { CleanupMasthead } from "#renderer/lib/cleanup-masthead.tsx";
import type { Reading as Read } from "#renderer/lib/moves.ts";
import { type PochiWords, readingWords } from "#renderer/lib/reading-copy.ts";
import { AfterAMove, NextTime, WhenTheReadEnds } from "./cleanup-next.tsx";

const NOTE = "104,882 emails · 3 accounts";
const LONG = "notifications.extremely-long-subdomain-for-a-project-tracker.example";

function Page({
  title = "Clean up",
  note,
  words,
  back = false,
  next,
}: {
  readonly title?: string;
  readonly note?: string;
  readonly words?: (t: ReturnType<typeof useT>) => PochiWords;
  readonly back?: boolean;
  readonly next?: (t: ReturnType<typeof useT>) => React.ReactNode;
}) {
  const t = useT();
  return (
    <div className="@container bg-card">
      <CleanupMasthead title={title} note={note} words={words?.(t)}>
        {back && (
          <Button variant="secondary" size="sm" className="mt-4 self-start">
            <ArrowLeftIcon aria-hidden="true" />
            {t("section.allMoves")}
          </Button>
        )}
      </CleanupMasthead>
      {next !== undefined && <div className="px-5 pt-6 pb-8 @tablet:px-10">{next(t)}</div>}
    </div>
  );
}

const reading = (state: Read) => (t: ReturnType<typeof useT>) => readingWords(state, t);

export default {
  title: "Screens/Clean up",
  decorators: [
    (Story: () => React.ReactElement) => (
      <div className="w-full max-w-300">
        <Story />
      </div>
    ),
  ],
};

export const Loading = {
  render: () => <Page words={(t) => ({ pose: "thinking", title: t("cleanup.mast.loading") })} />,
};
export const Ready = {
  render: () => (
    <Page
      note={NOTE}
      words={(t) => ({
        pose: "idle",
        title: t("cleanup.pochi.title", { count: 4, emails: 60_040 }),
        detail: t("cleanup.pochi.detail"),
      })}
      next={(t) => <AfterAMove t={t} />}
    />
  ),
};
export const Reading = {
  render: () => (
    <Page
      note="41,200 emails read so far"
      words={reading({ state: "reading", read: 41_200, toGo: 63_000 })}
      next={(t) => <WhenTheReadEnds t={t} />}
    />
  ),
};
export const Paused = {
  render: () => <Page words={reading({ state: "paused", read: 41_200, toGo: null })} />,
};
export const Offline = {
  render: () => <Page note={NOTE} words={reading({ state: "stopped", reason: "offline" })} />,
};
export const SignedOut = {
  render: () => (
    <Page
      note={NOTE}
      words={(t) => ({
        pose: "signedOut",
        title: t("cleanup.pochi.title", { count: 3, emails: 51_960 }),
        detail: t("cleanup.pochi.detail"),
      })}
    />
  ),
};
export const Done = {
  render: () => (
    <Page
      note="44,842 emails · 3 accounts"
      words={(t) => ({
        pose: "celebrate",
        title: t("cleanup.done.title"),
        detail: t("cleanup.done.detail", { count: 60_040 }),
      })}
      next={(t) => <NextTime yourCall t={t} />}
    />
  ),
};
export const OpenedMove = {
  render: () => <Page title="Archive 31,260 alert emails" note="640 senders" back />,
};
export const OpenedMoveLongName = {
  render: () => <Page title={`Archive 4,210 emails from ${LONG}`} note="1 sender" back />,
};
export const ScenesOff = {
  ...Ready,
  decorators: [
    (Story: () => React.ReactElement) => (
      <ScenesProvider scenes={false}>
        <Story />
      </ScenesProvider>
    ),
  ],
};
export const Narrow = {
  ...Ready,
  decorators: [
    (Story: () => React.ReactElement) => (
      <div className="w-90">
        <Story />
      </div>
    ),
  ],
};

const dark = [darkDecorator];
export const ReadyDark = { ...Ready, decorators: dark };
export const ReadingDark = { ...Reading, decorators: dark };
export const DoneDark = { ...Done, decorators: dark };
export const SignedOutDark = { ...SignedOut, decorators: dark };
