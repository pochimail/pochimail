import type { CancelSignal, Unsubscribe } from "@pochimail/kernel/common";

export interface Scheduler {
  every(intervalMs: number, task: (signal: CancelSignal) => Promise<void>): Unsubscribe;
  after(delayMs: number, task: (signal: CancelSignal) => Promise<void>): Unsubscribe;
}
