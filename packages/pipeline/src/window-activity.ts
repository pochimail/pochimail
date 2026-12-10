import type { Unsubscribe } from "@pochimail/kernel/common";

export type WindowActivityState = "focused" | "visible" | "hidden";

export interface WindowActivity {
  current(): WindowActivityState;
  onChange(listener: (state: WindowActivityState) => void): Unsubscribe;
}
