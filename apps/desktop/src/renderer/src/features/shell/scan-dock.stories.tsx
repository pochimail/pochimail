import type * as React from "react";
import { ScanDockView } from "./scan-dock.tsx";
import type { ScanDockState } from "./use-scan-dock.ts";

const NOW = Date.UTC(2026, 10, 28, 12, 0, 0);
const noop = () => {};
const actions = { start: noop, pause: noop, resume: noop, stop: noop };

const dock = (state: ScanDockState) => ({
  render: () => <ScanDockView state={state} now={NOW} canStart actions={actions} />,
});

export default {
  title: "Shell/Scan dock",
  decorators: [
    (Story: () => React.ReactElement) => (
      <div className="w-60 bg-sidebar p-3">
        <Story />
      </div>
    ),
  ],
};

export const ScanIdle = dock({ phase: "idle", lastAt: NOW - 12 * 60_000, sorted: 48 });
export const ScanFirstRun = dock({ phase: "idle", lastAt: null, sorted: 0 });
export const ScanRunning = dock({ phase: "running", processed: 312, total: 1204, percent: 26 });
export const ScanPaused = dock({ phase: "paused", processed: 312, total: 1204, percent: 26 });
export const ScanDone = dock({ phase: "done", sorted: 48 });
export const ScanFailed = dock({ phase: "error", reason: "offline" });
