import { afterEach, describe, expect, it } from "vitest";
import { clearScanFailure, offlineAccountIds, recordScanFailure } from "./scan-failure.ts";

afterEach(() => clearScanFailure());

describe("scan failures per account", () => {
  // Guards: one account failing another way hiding that another is offline, so its scan is never resumed.
  it("keeps an account's offline failure while another account fails another way", () => {
    recordScanFailure("offline", "a1");
    recordScanFailure("rate-limited", "a2");
    expect(offlineAccountIds()).toEqual(["a1"]);
    clearScanFailure(["a2"]);
    expect(offlineAccountIds()).toEqual(["a1"]);
    clearScanFailure(["a1"]);
    expect(offlineAccountIds()).toEqual([]);
  });
});
