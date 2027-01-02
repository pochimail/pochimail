import { darkDecorator } from "@pochimail/ui/components/story-utils";
import { t } from "@pochimail/ui/i18n/format.ts";
import type * as React from "react";
import { type Causes, interruptionOf } from "#renderer/lib/page-state.ts";
import { GlanceCaption, GlanceItem, GlanceLine, GlanceValue } from "./glance-line.tsx";
import { type MastheadView, mastheadView } from "./masthead-view.ts";
import { OverviewMasthead } from "./overview-masthead.tsx";
import { type OverviewSays, overviewSays } from "./overview-says.ts";
import type { PlanItem, Today } from "./plan-view.ts";

const waiting: PlanItem = { kind: "attention", id: "waiting", count: 2, oldestDays: 2 };
const promotions: PlanItem = {
  kind: "cleanup",
  id: "promotion",
  move: {
    type: "promotion",
    act: "trash",
    senders: 2,
    unsubscribable: 0,
    emails: 1960,
    sizeBytes: 600_000_000,
  },
};
type Context = Causes & Parameters<typeof mastheadView>[1];
const calm: Context = { alongside: undefined, check: undefined };
const today = (line: Today["line"], lead?: PlanItem): Today => ({ line, lead, items: [] });
const noop = () => {};

function Page({ says }: { readonly says: OverviewSays }) {
  return (
    <div className="bg-card">
      <OverviewMasthead says={says} result={undefined} />
    </div>
  );
}

const acts = { resume: noop, signIn: noop, retry: noop };

const saysOf = (
  view: MastheadView | undefined,
  context: Context,
  waiting?: "loading",
): OverviewSays => {
  const state = interruptionOf(context, t, acts);
  return overviewSays(
    {
      failed: undefined,
      waiting,
      // One account in the way of another: the day's sentence stays, with a quiet line.
      interruption: state && { state, blocks: context.paused !== undefined },
      view,
      question: undefined,
      followed: undefined,
      onOpen: noop,
    },
    t,
  );
};

const of = (line: Today["line"], lead?: PlanItem, context: Context = calm) => ({
  render: () => <Page says={saysOf(mastheadView(today(line, lead), context), context)} />,
});

export default {
  title: "Screens/Overview",
  decorators: [
    (Story: () => React.ReactElement) => (
      <div className="w-full max-w-300">
        <Story />
      </div>
    ),
  ],
};

export const Loading = { render: () => <Page says={saysOf(undefined, calm, "loading")} /> };
export const FirstRun = of({ kind: "first", emails: 190 }, promotions);
export const Reading = of({ kind: "reading", read: 112, found: 2 });
export const ReadingHuge = of({ kind: "reading", read: 41_200, found: 31 });
export const Sorting = of({ kind: "sorting", emails: 78 });
export const Checking = of({ kind: "checking" });
export const Ready = of({ kind: "lead", item: waiting }, waiting);
export const ReadyBiggestMove = of({ kind: "lead", item: promotions }, promotions);
export const QuietDay = of({ kind: "quiet" });
export const SignedOut = of({ kind: "lead", item: promotions }, promotions, {
  ...calm,
  signedOut: {
    provider: "gmail",
    name: "a-very-long-mailbox-name@regional-health-insurance-and-benefits-office.example",
  },
});
export const Paused = of({ kind: "quiet" }, undefined, {
  ...calm,
  paused: { read: 2016, total: 4800 },
});
export const PausedUnknownTotal = of({ kind: "quiet" }, undefined, {
  ...calm,
  paused: { read: 41_200, total: null },
});
const alongside = {
  accountId: "a2",
  address: "me@work.example",
  read: 3120,
  total: 12_904,
};
export const Alongside = of({ kind: "lead", item: waiting }, waiting, { ...calm, alongside });
export const AlongsideUnknownTotal = of({ kind: "lead", item: waiting }, waiting, {
  ...calm,
  alongside: { ...alongside, total: null },
});
export const AlongsideLongAddress = of({ kind: "lead", item: waiting }, waiting, {
  ...calm,
  alongside: {
    ...alongside,
    address: "accounts-payable-department-and-receipts@long-company-name.example",
  },
});
export const Offline = of({ kind: "lead", item: waiting }, waiting, {
  ...calm,
  stopped: { view: { status: "offline", action: "retry" }, words: "" },
});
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

export const AlongsideNarrow = { ...AlongsideLongAddress, decorators: Narrow.decorators };

export const Glance = {
  render: () => (
    <div className="@container p-6">
      <GlanceLine aria-label="At a glance">
        <GlanceItem>
          <a href="#new">
            <GlanceValue>104,882</GlanceValue>
            <GlanceCaption>new since your last check · 31 from people</GlanceCaption>
          </a>
        </GlanceItem>
        <GlanceItem>
          <button type="button">
            <GlanceValue>31</GlanceValue>
            <GlanceCaption>people waiting on you</GlanceCaption>
          </button>
        </GlanceItem>
        <GlanceItem>
          <a href="#can-go">
            <GlanceValue>7.3 GB</GlanceValue>
            <GlanceCaption>can go</GlanceCaption>
          </a>
        </GlanceItem>
        <GlanceItem>
          <GlanceValue>4,812</GlanceValue>
          <GlanceCaption>emails sorted</GlanceCaption>
        </GlanceItem>
      </GlanceLine>
    </div>
  ),
};
export const GlanceNarrow = {
  ...Glance,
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
export const QuietDayDark = { ...QuietDay, decorators: dark };
export const SignedOutDark = { ...SignedOut, decorators: dark };
export const OfflineDark = { ...Offline, decorators: dark };
export const AlongsideDark = { ...Alongside, decorators: dark };
export const GlanceDark = { ...Glance, decorators: dark };
