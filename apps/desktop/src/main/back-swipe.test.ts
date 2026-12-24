import { EventEmitter } from "node:events";
import { describe, expect, it, vi } from "vitest";
import { sendBackOnSwipe } from "./back-swipe.ts";

const setup = (platform: NodeJS.Platform) => {
  const sendInputEvent = vi.fn();
  const window = Object.assign(new EventEmitter(), { webContents: { sendInputEvent } });
  sendBackOnSwipe(window, platform);
  return {
    sendInputEvent,
    swipe: (direction: string) => window.emit("swipe", {}, direction),
  };
};

describe("back swipe", () => {
  // Guards: the trackpad swipe doing nothing, or skipping the checks a typed shortcut goes through.
  it("types Cmd+[ on a swipe back on macOS", () => {
    const { swipe, sendInputEvent } = setup("darwin");
    swipe("left");
    expect(sendInputEvent.mock.calls).toEqual([
      [{ type: "keyDown", keyCode: "[", modifiers: ["meta"] }],
      [{ type: "keyUp", keyCode: "[", modifiers: ["meta"] }],
    ]);
  });

  // Guards: another swipe direction, or another OS, leaving the screen.
  it("types nothing for another direction or another OS", () => {
    const mac = setup("darwin");
    for (const direction of ["right", "up", "down"]) mac.swipe(direction);
    const windows = setup("win32");
    windows.swipe("left");
    expect(mac.sendInputEvent).not.toHaveBeenCalled();
    expect(windows.sendInputEvent).not.toHaveBeenCalled();
  });
});
