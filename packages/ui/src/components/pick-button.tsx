import { Icon } from "@pochimail/ui/components/icon";
import { cn } from "@pochimail/ui/lib/utils";

/** The square that picks one sender of a list, above any click area of its row. */
function PickButton({
  picked,
  label,
  onPick,
}: {
  readonly picked: boolean;
  readonly label: string;
  readonly onPick: () => void;
}) {
  return (
    <button
      type="button"
      data-slot="pick-button"
      aria-pressed={picked}
      aria-label={label}
      onClick={onPick}
      className={cn(
        "relative z-10 flex size-5 shrink-0 items-center justify-center rounded-bar border border-ink-3",
        picked && "border-pick bg-pick-soft text-pick-ink",
      )}
    >
      {picked && <Icon name="check" className="size-3.5" />}
    </button>
  );
}

export { PickButton };
