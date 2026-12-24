// Guards: a scan that refetches on every progress event, or loses the last one of a burst.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { throttled } from "./throttled.ts";

beforeEach(() => vi.useFakeTimers({ now: 10_000 }));
afterEach(() => vi.useRealTimers());

describe("throttled", () => {
  it("runs a burst once now and once after the interval", () => {
    const run = vi.fn();
    const throttle = throttled(run, 1000);
    throttle.request();
    throttle.request();
    throttle.request();
    expect(run).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(1000);
    expect(run).toHaveBeenCalledTimes(2);
  });

  it("drops the waiting run when it runs at once or is cancelled", () => {
    const run = vi.fn();
    const throttle = throttled(run, 1000);
    throttle.request();
    throttle.request();
    throttle.now();
    vi.advanceTimersByTime(1000);
    expect(run).toHaveBeenCalledTimes(2);
    throttle.request();
    throttle.request();
    throttle.cancel();
    vi.advanceTimersByTime(1000);
    expect(run).toHaveBeenCalledTimes(3);
  });
});
