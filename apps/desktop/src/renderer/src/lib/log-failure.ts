import { causeName } from "#shared/cause-name.ts";

export function logFailure(scope: string, error: unknown): void {
  console.error(`[${scope}]`, causeName(error));
}
