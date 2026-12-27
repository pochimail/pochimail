import type { MessageKey } from "@pochimail/ui/i18n/messages.ts";
import type { Connected, ProblemKey, Provider } from "#renderer/lib/use-connect-account.ts";

type Gate = {
  readonly title: MessageKey;
  readonly says: MessageKey | undefined;
  readonly pose: "thinking" | "signedOut" | "celebrate" | "idle";
  readonly alert: boolean;
};

export function gateOf(
  waiting: boolean,
  problem: ProblemKey | undefined,
  answered: boolean,
  provider: Provider = "google",
): Gate {
  if (waiting)
    return {
      title: "connect.waiting.title",
      says: provider === "microsoft" ? "connect.outlook.waiting.say" : "connect.waiting.say",
      pose: "thinking",
      alert: false,
    };
  if (problem === "connect.cancelled")
    return {
      title: "state.signInCancelled.title",
      says: "state.signInCancelled.body",
      pose: "signedOut",
      alert: false,
    };
  if (problem !== undefined)
    return {
      title: "connect.failed.title",
      says: problem === "connect.failed" ? "connect.failed.unchanged" : problem,
      pose: "signedOut",
      alert: true,
    };
  return {
    title: "welcome.headline",
    says: undefined,
    pose: answered ? "celebrate" : "idle",
    alert: false,
  };
}

export const routeAfterConnect = ({ outcome, firstAccount }: Connected) =>
  firstAccount && outcome.status === "connected" ? "/setup" : "/overview";
