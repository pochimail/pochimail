import type { PochiState } from "@pochimail/ui/components/pochi-presence";
import type { T } from "@pochimail/ui/i18n/i18n-provider.tsx";
import type { AccountState } from "#renderer/lib/account-states.ts";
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

const alongsideTitle = (alongside: Alongside, read: number, t: T): string =>
  alongside.total === null
    ? t("overview.mast.alongside.unknown", { address: alongside.address, read })
    : t("overview.mast.alongside.title", {
        address: alongside.address,
        read,
        total: alongside.total,
      });

export type MastheadView =
  | { readonly kind: "alongside"; readonly alongside: Alongside }
  | {
      readonly kind: "today";
      readonly today: Today;
      readonly check: "running" | "done" | undefined;
    };

export const mastheadView = (
  today: Today,
  context: {
    readonly alongside: Alongside | undefined;
    readonly check: "running" | "done" | undefined;
  },
): MastheadView =>
  context.alongside !== undefined
    ? { kind: "alongside", alongside: context.alongside }
    : { kind: "today", today, check: context.check };

export const pochiOf = (view: MastheadView): Exclude<PochiState, "lookToward"> => {
  if (view.kind === "alongside") return "thinking";
  const { kind } = view.today.line;
  const busy = kind === "checking" || kind === "sorting" || kind === "reading";
  if (busy || view.check === "running") return "thinking";
  if (kind === "first" || view.check === "done") return "celebrate";
  return kind === "quiet" ? "sleepy" : "idle";
};

export type MastheadAction = { readonly label: string; readonly target: PlanItem };

export type MastheadCopy = {
  readonly title: string;
  readonly detail: string | undefined;
  readonly action: MastheadAction | undefined;
};

export const mastheadCopy = (view: MastheadView, t: T): MastheadCopy => {
  if (view.kind === "alongside")
    return {
      title: alongsideTitle(view.alongside, view.alongside.read, t),
      detail: t("overview.mast.alongside.detail"),
      action: undefined,
    };
  const copy = headlineCopy(view.today, t);
  return {
    title: copy.title,
    detail: copy.action?.note,
    action: copy.action && { label: copy.action.label, target: copy.action.target },
  };
};
