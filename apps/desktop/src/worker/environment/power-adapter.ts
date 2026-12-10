import type { PowerMonitor, PowerState } from "@pochimail/pipeline/power-monitor";
import { powerMessageSchema } from "#shared/power-message.ts";

const START: PowerState = {
  onBattery: false,
  thermal: "nominal",
  online: true,
  asleep: false,
  batterySaver: false,
};

export const createMainPowerMonitor = (): {
  readonly monitor: PowerMonitor;
  readonly receive: (message: unknown) => void;
} => {
  let state: PowerState = START;
  const listeners = new Set<(state: PowerState) => void>();
  return {
    monitor: {
      current: () => ({ ...state }),
      onChange(listener) {
        const entry = (next: PowerState) => listener(next);
        listeners.add(entry);
        return () => {
          listeners.delete(entry);
        };
      },
    },
    receive(message) {
      const parsed = powerMessageSchema.safeParse(message);
      if (!parsed.success || JSON.stringify(parsed.data.state) === JSON.stringify(state)) return;
      state = parsed.data.state;
      for (const listener of [...listeners]) listener({ ...state });
    },
  };
};
