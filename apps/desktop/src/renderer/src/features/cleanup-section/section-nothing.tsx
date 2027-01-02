import { Skeleton } from "@pochimail/ui/components/skeleton";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { holdsMoves, type Reading } from "#renderer/lib/moves.ts";
import { readingWords } from "#renderer/lib/reading-copy.ts";

export function SectionLoading({ reading }: { readonly reading: Reading | null }) {
  const t = useT();
  const loading = holdsMoves(reading) ? readingWords(reading, t) : { title: t("section.loading") };
  return (
    <>
      <p aria-live="polite" className="m-0 text-body">
        {loading.title}
        {"detail" in loading && loading.detail !== undefined && (
          <span className="block text-caption text-muted-foreground">{loading.detail}</span>
        )}
      </p>
      <div aria-hidden className="flex flex-col gap-2">
        <Skeleton className="h-15" />
        <Skeleton className="h-15" />
        <Skeleton className="h-15" />
      </div>
    </>
  );
}
