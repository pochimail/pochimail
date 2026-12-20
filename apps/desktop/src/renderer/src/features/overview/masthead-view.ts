import type { PochiState } from "@pochimail/ui/components/pochi-presence";
import type { T } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { headlineCopy } from "./plan-copy.ts";
import type { PlanItem, Today } from "./plan-view.ts";

export type MastheadView =
  | { readonly kind: "paused"; readonly read: number; readonly total: number | null }
  | { readonly kind: "offline" }
  | { readonly kind: "signedOut"; readonly accountId: string; readonly name: string }
  | { readonly kind: "today"; readonly today: Today };

export type MastheadContext = {
  readonly paused: { readonly read: number; readonly total: number | null } | undefined;
  readonly offline: boolean;
  readonly signedOut: { readonly accountId: string; readonly name: string } | undefined;
};

export const mastheadView = (today: Today, context: MastheadContext): MastheadView => {
  if (context.paused !== undefined) return { kind: "paused", ...context.paused };
  if (context.offline) return { kind: "offline" };
  if (context.signedOut !== undefined && today.lead?.id !== "waiting")
    return { kind: "signedOut", ...context.signedOut };
  return { kind: "today", today };
};

export const pochiOf = (view: MastheadView): Exclude<PochiState, "lookToward"> => {
  switch (view.kind) {
    case "paused":
      return "sleepy";
    case "offline":
      return "offline";
    case "signedOut":
      return "signedOut";
    case "today": {
      const { kind } = view.today.line;
      if (kind === "quiet") return "sleepy";
      if (kind === "checking" || kind === "sorting" || kind === "reading") return "thinking";
      return "idle";
    }
  }
};

export type MastheadAction =
  | { readonly kind: "open"; readonly label: string; readonly target: PlanItem }
  | { readonly kind: "signIn"; readonly label: string; readonly accountId: string }
  | { readonly kind: "resume"; readonly label: string };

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
    case "today": {
      const copy = headlineCopy(view.today, t);
      return {
        title: copy.title,
        detail: copy.detail,
        action:
          copy.action === undefined
            ? undefined
            : { kind: "open", label: copy.action.label, target: copy.action.target },
        note: copy.action?.note,
      };
    }
  }
};
