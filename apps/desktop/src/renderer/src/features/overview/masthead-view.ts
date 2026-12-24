import type { PochiState } from "@pochimail/ui/components/pochi-presence";
import type { T } from "@pochimail/ui/i18n/i18n-provider.tsx";
import type { AccountState } from "#renderer/lib/account-states.ts";
import type { ScanLineView } from "#renderer/lib/scan-line-view.ts";
import { headlineCopy } from "./plan-copy.ts";
import type { PlanItem, Today } from "./plan-view.ts";

export type Alongside = {
  readonly accountId: string;
  readonly address: string;
  readonly read: number;
  readonly total: number | null;
};

export const alongsideOf = (
  selected: string | undefined,
  accounts: readonly {
    readonly id: string;
    readonly address: string;
    readonly state: AccountState;
    readonly total: number | null;
  }[],
): Alongside | undefined => {
  if (selected !== undefined) return undefined;
  const readers = accounts.filter((account) => account.state.kind === "reading");
  const [reader] = readers;
  if (readers.length !== 1 || reader?.state.kind !== "reading") return undefined;
  if (!accounts.some((account) => account.state.kind === "ready")) return undefined;
  return {
    accountId: reader.id,
    address: reader.address,
    read: reader.state.read,
    total: reader.total,
  };
};

export const alongsideTitle = (alongside: Alongside, read: number, t: T): string =>
  alongside.total === null
    ? t("overview.mast.alongside.unknown", { address: alongside.address, read })
    : t("overview.mast.alongside.title", {
        address: alongside.address,
        read,
        total: alongside.total,
      });

export type MastheadView =
  | { readonly kind: "paused"; readonly read: number; readonly total: number | null }
  | { readonly kind: "offline" }
  | { readonly kind: "failed"; readonly words: string; readonly retryable: boolean }
  | { readonly kind: "signedOut"; readonly accountId: string; readonly name: string }
  | { readonly kind: "alongside"; readonly alongside: Alongside }
  | {
      readonly kind: "today";
      readonly today: Today;
      readonly check: MastheadContext["check"];
    };

export type MastheadContext = {
  readonly paused: { readonly read: number; readonly total: number | null } | undefined;
  readonly offline: boolean;
  readonly failed: { readonly words: string; readonly retryable: boolean } | undefined;
  readonly signedOut: { readonly accountId: string; readonly name: string } | undefined;
  readonly alongside: Alongside | undefined;
  readonly check: "running" | "done" | undefined;
};

export const failedCheck = (line: {
  readonly view: ScanLineView;
  readonly words: string;
}): MastheadContext["failed"] =>
  line.view.status === "error"
    ? { words: line.words, retryable: line.view.action === "retry" }
    : undefined;

export const mastheadView = (today: Today, context: MastheadContext): MastheadView => {
  if (context.paused !== undefined) return { kind: "paused", ...context.paused };
  if (context.offline) return { kind: "offline" };
  if (context.signedOut !== undefined && today.lead?.id !== "waiting")
    return { kind: "signedOut", ...context.signedOut };
  if (context.failed !== undefined) return { kind: "failed", ...context.failed };
  if (context.alongside !== undefined) return { kind: "alongside", alongside: context.alongside };
  return { kind: "today", today, check: context.check };
};

export const pochiOf = (view: MastheadView): Exclude<PochiState, "lookToward"> => {
  switch (view.kind) {
    case "paused":
      return "sleepy";
    case "offline":
      return "offline";
    case "failed":
      return "idle";
    case "signedOut":
      return "signedOut";
    case "alongside":
      return "thinking";
    case "today": {
      const { kind } = view.today.line;
      const busy = kind === "checking" || kind === "sorting" || kind === "reading";
      if (busy || view.check === "running") return "thinking";
      if (kind === "first" || view.check === "done") return "celebrate";
      return kind === "quiet" ? "sleepy" : "idle";
    }
  }
};

export type MastheadAction =
  | { readonly kind: "open"; readonly label: string; readonly target: PlanItem }
  | { readonly kind: "signIn"; readonly label: string; readonly accountId: string }
  | { readonly kind: "resume"; readonly label: string }
  | { readonly kind: "retry"; readonly label: string };

export type MastheadCopy = {
  readonly title: string;
  readonly detail: string | undefined;
  readonly action: MastheadAction | undefined;
  readonly note: string | undefined;
};

export const mastheadCopy = (view: MastheadView, t: T): MastheadCopy => {
  switch (view.kind) {
    case "paused":
      return {
        title:
          view.total === null
            ? t("overview.mast.paused.unknown", { read: view.read })
            : t("overview.mast.paused.title", { read: view.read, total: view.total }),
        detail: t("overview.mast.paused.detail"),
        action: { kind: "resume", label: t("overview.mast.paused.action") },
        note: undefined,
      };
    case "offline":
      return {
        title: t("overview.mast.offline.title"),
        detail: t("overview.mast.offline.detail"),
        action: undefined,
        note: undefined,
      };
    case "failed":
      return {
        title: t("scan.stopped.title"),
        detail: view.words,
        action: view.retryable ? { kind: "retry", label: t("overview.retry") } : undefined,
        note: undefined,
      };
    case "signedOut":
      return {
        title: t("overview.mast.signedOut.title", { name: view.name }),
        detail: t("overview.mast.signedOut.detail"),
        action: {
          kind: "signIn",
          label: t("overview.mast.signedOut.action"),
          accountId: view.accountId,
        },
        note: undefined,
      };
    case "alongside":
      return {
        title: alongsideTitle(view.alongside, view.alongside.read, t),
        detail: t("overview.mast.alongside.detail"),
        action: undefined,
        note: undefined,
      };
    case "today": {
      const copy = headlineCopy(view.today, t);
      return {
        title: copy.title,
        detail: copy.detail ?? copy.action?.note,
        action:
          copy.action === undefined
            ? undefined
            : { kind: "open", label: copy.action.label, target: copy.action.target },
        note: copy.detail === undefined ? undefined : copy.action?.note,
      };
    }
  }
};
