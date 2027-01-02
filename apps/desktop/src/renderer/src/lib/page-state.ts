import { registrationOf } from "@pochimail/providers/registry";
import { type T, useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { useNeedsReauth, useReconnect } from "./needs-reauth.tsx";
import type { PochiWords } from "./reading-copy.ts";
import { useScanStatus } from "./scan-status.tsx";
import { useScanLine } from "./use-scan-line.ts";
import { useSelectedAccounts } from "./use-selected-accounts.ts";

interface Action {
  readonly label: string;
  readonly run: () => void;
  readonly disabled?: boolean;
}

/** What a page's banner says: one sentence, and the one thing to do about it. */
export interface PageState extends PochiWords {
  readonly action?: Action | undefined;
}

export interface Causes {
  readonly paused?: { readonly read: number; readonly total: number | null } | undefined;
  readonly offline: boolean;
  readonly signedOut?: { readonly name: string; readonly provider: string } | undefined;
  readonly failed?: { readonly words: string; readonly retryable: boolean } | undefined;
}

export interface Acts {
  readonly resume: () => void;
  readonly signIn: () => void;
  readonly retry: () => void;
}

export const signInAgainLabel = (provider: string, t: T): string => {
  const name = registrationOf(provider).accountName;
  return name === undefined
    ? t("overview.mast.signedOut.action")
    : t("state.reconnect.action", { provider: name });
};

/** What stops the mail from being read, said the same way on every page. */
export function interruptionOf(causes: Causes, t: T, acts: Acts): PageState | undefined {
  const { paused, offline, signedOut, failed } = causes;
  if (paused !== undefined)
    return {
      pose: "sleepy",
      title:
        paused.total === null
          ? t("overview.mast.paused.unknown", { read: paused.read })
          : t("overview.mast.paused.title", { read: paused.read, total: paused.total }),
      action: { label: t("overview.mast.paused.action"), run: acts.resume },
    };
  if (offline) return { pose: "offline", title: t("overview.mast.offline.title") };
  if (signedOut !== undefined)
    return {
      pose: "signedOut",
      title: t("overview.mast.signedOut.title", { name: signedOut.name }),
      action: { label: signInAgainLabel(signedOut.provider, t), run: acts.signIn },
    };
  if (failed !== undefined)
    return {
      pose: "idle",
      title: t("scan.stopped.title"),
      detail: failed.words,
      action: failed.retryable ? { label: t("overview.retry"), run: acts.retry } : undefined,
    };
  return undefined;
}

export const failedRead = (title: string, retry: () => void, t: T): PageState => ({
  pose: "idle",
  title,
  action: { label: t("overview.retry"), run: retry },
});

export function useCauses(accountIds: readonly string[]): {
  readonly causes: Causes;
  readonly acts: Acts;
} {
  const scan = useScanStatus(accountIds);
  const line = useScanLine(accountIds);
  const needsReauth = useNeedsReauth();
  const reconnect = useReconnect();
  const { list } = useSelectedAccounts();
  const lost = needsReauth.find((entry) => accountIds.includes(entry.accountId));
  const account = list.find((item) => item.id === lost?.accountId);
  return {
    causes: {
      paused: scan.paused ? { read: scan.processed, total: scan.total } : undefined,
      offline: line.view.status === "offline",
      signedOut: lost && account && { name: account.displayName, provider: lost.provider },
      failed:
        line.view.status === "error"
          ? { words: line.words, retryable: line.view.action === "retry" }
          : undefined,
    },
    acts: {
      resume: () => void scan.resume(),
      signIn: () => {
        if (lost !== undefined) void reconnect(lost.accountId);
      },
      retry: line.act,
    },
  };
}

export function useInterruption(accountIds: readonly string[]): PageState | undefined {
  const t = useT();
  const { causes, acts } = useCauses(accountIds);
  return interruptionOf(causes, t, acts);
}
