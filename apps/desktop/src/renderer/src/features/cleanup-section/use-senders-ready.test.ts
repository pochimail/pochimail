// @vitest-environment jsdom

import { renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { useSendersReady } from "./use-section-data.ts";

type Run = Parameters<typeof useSendersReady>[0];
const run = (over: Partial<Run>): Run => ({
  data: 0,
  dataUpdatedAt: 1,
  isFetching: false,
  isError: false,
  refetch: vi.fn<Run["refetch"]>(),
  ...over,
});

describe("useSendersReady", () => {
  // Guards: a later domain run re-keying rows while the section is open, leaving picks made under the old keys in the plan.
  it("clears the plan once for each run that learned a domain, and never for one that learned none", () => {
    const onRekeyed = vi.fn();
    const { result, rerender } = renderHook((index) => useSendersReady(index, onRekeyed), {
      initialProps: run({}),
    });
    expect(result.current.preparing).toBe(false);
    rerender(run({ isFetching: true }));
    expect(result.current.preparing).toBe(true);
    rerender(run({ dataUpdatedAt: 2, data: 4 }));
    rerender(run({ dataUpdatedAt: 2, data: 4 }));
    expect(onRekeyed).toHaveBeenCalledTimes(1);
    rerender(run({ dataUpdatedAt: 3, data: 0 }));
    expect(onRekeyed).toHaveBeenCalledTimes(1);
  });
});
