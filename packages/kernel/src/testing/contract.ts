import { describe, it } from "vitest";

export interface Check<H> {
  readonly name: string;
  run(harness: H): Promise<void>;
}

export const check = <H>(name: string, run: (harness: H) => Promise<void>): Check<H> => ({
  name,
  run,
});

export function registerContract<H>(
  title: string,
  checks: readonly Check<H>[],
  make: () => H | Promise<H>,
): void {
  describe(title, () => {
    for (const c of checks) it(c.name, async () => c.run(await make()));
  });
}

export async function failingChecks<H>(
  checks: readonly Check<H>[],
  make: () => H | Promise<H>,
): Promise<string[]> {
  const failed: string[] = [];
  for (const c of checks) {
    try {
      await c.run(await make());
    } catch {
      failed.push(c.name);
    }
  }
  return failed;
}
