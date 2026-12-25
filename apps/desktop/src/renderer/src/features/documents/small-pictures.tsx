import { Button } from "@pochimail/ui/components/button";
import type { T } from "@pochimail/ui/i18n/i18n-provider.tsx";
import type { OutputOf } from "#shared/ipc/contract.ts";
import type { useDocuments } from "./use-documents.ts";

export function SmallPictures({
  types,
  offered,
  d,
  onHide,
  t,
}: {
  readonly types: OutputOf<"documents.otherTypes">;
  readonly offered: boolean;
  readonly d: Pick<ReturnType<typeof useDocuments>, "hide" | "show">;
  readonly onHide: () => void;
  readonly t: T;
}) {
  const { lastHide } = types;
  const small = offered ? types.counts["small-picture"] : 0;
  const failed = d.hide.isError || d.show.isError;
  const busy = d.hide.isPending || d.show.isPending;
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
            onClick={() => d.show.mutate(lastHide.at)}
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
