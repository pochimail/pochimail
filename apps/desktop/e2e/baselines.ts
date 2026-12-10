import { test } from "@playwright/test";
import type { ColorScheme } from "./app.ts";

export const COLOR_SCHEMES: readonly ColorScheme[] = ["light", "dark"];

export const skipUnlessBaselineOs = (): void =>
  test.skip(process.platform !== "linux", "Baselines are Linux-only (ADR 0017).");
