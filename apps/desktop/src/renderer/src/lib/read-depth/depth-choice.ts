import { READ_DEPTHS, type ReadDepth } from "@pochimail/mailbox/policies/read-depth";
import type { OutputOf } from "#shared/ipc/contract.ts";

type Count = OutputOf<"reading.count">;

export interface DepthOption {
  readonly depth: ReadDepth;
  readonly figures: Count["depths"][number] | undefined;
  /** Already read that far: choosing it would add nothing. */
  readonly had: boolean;
}

/** The depth offered first: a year, unless that much is read already. */
const USUAL: ReadDepth = 12;

export function depthOptions(count: Count | undefined): DepthOption[] {
  const read = count?.read;
  return READ_DEPTHS.map((depth, i) => {
    const figures = count?.depths[i];
    const since = figures?.since;
    const had =
      read != null &&
      (read.since === null || (since != null && Date.parse(since) >= Date.parse(read.since)));
    return { depth, figures, had };
  });
}

export function selectedOption(
  options: readonly DepthOption[],
  picked: ReadDepth | undefined,
): DepthOption | undefined {
  const open = options.filter((option) => !option.had);
  return (
    open.find((option) => option.depth === picked) ??
    open.find((option) => option.depth === USUAL) ??
    open[0]
  );
}
