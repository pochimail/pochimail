// @vitest-environment jsdom
// Guards: a section that keeps a plan made on senders that have since been indexed, or resets it more than once.
import { I18nProvider } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { type ReactNode, useLayoutEffect } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createAppQueryClient } from "#renderer/lib/query/client.ts";
import { SENDER_FILL } from "#renderer/lib/sender-fill.ts";
import { WorkerClientProvider } from "#renderer/lib/worker-context.tsx";
import type { RpcClient } from "#shared/ipc/client.ts";
import { useSendersReady } from "./use-senders-ready.ts";

afterEach(cleanup);

const client = { call: vi.fn() } as unknown as RpcClient;

const setup = () => {
  const queryClient = createAppQueryClient();
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>
      <I18nProvider locale="en">
        <WorkerClientProvider client={client}>{children}</WorkerClientProvider>
      </I18nProvider>
    </QueryClientProvider>
  );
  const startFill = () => {
    let finish: () => void = () => undefined;
    void queryClient.prefetchQuery({
      queryKey: [...SENDER_FILL, "a1"],
      queryFn: () => new Promise<number>((resolve) => (finish = () => resolve(1))),
    });
    return () => finish();
  };
  return { queryClient, wrapper, startFill };
};

describe("useSendersReady", () => {
  it("calls back once when a fill that started after mount ends", async () => {
    const { wrapper, startFill } = setup();
    const settled = vi.fn();
    const { result } = renderHook(() => useSendersReady(settled), { wrapper });
    await waitFor(() => expect(result.current).not.toBeNull());

    let finish: () => void = () => undefined;
    act(() => {
      finish = startFill();
    });
    await waitFor(() => expect(result.current.preparing).toBe(true));
    expect(settled).not.toHaveBeenCalled();
    await act(async () => finish());

    await waitFor(() => expect(result.current.preparing).toBe(false));
    expect(settled).toHaveBeenCalledTimes(1);
  });

  it("calls back once when a fill already running at mount ends", async () => {
    const { wrapper, startFill } = setup();
    const settled = vi.fn();
    const finish = startFill();
    const { result } = renderHook(() => useSendersReady(settled), { wrapper });
    await waitFor(() => expect(result.current?.preparing).toBe(true));
    await act(async () => finish());

    await waitFor(() => expect(result.current.preparing).toBe(false));
    expect(settled).toHaveBeenCalledTimes(1);
  });

  it("calls back when the fill ends between the first render and the subscription", async () => {
    const { queryClient, wrapper, startFill } = setup();
    const settled = vi.fn();
    startFill();
    const { result } = renderHook(
      () => {
        const senders = useSendersReady(settled);
        useLayoutEffect(() => queryClient.removeQueries({ queryKey: SENDER_FILL }), []);
        return senders;
      },
      { wrapper },
    );

    await waitFor(() => expect(result.current?.preparing).toBe(false));
    expect(settled).toHaveBeenCalledTimes(1);
  });
});
