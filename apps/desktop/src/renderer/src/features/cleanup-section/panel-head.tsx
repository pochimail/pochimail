import { Button } from "@pochimail/ui/components/button";
import { Icon } from "@pochimail/ui/components/icon";
import { SheetCloseButton, SheetHeader, SheetTitle } from "@pochimail/ui/components/sheet";

/** The title of the move panel, with the way back when it is one level down. */
export function PanelHead({
  title,
  back,
}: {
  readonly title: string;
  readonly back?: { readonly label: string; readonly onBack: () => void } | undefined;
}) {
  return (
    <SheetHeader className="flex-row items-center pr-0">
      {back && (
        <Button variant="ghost" size="icon" aria-label={back.label} onClick={back.onBack}>
          <Icon name="back" />
        </Button>
      )}
      <SheetTitle className="min-w-0 flex-1 truncate">{title}</SheetTitle>
      <SheetCloseButton />
    </SheetHeader>
  );
}
