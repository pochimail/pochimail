import { Toaster } from "@pochimail/ui/components/sonner";
import { I18nProvider } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { type QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { RouterProvider } from "@tanstack/react-router";
import { type ReactNode, useMemo } from "react";
import { AppearanceProvider, useAppearance } from "#renderer/features/settings/appearance.tsx";
import type { StorageApi } from "#renderer/features/storage/storage-api.ts";
import { StoragePrompt } from "#renderer/features/storage/storage-prompt.tsx";
import { UpdateNotice } from "#renderer/features/updates/update-notice.tsx";
import { type UpdatesApi, UpdatesProvider } from "#renderer/features/updates/updates-context.tsx";
import { AppEventsBridge } from "#renderer/lib/app-events-bridge.tsx";
import { AppErrorBoundary } from "#renderer/lib/error-boundary.tsx";
import { useAppLocale } from "#renderer/lib/locale.ts";
import { NotificationBridge } from "#renderer/lib/notification-bridge.tsx";
import { OptimisticActionProvider } from "#renderer/lib/optimistic-context.tsx";
import { createAppQueryClient } from "#renderer/lib/query/client.ts";
import { createOptimisticActionRegistry } from "#renderer/lib/query/optimistic.ts";
import { useWorkerClient, WorkerClientProvider } from "#renderer/lib/worker-context.tsx";
import { type AppRouter, createAppRouter } from "#renderer/router.tsx";
import type { RpcClient } from "#shared/ipc/client.ts";
import type { WindowTheme } from "#shared/window-chrome.ts";
import { TitleBar, WindowThemeSync } from "./title-bar.tsx";

function AppShell({ router }: { router: AppRouter }) {
  const client = useWorkerClient();
  return (
    <>
      <AppEventsBridge client={client} />
      <NotificationBridge router={router} />
      <RouterProvider router={router} />
    </>
  );
}

/** The saved language replaces the OS language for every screen below the appearance controller. */
function AppearanceI18n({ children }: { children: ReactNode }) {
  const { locale } = useAppearance();
  return <I18nProvider locale={locale}>{children}</I18nProvider>;
}

export type AppProps = {
  queryClient?: QueryClient;
  router?: AppRouter;
  /** Worker client injected via context (useful for tests and stories with a fake IPC). */
  workerClient?: RpcClient | Promise<RpcClient>;
  /** The preload's storage calls: when given, the app asks how local data is protected before anything else (ADR 0005). */
  storage?: StorageApi;
  /** The preload's update calls: when given, a newer release shows one toast and Settings gets an Updates row (#300). */
  updates?: UpdatesApi;
  /** The preload's window-chrome call: when given, main learns the theme on screen for the title bar's buttons. */
  setWindowTheme?: (theme: WindowTheme) => Promise<void>;
};

/**
 * Renderer application shell: providers, one appearance controller, query client, worker connection,
 * event bridge and router. The viewport wrapper gives the shell a definite height, so the sidebar and
 * main screen scroll inside it instead of being clipped at the minimum window height. Accepts injectable
 * dependencies so behaviour can be tested through this public entry point with fake IPC.
 */
export function App(props: AppProps = {}) {
  const osLocale = useAppLocale();
  const queryClient = useMemo(
    () => props.queryClient ?? createAppQueryClient(),
    [props.queryClient],
  );
  const registry = useMemo(() => createOptimisticActionRegistry(), []);
  const workerClient = props.workerClient;
  const router = useMemo(() => {
    if (props.router !== undefined) return props.router;
    if (workerClient === undefined) throw new Error("App requires a worker client");
    return createAppRouter({ getWorkerClient: () => Promise.resolve(workerClient) });
  }, [props.router, workerClient]);

  return (
    <div data-slot="app-viewport" className="flex h-dvh min-h-0 w-full flex-col">
      <TitleBar />
      <div data-slot="app-screen" className="relative min-h-0 flex-1 overflow-y-auto">
        <I18nProvider locale={osLocale}>
          <AppErrorBoundary>
            <QueryClientProvider client={queryClient}>
              <OptimisticActionProvider registry={registry}>
                <WorkerClientProvider client={workerClient}>
                  <AppearanceProvider>
                    <AppearanceI18n>
                      {props.setWindowTheme === undefined ? null : (
                        <WindowThemeSync setWindowTheme={props.setWindowTheme} />
                      )}
                      <UpdatesProvider api={props.updates}>
                        <AppShell router={router} />
                        <UpdateNotice />
                      </UpdatesProvider>
                      {props.storage === undefined ? null : (
                        <StoragePrompt storage={props.storage} />
                      )}
                      <Toaster />
                    </AppearanceI18n>
                  </AppearanceProvider>
                </WorkerClientProvider>
              </OptimisticActionProvider>
            </QueryClientProvider>
          </AppErrorBoundary>
        </I18nProvider>
      </div>
    </div>
  );
}
