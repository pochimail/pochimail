import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { TILE_SCENES } from "@pochimail/ui/illustrations/scenes";
import { cn } from "@pochimail/ui/lib/utils";

const TILES = [
  { u: "cleanup", title: "nav.cleanUp" },
  { u: "overview", title: "overview.wait.title" },
  { u: "documents", title: "documents.title" },
  { u: "linked", title: "connections.title" },
] as const;

export function ResultsPreview({ className }: { readonly className?: string }) {
  const t = useT();
  return (
    <ul
      className={cn(
        "m-0 grid w-full flex-1 list-none grid-cols-2 gap-3 p-0 @tablet:grid-cols-4 @tablet:gap-5",
        className,
      )}
    >
      {TILES.map(({ u, title }) => {
        const Art = TILE_SCENES[u];
        return (
          <li
            key={u}
            data-u={u}
            className="flex min-h-52 min-w-0 flex-col overflow-hidden rounded-2xl bg-(--u-wall) forced-colors:border"
          >
            <h2 className="m-0 px-4 pt-3.5 text-section font-semibold break-words">{t(title)}</h2>
            <div className="relative min-h-0 flex-1">
              <Art className="absolute inset-0 size-full overflow-hidden forced-colors:hidden" />
            </div>
          </li>
        );
      })}
    </ul>
  );
}
