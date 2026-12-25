// Guards: a failed sign-in that is not announced, a cancelled one announced as an error, or a second account sent through Setup.
import { describe, expect, it } from "vitest";
import { gateOf, routeAfterConnect } from "./connect-view.ts";

describe("gateOf", () => {
  it("announces a failure, not a cancellation or a wait", () => {
    expect(gateOf(true, undefined, false)).toMatchObject({ pose: "thinking", alert: false });
    expect(gateOf(false, "connect.failed", false)).toMatchObject({
      says: "connect.failed.unchanged",
      alert: true,
    });
    expect(gateOf(false, "connect.noAddress", false)).toMatchObject({ says: "connect.noAddress" });
    expect(gateOf(false, "connect.cancelled", true)).toMatchObject({
      title: "state.signInCancelled.title",
      alert: false,
    });
    expect(gateOf(false, undefined, true)).toMatchObject({ pose: "celebrate" });
    expect(gateOf(false, undefined, false)).toMatchObject({ pose: "idle" });
  });
});

describe("routeAfterConnect", () => {
  it("opens Setup only for a newly connected first account", () => {
    const outcome = { status: "connected" } as never;
    const again = { status: "already-connected" } as never;
    expect(routeAfterConnect({ outcome, firstAccount: true })).toBe("/setup");
    expect(routeAfterConnect({ outcome, firstAccount: false })).toBe("/overview");
    expect(routeAfterConnect({ outcome: again, firstAccount: true })).toBe("/overview");
  });
});
