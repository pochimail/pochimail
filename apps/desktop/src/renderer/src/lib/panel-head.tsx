import { Button } from "@pochimail/ui/components/button";
import { Icon } from "@pochimail/ui/components/icon";
import { SheetCloseButton, SheetHeader, SheetTitle } from "@pochimail/ui/components/sheet";
import { useIsMutating } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { PLAN_KEY } from "./query/review-queries.ts";

// Only a step inside the open panel moves focus, so the panel still remembers what opened it.
const takeFocus = (node: HTMLButtonElement | null) => {
  if (node?.closest('[role="dialog"]')?.contains(document.activeElement)) node.focus();
};

/** The title of a row panel, with the way back when it is one level down. */
export function PanelHead({
  children,
  back,
}: {
  readonly children: ReactNode;
  readonly back?: { readonly label: string; readonly onBack: () => void } | undefined;
}) {
  const held = useIsMutating({ mutationKey: PLAN_KEY }) > 0;
  return (
    <SheetHeader className="flex-row items-center pr-0">
      {back && (
        <Button
          ref={takeFocus}
          variant="ghost"
          size="icon"
          aria-label={back.label}
          disabled={held}
          onClick={back.onBack}
        >
          <Icon name="back" />
        </Button>
      )}
      <SheetTitle className="min-w-0 flex-1 wrap-anywhere">{children}</SheetTitle>
      <SheetCloseButton disabled={held} />
    </SheetHeader>
  );
}
