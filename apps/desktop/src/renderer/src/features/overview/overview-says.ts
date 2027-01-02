import type { T } from "@pochimail/ui/i18n/i18n-provider.tsx";
import {
  asideOf,
  type Interruption,
  type Notice,
  type PageState,
} from "#renderer/lib/page-state.ts";
import type { Followed, FollowedSender } from "#renderer/lib/use-followed-senders.ts";
import { type MastheadView, mastheadCopy, pochiOf } from "./masthead-view.ts";
import type { PlanItem } from "./plan-view.ts";
import { focusAfter, type useSenderQuestion } from "./sender-question.tsx";

type Question = ReturnType<typeof useSenderQuestion>;
type Focus = ReturnType<typeof focusAfter>;

/** The one thing the Overview's banner says. */
export type OverviewSays =
  | {
      readonly kind: "stillWrites";
      readonly sender: FollowedSender;
      readonly followed: Followed;
      readonly focus: Focus;
      readonly aside: Notice | undefined;
    }
  | {
      readonly kind: "question";
      readonly question: NonNullable<Question["state"]>;
      readonly focus: Focus;
      readonly aside: Notice | undefined;
    }
  | { readonly kind: "page"; readonly state: PageState | undefined; readonly focus: Focus };

/** A sender still writing, or Pochi's question: said only on a calm day. */
function senderSays(
  view: MastheadView,
  {
    question,
    followed,
    focus,
    aside,
  }: {
    readonly question: Question | undefined;
    readonly followed: Followed | undefined;
    readonly focus: Focus;
    readonly aside: Notice | undefined;
  },
): OverviewSays | undefined {
  if (view.kind !== "today" || pochiOf(view) === "thinking") return undefined;
  if (followed !== undefined && question?.state?.answer === undefined) {
    const sender = followed.senders.find((each) => each.justStarted);
    if (sender !== undefined) return { kind: "stillWrites", sender, followed, focus, aside };
  }
  return question?.state && { kind: "question", question: question.state, focus, aside };
}

export function overviewSays(
  input: {
    /** A read that failed, or a first read with nothing to show yet. */
    readonly failed: PageState | undefined;
    readonly waiting: "loading" | "stopped" | undefined;
    readonly interruption: Interruption | undefined;
    readonly view: MastheadView | undefined;
    readonly question: Question | undefined;
    readonly followed: Followed | undefined;
    readonly onOpen: (item: PlanItem) => void;
  },
  t: T,
): OverviewSays {
  const { failed, waiting, interruption, view, question, followed, onOpen } = input;
  const acted = question?.result !== undefined || followed?.stopped === true;
  const focus = focusAfter(acted && !question?.busy && !followed?.busy);
  const page = (state: PageState | undefined): OverviewSays => ({ kind: "page", state, focus });
  if (failed !== undefined) return page(failed);
  if (interruption?.blocks || waiting === "stopped") return page(interruption?.state);
  const aside = interruption && asideOf(interruption.state);
  if (waiting === "loading") return page({ pose: "thinking", title: t("overview.loading"), aside });
  if (view === undefined) return page(interruption?.state);
  const sender = senderSays(view, { question, followed, focus, aside });
  if (sender !== undefined) return sender;
  const { title, detail, action } = mastheadCopy(view, t);
  return page({
    pose: pochiOf(view),
    title,
    detail,
    action: action && { label: action.label, run: () => onOpen(action.target) },
    aside,
  });
}
