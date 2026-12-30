import { Button } from "@pochimail/ui/components/button";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import type { OutputOf } from "#shared/ipc/contract.ts";
import type { useDocuments } from "./use-documents.ts";

export function SmallPictures({
  types,
  offered,
  documents,
  onHide,
}: {
  readonly types: OutputOf<"documents.otherTypes">;
  readonly offered: boolean;
  readonly documents: Pick<ReturnType<typeof useDocuments>, "hide" | "show">;
  readonly onHide: () => void;
}) {
  const t = useT();
  const { lastHide } = types;
  const small = offered ? types.counts["small-picture"] : 0;
  const failed = documents.hide.isError || documents.show.isError;
  const busy = documents.hide.isPending || documents.show.isPending;
  if (small === 0 && lastHide === null && !failed) return null;
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-ui">
      {small > 0 && (
        <Button variant="secondary" size="sm" disabled={busy} onClick={onHide}>
          {t("documents.other.hide", { count: small })}
        </Button>
      )}
      {lastHide !== null && (
        <p role="status" className="m-0 flex flex-wrap items-center gap-x-3 gap-y-2">
          {t("documents.other.hidden", { count: lastHide.count })}
          <Button
            variant="secondary"
            size="sm"
            disabled={busy}
            onClick={() => documents.show.mutate(lastHide.at)}
          >
            {t("documents.other.show")}
          </Button>
        </p>
      )}
      {failed && (
        <p role="alert" className="m-0">
          {t("documents.other.failed")}
        </p>
      )}
    </div>
  );
}
