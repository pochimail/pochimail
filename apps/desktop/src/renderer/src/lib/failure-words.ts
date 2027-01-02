import type { T } from "@pochimail/ui/i18n/i18n-provider.tsx";
import type { ScanFailureReason, SignInLoss } from "./scan-failure.ts";

export const MAIL_ACCESS_KEY = "connect.mailAccess";

/** A rate limit is a wait with words of its own, never a failure. */
export const failureSentence = (
  reason: Exclude<ScanFailureReason, "rate-limited">,
  t: T,
): string => {
  if (reason === "offline") return t("scan.line.offline");
  if (reason === "mail-access") return t(MAIL_ACCESS_KEY);
  return t(`scan.line.reason.${reason}`);
};

export const reconnectNote = (reason: SignInLoss, t: T): string | undefined =>
  reason === "mail-access" ? failureSentence(reason, t) : undefined;

export const failureAction = (
  reason: ScanFailureReason,
  lost: SignInLoss | undefined,
): "retry" | "reconnect" | null => {
  if (reason !== "auth-expired" && reason !== "mail-access") return "retry";
  return lost === undefined ? null : "reconnect";
};
