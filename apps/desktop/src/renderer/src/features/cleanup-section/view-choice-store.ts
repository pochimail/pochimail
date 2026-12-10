import { callIsolated } from "@pochimail/kernel/common";
import { z } from "zod";

const KEY = "pochimail.cleanupView";
const viewChoiceSchema = z.enum(["map", "list"]);

export type ViewChoice = z.infer<typeof viewChoiceSchema>;

export const readViewChoice = (): ViewChoice | null => {
  try {
    return viewChoiceSchema.safeParse(window.localStorage.getItem(KEY)).data ?? null;
  } catch {
    return null;
  }
};

export const writeViewChoice = (value: ViewChoice): void => {
  callIsolated(() => window.localStorage.setItem(KEY, value));
};
