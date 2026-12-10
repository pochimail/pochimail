export type GateName = "typecheck" | "lint" | "test" | "build" | "knip" | "eval";

export const allowedEmpty: ReadonlySet<GateName> = new Set<GateName>();

export type GateResult = { gate: GateName; count: number; ok: boolean };

type DryRun = { tasks?: ReadonlyArray<{ taskId?: string; command?: string }> };

export function countTasks(dryRunJson: string): number {
  const parsed: DryRun = JSON.parse(dryRunJson);
  if (!Array.isArray(parsed.tasks)) {
    throw new Error("Not a turbo dry-run payload: missing `tasks` array.");
  }
  return parsed.tasks.filter((task) => task.command !== "<NONEXISTENT>").length;
}

export function evaluateGate(
  gate: GateName,
  dryRunJson: string,
  allowEmpty: ReadonlySet<GateName> = allowedEmpty,
): GateResult {
  const count = countTasks(dryRunJson);
  return { gate, count, ok: count > 0 || allowEmpty.has(gate) };
}
