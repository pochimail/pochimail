// Guards: a time left that is guessed, or kept from another read or from before a pause.
import { describe, expect, it } from "vitest";
import { ReadEta } from "./read-eta.ts";

const job = (processed: number, status = "running", jobId = "job_1") => ({
  jobId,
  status,
  processed,
});

const counted = () => {
  const eta = new ReadEta();
  eta.expect("acc_1", "job_1", 1_000);
  return eta;
};

describe("ReadEta", () => {
  it("says the minutes left only once the pace has been watched long enough", () => {
    const eta = counted();
    expect(eta.minutesLeft("acc_1", job(100), 0)).toBeNull();
    expect(eta.minutesLeft("acc_1", job(150), 10_000)).toBeNull();
    // 100 read in a minute, 800 left.
    expect(eta.minutesLeft("acc_1", job(200), 60_000)).toBe(8);
  });

  it("says nothing when the read was not counted", () => {
    const eta = counted();
    eta.expect("acc_1", "job_1", null);
    eta.minutesLeft("acc_1", job(0), 0);
    expect(eta.minutesLeft("acc_1", job(100), 60_000)).toBeNull();
  });

  it("says nothing of another job, and measures again after a pause", () => {
    const eta = counted();
    eta.minutesLeft("acc_1", job(0), 0);
    expect(eta.minutesLeft("acc_1", job(100, "running", "job_2"), 60_000)).toBeNull();
    expect(eta.minutesLeft("acc_1", job(100, "paused"), 60_000)).toBeNull();
    expect(eta.minutesLeft("acc_1", job(100), 600_000)).toBeNull();
    expect(eta.minutesLeft("acc_1", job(200), 660_000)).toBe(8);
  });

  it("says nothing when the count is passed or nothing was read", () => {
    const eta = counted();
    eta.minutesLeft("acc_1", job(900), 0);
    expect(eta.minutesLeft("acc_1", job(900), 60_000)).toBeNull();
    expect(eta.minutesLeft("acc_1", job(1_000), 60_000)).toBeNull();
  });
});
