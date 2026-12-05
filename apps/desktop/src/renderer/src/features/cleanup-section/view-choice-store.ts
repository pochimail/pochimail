import { z } from "zod";

const KEY = "pochimail.cleanupView";
const viewChoiceSchema = z.enum(["map", "list"]);

export type ViewChoice = z.infer<typeof viewChoiceSchema>;

/** Map or List as last chosen in any cleanup section, kept on this device so every section and the next launch open on it. */
export const readViewChoice = (): ViewChoice | null => {
  try {
    return viewChoiceSchema.safeParse(window.localStorage.getItem(KEY)).data ?? null;
  } catch {
    return null;
  }
};

export const writeViewChoice = (value: ViewChoice): void => {
  try {
    window.localStorage.setItem(KEY, value);
  } catch {
    // Storage can be blocked: the choice then lasts for this session only.
  }
};
