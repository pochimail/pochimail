import type { Unsubscribe } from "@pochimail/kernel/common";
import type { PowerMonitor, PowerState } from "@pochimail/pipeline/power-monitor";
import type { ScanRunner } from "../use-cases/scan-runner.ts";

const isLowPower = (state: PowerState): boolean => state.asleep || state.batterySaver;

export function pauseScansOnLowPower(runner: ScanRunner, power: PowerMonitor): Unsubscribe {
  let wasLow = isLowPower(power.current());
  return power.onChange((state) => {
    const low = isLowPower(state);
    if (low === wasLow) return;
    wasLow = low;
    for (const job of runner.live()) {
      if (low && job.status === "running") runner.pause(job.jobId, "power");
      else if (!low && job.status === "paused" && job.pausedBy === "power")
        runner.resume(job.jobId);
    }
  });
}
