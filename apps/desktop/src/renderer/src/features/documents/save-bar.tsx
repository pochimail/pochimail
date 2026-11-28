import { Button } from "@pochimail/ui/components/button";
import type { T } from "@pochimail/ui/i18n/i18n-provider.tsx";

/** Where saves go and the save itself: the folder in words, one button to pick it and one to save the selection. */
export function SaveBar({
  folder,
  selectedCount,
  choosing,
  saving,
  onChoose,
  onSave,
  t,
}: {
  readonly folder: string | null;
  readonly selectedCount: number;
  readonly choosing: boolean;
  readonly saving: boolean;
  readonly onChoose: () => void;
  readonly onSave: () => void;
  readonly t: T;
}) {
  return (
    <section className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-xl bg-card p-5 shadow-sm">
      <p className="m-0 min-w-0 flex-1 text-ui break-words">
        {folder === null ? t("documents.folder.none") : t("documents.folder.current", { folder })}
      </p>
      <Button variant="secondary" disabled={choosing} onClick={onChoose}>
        {t(folder === null ? "documents.folder.choose" : "documents.folder.change")}
      </Button>
      <Button disabled={selectedCount === 0 || saving} onClick={onSave}>
        {t("documents.save", { count: selectedCount })}
      </Button>
    </section>
  );
}
