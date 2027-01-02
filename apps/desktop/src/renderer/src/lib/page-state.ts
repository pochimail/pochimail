import { registrationOf } from "@pochimail/providers/registry";
import { type T, useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import type { Reading } from "./moves.ts";
import { useNeedsReauth, useReconnect } from "./needs-reauth.tsx";
import type { PochiWords } from "./reading-copy.ts";
import { useFailedAccountIds } from "./scan-failure.ts";
import type { ScanLineView } from "./scan-line-view.ts";
import { useLiveScanJobs, useScanStatus } from "./scan-status.tsx";
import { useScanLine } from "./use-scan-line.ts";
import { useSelectedAccounts } from "./use-selected-accounts.ts";

interface Action {
  readonly label: string;
  readonly run: () => void;
  readonly disabled?: boolean;
}

export interface Notice {
  readonly text: string;
  readonly action?: Action | undefined;
}

/** What a page's banner says: one sentence, what to do about it, and a quiet line beside it. */
export interface PageState extends PochiWords {
  readonly action?: Action | undefined;
  readonly secondary?: Action | undefined;
  readonly aside?: Notice | undefined;
}

export interface Causes {
  readonly paused?: { readonly read: number; readonly total: number | null } | undefined;
  readonly stopped?:
    | {
        readonly view: Pick<ScanLineView, "status" | "action">;
        readonly words: string;
      }
    | undefined;
  readonly signedOut?: { readonly name: string; readonly provider: string } | undefined;
}

export interface Acts {
  readonly resume: () => void;
  readonly signIn: () => void;
  readonly retry: () => void;
}

/** What is in the way of reading, and whether it is in the way of every selected account. */
export interface Interruption {
  readonly state: PageState;
  readonly blocks: boolean;
}

export const signInAgainLabel = (provider: string, t: T): string => {
  const name = registrationOf(provider).accountName;
  return name === undefined
    ? t("overview.mast.signedOut.action")
    : t("state.reconnect.action", { provider: name });
};

export const signedOutState = (
  lost: NonNullable<Causes["signedOut"]>,
  signIn: () => void,
  t: T,
): PageState => ({
  pose: "signedOut",
  title: t("overview.mast.signedOut.title", { name: lost.name }),
  action: { label: signInAgainLabel(lost.provider, t), run: signIn },
});

/** What stops the mail from being read, said the same way on every page. */
export function interruptionOf(causes: Causes, t: T, acts: Acts): PageState | undefined {
  const { paused, stopped, signedOut } = causes;
  if (paused !== undefined)
    return {
      pose: "sleepy",
      title:
        paused.total === null
          ? t("overview.mast.paused.unknown", { read: paused.read })
          : t("overview.mast.paused.title", { read: paused.read, total: paused.total }),
      action: { label: t("overview.mast.paused.action"), run: acts.resume },
    };
  if (stopped?.view.status === "offline")
    return { pose: "offline", title: t("overview.mast.offline.title") };
  if (signedOut !== undefined) return signedOutState(signedOut, acts.signIn, t);
  if (stopped === undefined) return undefined;
  // Of the stops, only a wait for the provider leaves the line paused.
  if (stopped.view.status === "paused") return { pose: "sleepy", title: stopped.words };
  return {
    pose: "idle",
    title: t("scan.stopped.title"),
    detail: stopped.words,
    action:
      stopped.view.action === "retry" ? { label: t("overview.retry"), run: acts.retry } : undefined,
  };
}

export const blocksAll = (accountIds: readonly string[], stuck: readonly string[]): boolean =>
  accountIds.length > 0 && accountIds.every((id) => stuck.includes(id));

/** A page keeps its own sentence and action unless nothing it reads can be read. */
export const withInterruption = (
  own: PageState | undefined,
  interruption: Interruption | undefined,
): PageState | undefined => {
  if (interruption === undefined) return own;
  if (interruption.blocks || own === undefined) return interruption.state;
  return { ...own, aside: asideOf(interruption.state) };
};

export const asideOf = ({ title, detail, action }: PageState): Notice => ({
  text: detail === undefined ? title : `${title} ${detail}`,
  action,
});

export const failedRead = (title: string, retry: () => void, t: T): PageState => ({
  pose: "idle",
  title,
  action: { label: t("overview.retry"), run: retry },
});

/** A held or stopped reading is the interruption itself: saying both would say it twice. */
export const heldBy = (
  interruption: Interruption | undefined,
  reading: Reading["state"] | undefined,
): Interruption | undefined =>
  interruption !== undefined && reading !== undefined && reading !== "reading"
    ? { ...interruption, blocks: true }
    : interruption;

export function useInterruption(accountIds: readonly string[]): Interruption | undefined {
  const t = useT();
  const scan = useScanStatus(accountIds);
  const line = useScanLine(accountIds);
  const jobs = useLiveScanJobs();
  const failed = useFailedAccountIds();
  const needsReauth = useNeedsReauth();
  const reconnect = useReconnect();
  const { list } = useSelectedAccounts();
  const lost = needsReauth.find((entry) => accountIds.includes(entry.accountId));
  const account = list.find((item) => item.id === lost?.accountId);
  const { stopped } = line;
  const state = interruptionOf(
    {
      paused: scan.paused ? { read: scan.processed, total: scan.total } : undefined,
      stopped: stopped ? line : undefined,
      signedOut: account && { name: account.displayName, provider: account.provider },
    },
    t,
    {
      resume: () => void scan.resume(),
      signIn: () => {
        if (lost !== undefined) void reconnect(lost.accountId);
      },
      retry: line.act,
    },
  );
  if (state === undefined) return undefined;
  const stuck = [
    ...needsReauth.map((entry) => entry.accountId),
    ...jobs.filter((job) => job.status === "paused").map((job) => job.accountId),
    ...(stopped ? failed : []),
  ];
  return { state, blocks: blocksAll(accountIds, stuck) };
}
