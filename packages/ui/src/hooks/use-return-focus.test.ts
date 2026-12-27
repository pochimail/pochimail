// @vitest-environment jsdom
// Guards: focus dropping to document.body when a dialog/sheet opener unmounts before close.
import { renderHook } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { useReturnFocus } from "./use-return-focus.ts";

it("does not prevent default close focus when the opener element is disconnected", () => {
  const opener = document.createElement("button");
  const focus = vi.spyOn(opener, "focus");
  document.body.appendChild(opener);
  opener.focus();

  const { result } = renderHook(() => useReturnFocus(undefined, undefined));
  result.current.onOpenAutoFocus(new Event("focus", { cancelable: true }));
  opener.remove();

  const closeEvent = new Event("focus", { cancelable: true });
  result.current.onCloseAutoFocus(closeEvent);
  expect(closeEvent.defaultPrevented).toBe(false);
  expect(focus).toHaveBeenCalledTimes(1);
});
