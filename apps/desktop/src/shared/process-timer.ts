import type { Timer } from "@pochimail/pipeline/event-batching";

export const processTimer: Timer = {
  set: (fn, ms) => {
    const handle = setTimeout(fn, ms);
    return () => clearTimeout(handle);
  },
};
