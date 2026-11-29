// Guards: a timer left waiting at the end of a test file firing after the environment is gone (sonner's "window is not defined").
import { describe, expect, it } from "vitest";
import { trackTimers } from "./test-timer-teardown.ts";

describe("trackTimers", () => {
  it("clears timers still waiting, and forgets the ones that fired", async () => {
    const scope = { setTimeout, clearTimeout };
    const timers = trackTimers(scope);
    const fired: string[] = [];
    scope.setTimeout(() => fired.push("soon"), 1);
    scope.setTimeout(() => fired.push("later"), 50);
    expect(timers.waiting()).toBe(2);
    await new Promise((resolve) => setTimeout(resolve, 15));
    expect(fired).toEqual(["soon"]);
    expect(timers.waiting()).toBe(1);
    timers.clearAll();
    expect(timers.waiting()).toBe(0);
    await new Promise((resolve) => setTimeout(resolve, 70));
    expect(fired).toEqual(["soon"]);
  });
});
