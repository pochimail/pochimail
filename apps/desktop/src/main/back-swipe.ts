import type { KeyboardInputEvent } from "electron";

type SwipeWindow = {
  on: (event: "swipe", listener: (event: unknown, direction: string) => void) => unknown;
  webContents: { sendInputEvent: (event: KeyboardInputEvent) => void };
};

export const sendBackOnSwipe = (window: SwipeWindow, platform: NodeJS.Platform): void => {
  if (platform !== "darwin") return;
  window.on("swipe", (_event, direction) => {
    if (direction !== "left") return;
    for (const type of ["keyDown", "keyUp"] as const)
      window.webContents.sendInputEvent({ type, keyCode: "[", modifiers: ["meta"] });
  });
};
