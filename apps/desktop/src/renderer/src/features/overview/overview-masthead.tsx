import { Masthead, MastheadTitle } from "@pochimail/ui/components/masthead";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { PageActs, PageAside, PageSentence } from "#renderer/lib/page-say.tsx";
import type { OverviewSays } from "./overview-says.ts";
import { type Result, SenderQuestion, SenderResult } from "./sender-question.tsx";
import { StillWrites } from "./still-writes.tsx";

export function OverviewMasthead({
  says,
  result,
}: {
  readonly says: OverviewSays;
  /** What an answer to the question did, announced on its own. */
  readonly result: Result | undefined;
}) {
  const t = useT();
  const aside = says.kind === "page" ? says.state?.aside : says.aside;
  return (
    <Masthead universe="overview">
      <MastheadTitle>{t("overview.title")}</MastheadTitle>
      <SenderResult result={result} />
      {says.kind === "stillWrites" && (
        <StillWrites
          sender={says.sender}
          busy={says.followed.busy}
          onStop={() => says.followed.stop(says.sender)}
          focus={says.focus}
        />
      )}
      {says.kind === "question" && <SenderQuestion state={says.question} focus={says.focus} />}
      {says.kind === "page" && says.state !== undefined && (
        <>
          <PageSentence state={says.state} focus={says.focus} />
          <PageActs state={says.state} />
        </>
      )}
      {aside !== undefined && <PageAside notice={aside} />}
    </Masthead>
  );
}
