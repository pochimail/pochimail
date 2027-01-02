import { useNeedsReauth } from "#renderer/lib/needs-reauth.tsx";
import { useReadingAccounts } from "#renderer/lib/use-reading-accounts.ts";
import { closeQuestion, useClosedQuestions } from "./closed-questions.ts";
import { FirstReadDialog } from "./first-read-dialog.tsx";

/** An account connected and not yet read is asked about wherever the user is, once signed in. */
export function PendingFirstRead() {
  const closed = useClosedQuestions();
  const signedOut = useNeedsReauth();
  const next = useReadingAccounts()?.find(
    (entry) =>
      entry.state === "waiting" &&
      !closed.has(entry.accountId) &&
      !signedOut.some((lost) => lost.accountId === entry.accountId),
  );
  if (next === undefined) return null;
  return (
    <FirstReadDialog
      accountId={next.accountId}
      onClose={() => closeQuestion(next.accountId)}
      onStarted={() => {}}
    />
  );
}
