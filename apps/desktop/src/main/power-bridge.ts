import type { PowerMonitor } from "electron";
import type { PowerMessage } from "#shared/power-message.ts";

const EVENTS = ["on-ac", "on-battery", "suspend", "resume", "thermal-state-change"] as const;

export interface PowerSource {
  isOnBatteryPower(): boolean;
  getCurrentThermalState(): ReturnType<PowerMonitor["getCurrentThermalState"]>;
  on(event: (typeof EVENTS)[number], listener: () => void): unknown;
  off(event: (typeof EVENTS)[number], listener: () => void): unknown;
}

export const bridgePowerToWorker = (
  source: PowerSource,
  worker: { postMessage: (message: PowerMessage) => void },
): (() => void) => {
  let asleep = false;
  let last = "";
  const send = (): void => {
    const thermal = source.getCurrentThermalState();
    const message: PowerMessage = {
      type: "power",
      state: {
        onBattery: source.isOnBatteryPower(),
        thermal: thermal === "unknown" ? "nominal" : thermal,
        online: true,
        asleep,
        batterySaver: false,
      },
    };
    const key = JSON.stringify(message);
    if (key === last) return;
    last = key;
    worker.postMessage(message);
  };
  const onSuspend = (): void => {
    asleep = true;
    send();
  };
  const onResume = (): void => {
    asleep = false;
    send();
  };
  const listeners = {
    "on-ac": send,
    "on-battery": send,
    "thermal-state-change": send,
    suspend: onSuspend,
    resume: onResume,
  } as const;
  for (const event of EVENTS) source.on(event, listeners[event]);
  send();
  return () => {
    for (const event of EVENTS) source.off(event, listeners[event]);
  };
};
