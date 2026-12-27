import * as React from "react";

type FocusEventHandler = (event: Event) => void;

export function useReturnFocus(
  onOpenAutoFocus: FocusEventHandler | undefined,
  onCloseAutoFocus: FocusEventHandler | undefined,
) {
  const opener = React.useRef<HTMLElement | null>(null);
  return {
    onOpenAutoFocus: (event: Event) => {
      opener.current =
        document.activeElement instanceof HTMLElement ? document.activeElement : null;
      onOpenAutoFocus?.(event);
    },
    onCloseAutoFocus: (event: Event) => {
      onCloseAutoFocus?.(event);
      if (event.defaultPrevented || opener.current === null || !opener.current.isConnected) return;
      event.preventDefault();
      opener.current.focus();
    },
  };
}
